//! Sign in with Google and Apple: `OpenID` Connect authorization code flow
//! with PKCE (S256), state and nonce, through the openidconnect crate.
//!
//! /start stores the state, nonce and PKCE verifier server side under a
//! random token in the `HttpOnly` `lls_oauth` cookie and redirects to the
//! provider. /callback takes that record (once), checks the returned state
//! against it, exchanges the code with the verifier, and checks the ID
//! token's signature, issuer, audience, expiry and nonce. Apple answers with
//! a cross site form POST, so its cookie is SameSite=None (with Secure).

use std::collections::HashMap;
use std::time::{Duration as StdDuration, Instant};

use axum::Form;
use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::http::request::Parts;
use axum::response::{IntoResponse as _, Redirect, Response};
use axum_extra::extract::cookie::{Cookie, CookieJar, SameSite};
use chrono::{Duration, Utc};
use jsonwebtoken::{Algorithm, EncodingKey, Header};
use openidconnect::core::{CoreAuthenticationFlow, CoreClient, CoreProviderMetadata};
use openidconnect::{
    AuthType, AuthorizationCode, ClientId, ClientSecret, CsrfToken, IssuerUrl, Nonce,
    PkceCodeChallenge, PkceCodeVerifier, RedirectUrl, Scope, TokenResponse as _, reqwest,
};
use serde::{Deserialize, Serialize};
use tokio::sync::Mutex;

use super::{
    AppleConfig, AuthState, CSRF_COOKIE, ConfigError, OAUTH_COOKIE, OidcConfig, challenge, error,
    internal, same_secret, session, users,
};

const FLOW_MINUTES: i64 = 10;
/// Provider metadata and signing keys are fetched again after this long.
const METADATA_TTL: StdDuration = StdDuration::from_secs(3600);

pub(crate) fn http_client() -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        // Following redirects would open the client to SSRF.
        .redirect(reqwest::redirect::Policy::none())
        .timeout(StdDuration::from_secs(10))
        .build()
}

enum Secret {
    Static(ClientSecret),
    /// Apple: an ES256 JWT made fresh for each token request.
    Apple {
        team_id: String,
        key_id: String,
        key: EncodingKey,
    },
}

pub(crate) struct Provider {
    name: &'static str,
    issuer: IssuerUrl,
    client_id: ClientId,
    secret: Secret,
    http: reqwest::Client,
    metadata: Mutex<Option<(Instant, CoreProviderMetadata)>>,
}

impl Provider {
    pub(crate) fn google(c: OidcConfig, http: reqwest::Client) -> Result<Self, ConfigError> {
        Ok(Self {
            name: "google",
            issuer: IssuerUrl::new(c.issuer)
                .map_err(|e| ConfigError(format!("GOOGLE_ISSUER: {e}")))?,
            client_id: ClientId::new(c.client_id),
            secret: Secret::Static(ClientSecret::new(c.client_secret)),
            http,
            metadata: Mutex::new(None),
        })
    }

    pub(crate) fn apple(c: AppleConfig, http: reqwest::Client) -> Result<Self, ConfigError> {
        let key = EncodingKey::from_ec_pem(c.private_key_pem.as_bytes())
            .map_err(|e| ConfigError(format!("APPLE_PRIVATE_KEY is not an EC PEM key: {e}")))?;
        Ok(Self {
            name: "apple",
            issuer: IssuerUrl::new(c.issuer)
                .map_err(|e| ConfigError(format!("APPLE_ISSUER: {e}")))?,
            client_id: ClientId::new(c.client_id),
            secret: Secret::Apple {
                team_id: c.team_id,
                key_id: c.key_id,
                key,
            },
            http,
            metadata: Mutex::new(None),
        })
    }

    async fn metadata(&self) -> Result<CoreProviderMetadata, String> {
        let mut cached = self.metadata.lock().await;
        if let Some((at, md)) = cached.as_ref()
            && at.elapsed() < METADATA_TTL
        {
            return Ok(md.clone());
        }
        let md = CoreProviderMetadata::discover_async(self.issuer.clone(), &self.http)
            .await
            .map_err(|e| format!("{} discovery failed: {e}", self.name))?;
        *cached = Some((Instant::now(), md.clone()));
        Ok(md)
    }

    fn client_secret(&self) -> Result<ClientSecret, String> {
        match &self.secret {
            Secret::Static(s) => Ok(s.clone()),
            Secret::Apple {
                team_id,
                key_id,
                key,
            } => apple_client_secret(team_id, key_id, self.issuer.as_str(), &self.client_id, key)
                .map(ClientSecret::new),
        }
    }
}

#[derive(Serialize, Deserialize)]
pub(super) struct AppleSecretClaims {
    pub iss: String,
    pub iat: i64,
    pub exp: i64,
    pub aud: String,
    pub sub: String,
}

/// Apple's client secret: a JWT from the team, about the Services ID, for
/// Apple's issuer, valid for five minutes, signed ES256 with the key id.
fn apple_client_secret(
    team_id: &str,
    key_id: &str,
    audience: &str,
    client_id: &ClientId,
    key: &EncodingKey,
) -> Result<String, String> {
    let now = Utc::now().timestamp();
    let mut header = Header::new(Algorithm::ES256);
    header.kid = Some(key_id.to_owned());
    let claims = AppleSecretClaims {
        iss: team_id.to_owned(),
        iat: now,
        exp: now + 300,
        aud: audience.trim_end_matches('/').to_owned(),
        sub: client_id.as_str().to_owned(),
    };
    jsonwebtoken::encode(&header, &claims, key).map_err(|e| format!("apple client secret: {e}"))
}

#[derive(Serialize, Deserialize)]
struct Flow {
    state: String,
    nonce: String,
    pkce_verifier: String,
}

fn provider<'a>(s: &'a AuthState, name: &str) -> Option<&'a Provider> {
    match name {
        "google" => s.auth.0.google.as_ref(),
        "apple" => s.auth.0.apple.as_ref(),
        _ => None,
    }
}

fn flow_kind(p: &Provider) -> String {
    format!("oauth_{}", p.name)
}

fn redirect_uri(s: &AuthState, p: &Provider) -> Result<RedirectUrl, String> {
    RedirectUrl::new(
        s.auth
            .site_url(&format!("/api/auth/oauth/{}/callback", p.name)),
    )
    .map_err(|e| e.to_string())
}

fn flow_cookie(s: &AuthState, p: &Provider, token: String) -> Cookie<'static> {
    let mut c = s.auth.cookie(OAUTH_COOKIE, token);
    c.set_http_only(true);
    c.set_path("/api/auth/oauth");
    c.set_max_age(cookie::time::Duration::minutes(FLOW_MINUTES));
    if p.name == "apple" && s.auth.0.cookie_secure {
        // Apple's callback is a cross site POST; Lax would withhold it.
        // Google's is a top level GET, which Lax allows.
        c.set_same_site(SameSite::None);
    }
    c
}

fn refused(jar: CookieJar) -> Response {
    let jar = jar.remove(Cookie::build(OAUTH_COOKIE).path("/api/auth/oauth"));
    (jar, Redirect::to("/registrar?error=oauth")).into_response()
}

/// GET /api/auth/oauth/{provider}/start: 303 to the provider, 303 to the registrar without the CSRF cookie or past the limit, or 404 when
/// the provider is not configured.
pub(crate) async fn start(
    State(s): State<AuthState>,
    Path(name): Path<String>,
    parts: Parts,
    jar: CookieJar,
) -> Response {
    let Some(p) = provider(&s, &name) else {
        return error(StatusCode::NOT_FOUND, "provider_disabled");
    };
    // The start is a GET, which the CSRF guard lets through, so any web page
    // can have a visitor's browser send one. SameSite=Lax keeps the `lls_csrf`
    // cookie off such cross site subresource requests (it rides only on
    // same site requests and top level navigations), so a request without it
    // spends no budget and inserts no challenge: it goes back to the
    // registrar, whose load sets the cookie, and the learner clicks again.
    if !jar.get(CSRF_COOKIE).is_some_and(|c| !c.value().is_empty()) {
        return Redirect::to("/registrar").into_response();
    }
    // Before the provider metadata fetch and the challenge row.
    if !s.auth.allow_oauth_start(&parts) {
        return Redirect::to("/registrar?error=rate").into_response();
    }
    let md = match p.metadata().await {
        Ok(md) => md,
        Err(e) => {
            tracing::error!(error = %e, "oauth start failed");
            return refused(jar);
        }
    };
    let redirect = match redirect_uri(&s, p) {
        Ok(r) => r,
        Err(e) => return internal(e),
    };
    let client = CoreClient::from_provider_metadata(md, p.client_id.clone(), None)
        .set_redirect_uri(redirect);
    let (pkce_challenge, pkce_verifier) = PkceCodeChallenge::new_random_sha256();
    let mut request = client
        .authorize_url(
            CoreAuthenticationFlow::AuthorizationCode,
            CsrfToken::new_random,
            Nonce::new_random,
        )
        .add_scope(Scope::new("email".into()))
        .set_pkce_challenge(pkce_challenge);
    if p.name == "apple" {
        request = request
            .add_scope(Scope::new("name".into()))
            .add_extra_param("response_mode", "form_post");
    }
    let (url, state, nonce) = request.url();
    let flow = Flow {
        state: state.secret().clone(),
        nonce: nonce.secret().clone(),
        pkce_verifier: pkce_verifier.secret().clone(),
    };
    let flow = match serde_json::to_value(&flow) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    let token = match challenge::put(
        &s.db,
        &flow_kind(p),
        None,
        flow,
        Duration::minutes(FLOW_MINUTES),
    )
    .await
    {
        Ok(t) => t,
        Err(e) => return internal(e),
    };
    (
        jar.add(flow_cookie(&s, p, token)),
        Redirect::to(url.as_str()),
    )
        .into_response()
}

pub(crate) async fn callback_query(
    State(s): State<AuthState>,
    Path(name): Path<String>,
    jar: CookieJar,
    Query(params): Query<HashMap<String, String>>,
) -> Response {
    // Apple always answers with a form POST.
    if name == "apple" && provider(&s, &name).is_some() {
        return error(StatusCode::METHOD_NOT_ALLOWED, "method");
    }
    callback(s, name, jar, params).await
}

pub(crate) async fn callback_form(
    State(s): State<AuthState>,
    Path(name): Path<String>,
    jar: CookieJar,
    Form(params): Form<HashMap<String, String>>,
) -> Response {
    // Only Apple uses form_post; any other POST is not ours to accept.
    if name != "apple" && provider(&s, &name).is_some() {
        return error(StatusCode::METHOD_NOT_ALLOWED, "method");
    }
    callback(s, name, jar, params).await
}

/// GET or POST /api/auth/oauth/{provider}/callback: session and 303 to
/// /registrar, or 303 to /registrar?error=oauth.
async fn callback(
    s: AuthState,
    name: String,
    jar: CookieJar,
    params: HashMap<String, String>,
) -> Response {
    let Some(p) = provider(&s, &name) else {
        return error(StatusCode::NOT_FOUND, "provider_disabled");
    };
    let Some(token) = jar.get(OAUTH_COOKIE).map(|c| c.value().to_owned()) else {
        return refused(jar);
    };
    let flow = match challenge::take(&s.db, &token, &flow_kind(p)).await {
        Ok(Some(c)) => c,
        Ok(None) => return refused(jar),
        Err(e) => return internal(e),
    };
    let Ok(flow) = serde_json::from_value::<Flow>(flow.state) else {
        return refused(jar);
    };
    let state_ok = params
        .get("state")
        .is_some_and(|st| same_secret(st, &flow.state));
    let Some(code) = params.get("code").filter(|_| state_ok) else {
        tracing::info!(provider = p.name, "oauth callback refused: state or code");
        return refused(jar);
    };
    let (subject, email, verified) = match exchange(&s, p, code, &flow).await {
        Ok(v) => v,
        Err(e) => {
            tracing::info!(provider = p.name, error = %e, "oauth callback refused");
            return refused(jar);
        }
    };
    let user = match users::user_by_identity(&s.db, p.name, &subject).await {
        Ok(Some((_, user))) => Some(user),
        Ok(None) => None,
        Err(e) => return internal(e),
    };
    let user = match user {
        Some(u) => u,
        None => {
            // A new identity joins the account with the same address only
            // when the provider says the address is verified.
            let Some(email) = email
                .filter(|_| verified)
                .and_then(|e| users::normalise_email(&e))
            else {
                return refused(jar);
            };
            match users::find_or_create_by_email(&s.db, &email).await {
                Ok(Some(u)) => u,
                Ok(None) => return refused(jar),
                Err(e) => return internal(e),
            }
        }
    };
    match users::link_identity(&s.db, user.id, p.name, &subject).await {
        Ok(Some(_)) => {}
        Ok(None) => return refused(jar),
        Err(e) => return internal(e),
    }
    let jar = jar.remove(Cookie::build(OAUTH_COOKIE).path("/api/auth/oauth"));
    match session::start(&s.db, &s.auth, jar, user.id).await {
        Ok(jar) => (jar, Redirect::to("/registrar")).into_response(),
        Err(e) => internal(e),
    }
}

/// Exchange the code (with the PKCE verifier) and verify the ID token
/// (with the nonce). Returns the subject, the email and whether the
/// provider verified it.
async fn exchange(
    s: &AuthState,
    p: &Provider,
    code: &str,
    flow: &Flow,
) -> Result<(String, Option<String>, bool), String> {
    let md = p.metadata().await?;
    let client =
        CoreClient::from_provider_metadata(md, p.client_id.clone(), Some(p.client_secret()?))
            .set_redirect_uri(redirect_uri(s, p)?)
            .set_auth_type(AuthType::RequestBody);
    let response = client
        .exchange_code(AuthorizationCode::new(code.to_owned()))
        .map_err(|e| e.to_string())?
        .set_pkce_verifier(PkceCodeVerifier::new(flow.pkce_verifier.clone()))
        .request_async(&p.http)
        .await
        .map_err(|e| format!("token request: {e}"))?;
    let id_token = response.id_token().ok_or("no ID token")?;
    let claims = id_token
        .claims(&client.id_token_verifier(), &Nonce::new(flow.nonce.clone()))
        .map_err(|e| format!("ID token: {e}"))?;
    Ok((
        claims.subject().as_str().to_owned(),
        claims.email().map(|e| e.as_str().to_owned()),
        claims.email_verified() == Some(true),
    ))
}
