//! Sign in with Google and Apple: `OpenID` Connect authorization code flow
//! with PKCE (S256), state and nonce, through the openidconnect crate.
//!
//! /start stores the state, nonce and PKCE verifier server side under a
//! random token in the `HttpOnly` `lls_oauth` cookie and redirects to the
//! provider. /callback takes that record (once), checks the returned state
//! against it, exchanges the code with the verifier, and checks the ID
//! token's signature, issuer, audience, expiry and nonce. Google's callback
//! is a top level GET and starts the session itself.
//!
//! Apple answers with a cross site form POST, so its flow cookie is
//! SameSite=None (with Secure). For the same reason the browser withholds
//! the SameSite=Lax `lls_session` cookie from that POST, so the callback
//! cannot rotate the old session. It stores a one minute
//! `oauth_apple_finish` challenge naming the user, swaps the `lls_oauth`
//! cookie for its token (plain Lax), and 303s to the constant
//! /api/auth/oauth/apple/finish. That redirected GET is a top level
//! navigation, which carries SameSite=Lax cookies, so it brings
//! `lls_session`; it takes the challenge once and starts the session, which
//! deletes the old row. Making `lls_session` SameSite=Strict would break this
//! rotation, because Strict cookies are withheld after a cross site
//! navigation. No token is in the URL, so a link cannot sign a victim in as
//! someone else.
//!
//! Provider metadata (discovery document and signing keys) is cached and
//! served stale while one background fetch refreshes it; see
//! `MetadataCache`.

use std::collections::HashMap;
use std::sync::{Arc, Mutex, PoisonError};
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
use tokio::sync::watch;
use uuid::Uuid;

use super::{
    AppleConfig, AuthState, CSRF_COOKIE, ConfigError, OAUTH_COOKIE, OidcConfig, challenge, error,
    internal, same_secret, session, users,
};

const FLOW_MINUTES: i64 = 10;

/// How long provider metadata is fresh, and how long it may be served stale.
#[derive(Clone, Copy)]
pub(crate) struct CacheTimes {
    pub ttl: StdDuration,
    pub max_stale: StdDuration,
}

/// The longest one discovery fetch may take.
const FETCH_TIMEOUT: StdDuration = StdDuration::from_secs(10);
/// After a failed refresh, the next attempt waits this long.
const REFRESH_BACKOFF: StdDuration = StdDuration::from_secs(60);
/// The challenge kind that carries a verified Apple sign in over the
/// redirect hop.
const APPLE_FINISH_KIND: &str = "oauth_apple_finish";
/// How long the hop may take; it is a single redirect.
const APPLE_FINISH_SECONDS: i64 = 60;
const APPLE_FINISH_PATH: &str = "/api/auth/oauth/apple/finish";

pub(crate) fn http_client() -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        // Following redirects would open the client to SSRF.
        .redirect(reqwest::redirect::Policy::none())
        .timeout(StdDuration::from_secs(10))
        .build()
}

type FetchResult = Result<CoreProviderMetadata, String>;

#[derive(Default)]
struct CacheState {
    /// The last good copy and when it was fetched.
    entry: Option<(Instant, CoreProviderMetadata)>,
    /// No refresh is started before this, after a failed one.
    retry_after: Option<Instant>,
    /// The fetch in flight, if any; its answer arrives on the channel.
    in_flight: Option<watch::Receiver<Option<FetchResult>>>,
}

/// A provider's discovery document and signing keys, served stale while one
/// background fetch refreshes them.
///
/// Fresh: served. Past the TTL: served at once, and exactly one caller starts
/// a fetch in its own task (bounded by [`FETCH_TIMEOUT`]) that no caller
/// waits for while the copy is still within the hard maximum; a failure backs
/// off [`REFRESH_BACKOFF`]. Never fetched, or older than the hard maximum:
/// callers share one in flight fetch (including a background refresh still
/// running) and wait for its answer, and a failure refuses them. The state
/// lock is held only to read or swap it, never across an await or a spawn.
struct MetadataCache {
    name: &'static str,
    issuer: IssuerUrl,
    http: reqwest::Client,
    times: CacheTimes,
    state: Mutex<CacheState>,
    /// Test seam: the next fetch panics. Not compiled into production.
    #[cfg(test)]
    panic_next_fetch: std::sync::atomic::AtomicBool,
}

/// Clears `in_flight` if the fetch task unwinds before it reports, so a
/// panic cannot leave every later caller waiting on a dead channel.
struct FlightGuard(Option<Arc<MetadataCache>>);

impl Drop for FlightGuard {
    fn drop(&mut self) {
        if let Some(cache) = self.0.take() {
            cache.state().in_flight = None;
        }
    }
}

impl MetadataCache {
    fn new(
        name: &'static str,
        issuer: IssuerUrl,
        http: reqwest::Client,
        times: CacheTimes,
    ) -> Arc<Self> {
        Arc::new(Self {
            name,
            issuer,
            http,
            times,
            state: Mutex::new(CacheState::default()),
            #[cfg(test)]
            panic_next_fetch: std::sync::atomic::AtomicBool::new(false),
        })
    }

    fn state(&self) -> std::sync::MutexGuard<'_, CacheState> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }

    async fn get(self: &Arc<Self>) -> FetchResult {
        // Decided and recorded under the lock; any task is spawned only after
        // the lock is released, because a task dropped on this thread runs
        // its guard, which takes the same lock.
        let (mut waiting, launch) = {
            let mut st = self.state();
            let now = Instant::now();
            let usable = st
                .entry
                .as_ref()
                .map(|(at, md)| (now.saturating_duration_since(*at), md))
                .filter(|(age, _)| *age < self.times.max_stale)
                .map(|(age, md)| (age, md.clone()));
            match usable {
                Some((age, md)) => {
                    let refresh = age >= self.times.ttl
                        && st.in_flight.is_none()
                        && st.retry_after.is_none_or(|t| now >= t);
                    if refresh {
                        let (_rx, tx) = self.begin_fetch(&mut st);
                        drop(st);
                        self.spawn_fetch(tx);
                    }
                    return Ok(md);
                }
                None => match st.in_flight.clone() {
                    Some(rx) => (rx, None),
                    None => {
                        let (rx, tx) = self.begin_fetch(&mut st);
                        (rx, Some(tx))
                    }
                },
            }
        };
        if let Some(tx) = launch {
            self.spawn_fetch(tx);
        }
        let answer = waiting
            .wait_for(Option::is_some)
            .await
            .map_err(|_| format!("{} discovery was cancelled", self.name))?
            .clone();
        answer.unwrap_or_else(|| Err(format!("{} discovery gave no answer", self.name)))
    }

    /// Record the one fetch as in flight, under the caller's lock. The
    /// caller then releases the lock and calls [`Self::spawn_fetch`].
    fn begin_fetch(
        &self,
        st: &mut CacheState,
    ) -> (
        watch::Receiver<Option<FetchResult>>,
        watch::Sender<Option<FetchResult>>,
    ) {
        let (tx, rx) = watch::channel(None);
        st.in_flight = Some(rx.clone());
        (rx, tx)
    }

    /// Run the recorded fetch in a task of its own so that no caller's
    /// cancellation stops it. Must be called WITHOUT the state lock held:
    /// if tokio drops the task inside `spawn` (no runtime, or one that is
    /// closing), the guard locks the state on this same thread.
    fn spawn_fetch(self: &Arc<Self>, tx: watch::Sender<Option<FetchResult>>) {
        let this = Arc::clone(self);
        // Built before the spawn and moved in, so that a task dropped before
        // its first poll still clears `in_flight`.
        let guard = FlightGuard(Some(Arc::clone(self)));
        tokio::spawn(async move {
            let mut guard = guard;
            #[cfg(test)]
            assert!(
                !this
                    .panic_next_fetch
                    .swap(false, std::sync::atomic::Ordering::SeqCst),
                "test: the fetch panics"
            );
            let fetched = tokio::time::timeout(
                FETCH_TIMEOUT,
                CoreProviderMetadata::discover_async(this.issuer.clone(), &this.http),
            )
            .await;
            let answer = match fetched {
                Ok(Ok(md)) => Ok(md),
                Ok(Err(e)) => Err(format!("{} discovery failed: {e}", this.name)),
                Err(_) => Err(format!("{} discovery timed out", this.name)),
            };
            {
                let mut st = this.state();
                st.in_flight = None;
                guard.0 = None;
                match &answer {
                    Ok(md) => {
                        st.entry = Some((Instant::now(), md.clone()));
                        st.retry_after = None;
                    }
                    Err(e) => {
                        tracing::warn!(error = %e, "provider metadata refresh failed");
                        if st.entry.is_some() {
                            st.retry_after = Some(Instant::now() + REFRESH_BACKOFF);
                        }
                    }
                }
            }
            // Nobody may be waiting any more; that is fine.
            tx.send_replace(Some(answer));
        });
    }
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
    metadata: Arc<MetadataCache>,
}

impl Provider {
    pub(crate) fn google(
        c: OidcConfig,
        http: reqwest::Client,
        times: CacheTimes,
    ) -> Result<Self, ConfigError> {
        let issuer =
            IssuerUrl::new(c.issuer).map_err(|e| ConfigError(format!("GOOGLE_ISSUER: {e}")))?;
        Ok(Self {
            name: "google",
            metadata: MetadataCache::new("google", issuer.clone(), http.clone(), times),
            issuer,
            client_id: ClientId::new(c.client_id),
            secret: Secret::Static(ClientSecret::new(c.client_secret)),
            http,
        })
    }

    pub(crate) fn apple(
        c: AppleConfig,
        http: reqwest::Client,
        times: CacheTimes,
    ) -> Result<Self, ConfigError> {
        let key = EncodingKey::from_ec_pem(c.private_key_pem.as_bytes())
            .map_err(|e| ConfigError(format!("APPLE_PRIVATE_KEY is not an EC PEM key: {e}")))?;
        let issuer =
            IssuerUrl::new(c.issuer).map_err(|e| ConfigError(format!("APPLE_ISSUER: {e}")))?;
        Ok(Self {
            name: "apple",
            metadata: MetadataCache::new("apple", issuer.clone(), http.clone(), times),
            issuer,
            client_id: ClientId::new(c.client_id),
            secret: Secret::Apple {
                team_id: c.team_id,
                key_id: c.key_id,
                key,
            },
            http,
        })
    }

    async fn metadata(&self) -> Result<CoreProviderMetadata, String> {
        self.metadata.get().await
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

/// GET or POST /api/auth/oauth/{provider}/callback. Google (GET): session and
/// 303 to /registrar. Apple (a cross site POST that carries no `lls_session`):
/// no session here; a one minute finish challenge and 303 to
/// /api/auth/oauth/apple/finish, which starts it. Any refusal: 303 to
/// /registrar?error=oauth.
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
        Ok(Some((_, user))) if !s.auth.may_sign_in(&user.email) => {
            tracing::info!(provider = p.name, "oauth callback refused: not invited");
            return refused(jar);
        }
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
            // Before any user is made: an address off the invite list gets
            // no account and no session.
            if !s.auth.may_sign_in(&email) {
                tracing::info!(provider = p.name, "oauth callback refused: not invited");
                return refused(jar);
            }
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
    if p.name == "apple" {
        return apple_hop(&s, jar, user.id).await;
    }
    sign_in(&s, jar, user.id).await
}

/// Clear the flow cookie, start the session (which deletes the one the jar
/// carries) and 303 to the registrar.
async fn sign_in(s: &AuthState, jar: CookieJar, user_id: Uuid) -> Response {
    let jar = jar.remove(Cookie::build(OAUTH_COOKIE).path("/api/auth/oauth"));
    match session::start(&s.db, &s.auth, jar, user_id).await {
        Ok(jar) => (jar, Redirect::to("/registrar")).into_response(),
        Err(e) => internal(e),
    }
}

/// Apple's callback is a cross site POST, so the browser withholds the
/// SameSite=Lax session cookie from it, and starting the session here would
/// leave the browser's old session row alive. Instead, store a one minute
/// challenge that names the user, swap the flow cookie for its token as a
/// plain Lax cookie, and send the browser to a constant URL. That GET is a
/// top level navigation, which carries SameSite=Lax cookies, so it brings
/// `lls_session` and starts the session (a Strict session cookie would break
/// this). The token is
/// never in the URL: a link carrying it would sign a victim in as the
/// attacker.
async fn apple_hop(s: &AuthState, jar: CookieJar, user_id: Uuid) -> Response {
    let token = match challenge::put(
        &s.db,
        APPLE_FINISH_KIND,
        None,
        serde_json::json!({ "user_id": user_id }),
        Duration::seconds(APPLE_FINISH_SECONDS),
    )
    .await
    {
        Ok(t) => t,
        Err(e) => return internal(e),
    };
    let mut cookie = s.auth.cookie(OAUTH_COOKIE, token);
    cookie.set_http_only(true);
    cookie.set_path("/api/auth/oauth");
    cookie.set_max_age(cookie::time::Duration::seconds(APPLE_FINISH_SECONDS));
    (jar.add(cookie), Redirect::to(APPLE_FINISH_PATH)).into_response()
}

#[derive(Deserialize)]
struct Finish {
    user_id: Uuid,
}

/// GET /api/auth/oauth/apple/finish: the top level GET end of Apple's sign in.
/// Takes the finish challenge the `lls_oauth` cookie names (once), and starts
/// the session with the jar, which now carries `lls_session`. 303 to
/// /registrar, or to /registrar?error=oauth when the cookie is missing, the
/// challenge is missing, expired or of another kind, or the user is gone.
pub(crate) async fn apple_finish(State(s): State<AuthState>, jar: CookieJar) -> Response {
    if provider(&s, "apple").is_none() {
        return error(StatusCode::NOT_FOUND, "provider_disabled");
    }
    let Some(token) = jar.get(OAUTH_COOKIE).map(|c| c.value().to_owned()) else {
        return refused(jar);
    };
    let taken = match challenge::take(&s.db, &token, APPLE_FINISH_KIND).await {
        Ok(Some(c)) => c,
        Ok(None) => return refused(jar),
        Err(e) => return internal(e),
    };
    let Ok(Finish { user_id }) = serde_json::from_value(taken.state) else {
        return refused(jar);
    };
    match users::active_user(&s.db, user_id).await {
        Ok(Some(user)) if s.auth.may_sign_in(&user.email) => {}
        Ok(Some(_) | None) => return refused(jar),
        Err(e) => return internal(e),
    }
    sign_in(&s, jar, user_id).await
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

#[cfg(test)]
mod tests {
    use std::sync::atomic::Ordering;

    use super::*;

    fn cold_cache() -> Arc<MetadataCache> {
        // Port 1 refuses connections at once, so a real fetch fails fast.
        let http = http_client().unwrap();
        MetadataCache::new(
            "test",
            IssuerUrl::new("http://127.0.0.1:1".to_owned()).unwrap(),
            http,
            CacheTimes {
                ttl: StdDuration::from_secs(60),
                max_stale: StdDuration::from_secs(600),
            },
        )
    }

    #[tokio::test]
    async fn a_panicking_fetch_does_not_wedge_later_callers() {
        let cache = cold_cache();
        cache.panic_next_fetch.store(true, Ordering::SeqCst);
        let first = cache.get().await.unwrap_err();
        assert!(first.contains("cancelled"), "{first}");
        let second = cache.get().await.unwrap_err();
        assert!(
            second.contains("discovery failed"),
            "a later caller must fetch again, got: {second}"
        );
    }

    /// A cache holding a copy that is past its TTL but not its hard maximum,
    /// whose refresh will fail (port 1 refuses).
    fn stale_cache() -> Arc<MetadataCache> {
        let cache = cold_cache();
        let md: CoreProviderMetadata = serde_json::from_value(serde_json::json!({
            "issuer": "http://127.0.0.1:1",
            "authorization_endpoint": "http://127.0.0.1:1/authorize",
            "jwks_uri": "http://127.0.0.1:1/jwks",
            "response_types_supported": ["code"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": ["RS256"],
        }))
        .unwrap();
        let old = Instant::now()
            .checked_sub(StdDuration::from_secs(120))
            .unwrap();
        cache.state().entry = Some((old, md));
        cache
    }

    #[tokio::test]
    async fn a_failed_refresh_backs_off_and_starts_nothing_more() {
        let cache = stale_cache();
        // Past the TTL: served stale, and one refresh starts and fails.
        cache.get().await.unwrap();
        // Wait, by the cache's own state, for that refresh to be over.
        let mut over = false;
        for _ in 0..500 {
            if cache.state().in_flight.is_none() {
                over = true;
                break;
            }
            tokio::time::sleep(StdDuration::from_millis(10)).await;
        }
        assert!(over, "the failed refresh never finished");
        assert!(cache.state().retry_after.is_some(), "no back off was set");
        // Still stale, but inside the back off: no new refresh starts.
        for _ in 0..5 {
            cache.get().await.unwrap();
            assert!(
                cache.state().in_flight.is_none(),
                "a refresh started inside the back off"
            );
        }
    }

    #[test]
    fn a_fetch_task_dropped_before_its_first_poll_does_not_wedge_the_cache() {
        let cache = cold_cache();
        // A runtime whose task never runs: shut down before its first poll.
        let doomed = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap();
        {
            let _entered = doomed.enter();
            let tx = cache.begin_fetch(&mut cache.state()).1;
            cache.spawn_fetch(tx);
        }
        drop(doomed);
        let later = tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap();
        let answer = later
            .block_on(async { tokio::time::timeout(StdDuration::from_secs(20), cache.get()).await })
            .expect("a later caller hung");
        let err = answer.unwrap_err();
        assert!(
            err.contains("discovery failed"),
            "a later caller must start a fresh fetch, got: {err}"
        );
    }

    /// Polling `get` once with no runtime on the thread makes `tokio::spawn`
    /// drop the task (and its guard) and panic. That must not deadlock on
    /// the state lock, and must leave nothing in flight.
    fn assert_inline_drop_does_not_deadlock(cache: Arc<MetadataCache>) {
        use std::future::Future as _;
        use std::panic::{AssertUnwindSafe, catch_unwind};
        use std::task::{Context, Waker};

        let (done, finished) = std::sync::mpsc::channel();
        let worker = Arc::clone(&cache);
        std::thread::spawn(move || {
            let mut fut = Box::pin(worker.get());
            let mut cx = Context::from_waker(Waker::noop());
            let polled = catch_unwind(AssertUnwindSafe(|| fut.as_mut().poll(&mut cx)));
            let _ = done.send(polled.is_err());
        });
        let panicked = finished
            .recv_timeout(StdDuration::from_secs(2))
            .expect("deadlock: the guard locked the state while the spawn held it");
        assert!(panicked, "spawning with no runtime should have panicked");
        assert!(
            cache.state().in_flight.is_none(),
            "the dropped task left a fetch recorded as in flight"
        );
    }

    #[test]
    fn a_cold_spawn_that_drops_the_task_inline_does_not_deadlock() {
        assert_inline_drop_does_not_deadlock(cold_cache());
    }

    #[test]
    fn a_stale_refresh_spawn_that_drops_the_task_inline_does_not_deadlock() {
        assert_inline_drop_does_not_deadlock(stale_cache());
    }
}
