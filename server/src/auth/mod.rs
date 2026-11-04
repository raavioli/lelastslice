//! The Registrar's Office: accounts and sign in.
//!
//! Sign in by email magic link, passkey (WebAuthn), Google or Apple
//! (OpenID Connect). Every way ends in [`session::start`], which rotates the
//! server side session. Every state changing request passes the CSRF and
//! Origin guard in [`csrf`]. Secrets (link tokens, session tokens, CSRF
//! tokens, challenge state) are never logged, and only their SHA-256 is
//! stored.

mod admin;
mod challenge;
mod csrf;
mod email;
mod oauth;
mod passkey;
pub(crate) mod session;
mod users;

use std::net::IpAddr;
use std::num::NonZeroU32;
use std::sync::Arc;

use axum::Router;
use axum::extract::{FromRef, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::{get, post};
use axum::{Json, middleware};
use axum_extra::extract::cookie::{Cookie, SameSite};
use base64::Engine;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use governor::{DefaultKeyedRateLimiter, Quota, RateLimiter};
use sea_orm::DatabaseConnection;
use sha2::{Digest, Sha256};
use url::Url;
use webauthn_rs::{Webauthn, WebauthnBuilder};

use crate::mail::Mailer;

pub use admin::{AdminError, create_first_admin};
/// The signed in user of a request, for other modules' handlers.
pub(crate) use session::current as current_session;
pub use users::normalise_email;

pub const SESSION_COOKIE: &str = "lls_session";
pub const CSRF_COOKIE: &str = "lls_csrf";
const CHALLENGE_COOKIE: &str = "lls_challenge";
const OAUTH_COOKIE: &str = "lls_oauth";

/// How long a session lasts from sign in. There is no sliding renewal.
pub const SESSION_DAYS: i64 = 30;
/// How long a magic link works.
pub const MAGIC_LINK_MINUTES: i64 = 15;
/// Magic link requests allowed per normalised email address per hour.
pub const MAGIC_LINKS_PER_EMAIL_PER_HOUR: u32 = 5;
/// Magic link requests allowed per client IP address per hour.
pub const MAGIC_LINKS_PER_IP_PER_HOUR: u32 = 30;

/// An OpenID Connect client registered with a provider (Google).
pub struct OidcConfig {
    pub issuer: String,
    pub client_id: String,
    pub client_secret: String,
}

/// Sign in with Apple. Apple's client secret is a short lived JWT signed
/// with the team's private key (ES256), made fresh for every token request.
pub struct AppleConfig {
    pub issuer: String,
    /// The Services ID.
    pub client_id: String,
    pub team_id: String,
    pub key_id: String,
    /// The .p8 key file's contents (PKCS#8 PEM).
    pub private_key_pem: String,
}

/// Everything sign in needs to know about its deployment. No `Debug`: it
/// holds client secrets.
pub struct AuthConfig {
    /// The web app's origin, as the browser sees it, such as
    /// `http://localhost:8081`. Origin checks, WebAuthn, link and redirect
    /// URLs all use it.
    pub site_origin: Url,
    /// Mark cookies Secure. Only local plain http turns this off.
    pub cookie_secure: bool,
    /// Take the client IP from the last X-Forwarded-For hop (set when the
    /// server is reachable only through the proxy that appends it).
    pub trust_forwarded_for: bool,
    pub google: Option<OidcConfig>,
    pub apple: Option<AppleConfig>,
}

#[derive(Debug, thiserror::Error)]
#[error("auth configuration: {0}")]
pub struct ConfigError(pub String);

impl AuthConfig {
    /// Read the configuration from the environment; see [`Self::from_lookup`].
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|k| std::env::var(k).ok())
    }

    /// `SITE_ORIGIN` (required), `COOKIE_SECURE` (default true),
    /// `TRUST_FORWARDED_FOR` (default false); Google is on when both
    /// `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, Apple when all
    /// of `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` and
    /// `APPLE_PRIVATE_KEY` are. Setting only some of a provider's variables
    /// is an error, so a typo cannot silently switch a provider off.
    pub fn from_lookup(get: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        let get = |k: &str| get(k).filter(|v| !v.trim().is_empty());
        let origin =
            get("SITE_ORIGIN").ok_or_else(|| ConfigError("SITE_ORIGIN is required".into()))?;
        let site_origin =
            Url::parse(&origin).map_err(|e| ConfigError(format!("SITE_ORIGIN {origin:?}: {e}")))?;
        let flag = |k: &str, default: bool| match get(k).as_deref() {
            None => Ok(default),
            Some("true") | Some("1") => Ok(true),
            Some("false") | Some("0") => Ok(false),
            Some(v) => Err(ConfigError(format!("{k} must be true or false, not {v:?}"))),
        };
        let all_or_none = |keys: &[&str]| -> Result<Option<Vec<String>>, ConfigError> {
            let values: Vec<Option<String>> = keys.iter().map(|k| get(k)).collect();
            if values.iter().all(Option::is_none) {
                return Ok(None);
            }
            let missing: Vec<&str> = keys
                .iter()
                .zip(&values)
                .filter(|(_, v)| v.is_none())
                .map(|(k, _)| *k)
                .collect();
            if !missing.is_empty() {
                return Err(ConfigError(format!("also set {}", missing.join(", "))));
            }
            Ok(Some(values.into_iter().flatten().collect()))
        };
        let google =
            all_or_none(&["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"])?.map(|v| OidcConfig {
                issuer: get("GOOGLE_ISSUER")
                    .unwrap_or_else(|| "https://accounts.google.com".into()),
                client_id: v[0].clone(),
                client_secret: v[1].clone(),
            });
        let apple = all_or_none(&[
            "APPLE_CLIENT_ID",
            "APPLE_TEAM_ID",
            "APPLE_KEY_ID",
            "APPLE_PRIVATE_KEY",
        ])?
        .map(|v| AppleConfig {
            issuer: get("APPLE_ISSUER").unwrap_or_else(|| "https://appleid.apple.com".into()),
            client_id: v[0].clone(),
            team_id: v[1].clone(),
            key_id: v[2].clone(),
            private_key_pem: v[3].clone(),
        });
        Ok(AuthConfig {
            site_origin,
            cookie_secure: flag("COOKIE_SECURE", true)?,
            trust_forwarded_for: flag("TRUST_FORWARDED_FOR", false)?,
            google,
            apple,
        })
    }
}

/// Sign in, built once at startup and shared by every request.
#[derive(Clone)]
pub struct Auth(Arc<Inner>);

struct Inner {
    /// `site_origin` as a browser writes it in the Origin header.
    origin: String,
    cookie_secure: bool,
    trust_forwarded_for: bool,
    mailer: Option<Arc<dyn Mailer>>,
    webauthn: Webauthn,
    google: Option<oauth::Provider>,
    apple: Option<oauth::Provider>,
    per_email: DefaultKeyedRateLimiter<String>,
    per_ip: DefaultKeyedRateLimiter<IpAddr>,
}

impl Auth {
    /// `mailer` is None when no SMTP server is configured; sign in by email
    /// is then switched off.
    pub fn new(config: AuthConfig, mailer: Option<Arc<dyn Mailer>>) -> Result<Self, ConfigError> {
        let site_origin = config.site_origin;
        let origin = site_origin.origin().ascii_serialization();
        if origin == "null" {
            return Err(ConfigError(format!(
                "SITE_ORIGIN {site_origin} has no origin"
            )));
        }
        let rp_id = site_origin
            .host_str()
            .ok_or_else(|| ConfigError("SITE_ORIGIN has no host".into()))?;
        let webauthn = WebauthnBuilder::new(rp_id, &site_origin)
            .and_then(|b| b.rp_name("Le Last Slice").build())
            .map_err(|e| ConfigError(format!("WebAuthn: {e}")))?;
        let hourly = |n: u32| Quota::per_hour(NonZeroU32::new(n).expect("limit is not zero"));
        let http = oauth::http_client().map_err(|e| ConfigError(format!("HTTP client: {e}")))?;
        let google = config
            .google
            .map(|c| oauth::Provider::google(c, http.clone()))
            .transpose()?;
        let apple = config
            .apple
            .map(|c| oauth::Provider::apple(c, http.clone()))
            .transpose()?;
        Ok(Auth(Arc::new(Inner {
            origin,
            cookie_secure: config.cookie_secure,
            trust_forwarded_for: config.trust_forwarded_for,
            mailer,
            webauthn,
            google,
            apple,
            per_email: RateLimiter::keyed(hourly(MAGIC_LINKS_PER_EMAIL_PER_HOUR)),
            per_ip: RateLimiter::keyed(hourly(MAGIC_LINKS_PER_IP_PER_HOUR)),
        })))
    }

    /// Forget rate limit state that has fully recovered, so the keyed
    /// limiters do not grow without bound. Call it now and then.
    pub fn housekeeping(&self) {
        self.0.per_email.retain_recent();
        self.0.per_ip.retain_recent();
    }

    /// A cookie with the deployment's Secure setting, for all of `/`.
    fn cookie(&self, name: &'static str, value: String) -> Cookie<'static> {
        Cookie::build((name, value))
            .path("/")
            .secure(self.0.cookie_secure)
            .same_site(SameSite::Lax)
            .build()
    }

    /// An absolute URL on the site.
    fn site_url(&self, path: &str) -> String {
        format!("{}{path}", self.0.origin)
    }
}

/// Delete expired sessions, magic links and challenges. Returns how many
/// rows went.
pub async fn purge_expired(db: &DatabaseConnection) -> Result<u64, sea_orm::DbErr> {
    use crate::entities::{auth_challenge, magic_link_token, session};
    use sea_orm::{ColumnTrait, EntityTrait, QueryFilter};
    let now = chrono::Utc::now();
    let mut n = 0;
    n += session::Entity::delete_many()
        .filter(session::Column::ExpiresAt.lte(now))
        .exec(db)
        .await?
        .rows_affected;
    n += magic_link_token::Entity::delete_many()
        .filter(magic_link_token::Column::ExpiresAt.lte(now))
        .exec(db)
        .await?
        .rows_affected;
    n += auth_challenge::Entity::delete_many()
        .filter(auth_challenge::Column::ExpiresAt.lte(now))
        .exec(db)
        .await?
        .rows_affected;
    Ok(n)
}

/// The state every auth handler sees.
#[derive(Clone)]
pub(crate) struct AuthState {
    pub db: DatabaseConnection,
    pub auth: Auth,
}

impl FromRef<AuthState> for DatabaseConnection {
    fn from_ref(s: &AuthState) -> Self {
        s.db.clone()
    }
}

/// The sign in routes and /api/me.
pub fn routes(db: DatabaseConnection, auth: Auth) -> Router {
    Router::new()
        .route("/api/auth/providers", get(providers))
        .route("/api/auth/magic-link", post(email::request))
        .route("/api/auth/magic-link/verify", post(email::verify))
        .route(
            "/api/auth/passkey/register/start",
            post(passkey::register_start),
        )
        .route(
            "/api/auth/passkey/register/finish",
            post(passkey::register_finish),
        )
        .route("/api/auth/passkey/login/start", post(passkey::login_start))
        .route(
            "/api/auth/passkey/login/finish",
            post(passkey::login_finish),
        )
        .route("/api/auth/oauth/{provider}/start", get(oauth::start))
        .route(
            "/api/auth/oauth/{provider}/callback",
            get(oauth::callback_query).post(oauth::callback_form),
        )
        .route("/api/auth/logout", post(session::logout))
        .route("/api/me", get(users::me))
        .with_state(AuthState { db, auth })
}

/// Put the CSRF and Origin guard in front of every route of `router`.
pub fn protect(router: Router, auth: Auth) -> Router {
    router.layer(middleware::from_fn_with_state(auth, csrf::guard))
}

#[derive(serde::Serialize)]
struct ProviderStatus {
    id: &'static str,
    enabled: bool,
}

async fn providers(State(s): State<AuthState>) -> Json<Vec<ProviderStatus>> {
    let a = &s.auth.0;
    Json(vec![
        ProviderStatus {
            id: "email",
            enabled: a.mailer.is_some(),
        },
        ProviderStatus {
            id: "passkey",
            enabled: true,
        },
        ProviderStatus {
            id: "google",
            enabled: a.google.is_some(),
        },
        ProviderStatus {
            id: "apple",
            enabled: a.apple.is_some(),
        },
    ])
}

/// 32 bytes from the operating system's CSPRNG, as unpadded base64url
/// (43 characters).
fn random_token() -> String {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).expect("the OS random source failed");
    URL_SAFE_NO_PAD.encode(bytes)
}

fn sha256(s: &str) -> Vec<u8> {
    Sha256::digest(s.as_bytes()).to_vec()
}

/// Compare two secrets in time that depends only on their lengths.
fn same_secret(a: &str, b: &str) -> bool {
    a.len() == b.len()
        && a.bytes()
            .zip(b.bytes())
            .fold(0u8, |acc, (x, y)| acc | (x ^ y))
            == 0
}

/// A JSON error body, `{"error": code}`.
fn error(status: StatusCode, code: &'static str) -> Response {
    (status, Json(serde_json::json!({ "error": code }))).into_response()
}

/// Log a server side failure without its details reaching the client.
fn internal(e: impl std::fmt::Display) -> Response {
    tracing::error!(error = %e, "auth request failed");
    error(StatusCode::INTERNAL_SERVER_ERROR, "internal")
}
