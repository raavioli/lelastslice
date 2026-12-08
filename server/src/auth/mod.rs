//! The Registrar's Office: accounts and sign in.
//!
//! Sign in by email magic link, passkey (`WebAuthn`), Google or Apple
//! (`OpenID` Connect). Every way ends in `session::start`, which rotates the
//! server side session; Apple's cross site POST callback reaches it through
//! a top level GET hop (`oauth::apple_finish`), which carries SameSite=Lax
//! cookies, so that the browser sends the session cookie to be replaced
//! (SameSite=Strict on that cookie would break this). Every state changing
//! request passes the CSRF and Origin guard in `csrf`. Secrets (link tokens,
//! session tokens, CSRF tokens, challenge state) are never logged, and only
//! their SHA-256 is stored.

mod admin;
mod challenge;
mod csrf;
mod email;
mod invite;
pub mod proxy;
pub(crate) use email::client_ip;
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
use axum::response::{IntoResponse as _, Response};
use axum::routing::{get, post};
use axum::{Json, middleware};
use axum_extra::extract::cookie::{Cookie, SameSite};
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use governor::{DefaultKeyedRateLimiter, Quota, RateLimiter};
use sea_orm::DatabaseConnection;
use sha2::{Digest as _, Sha256};
use url::Url;
use webauthn_rs::{Webauthn, WebauthnBuilder};

use crate::mail::Mailer;

pub use admin::{AdminError, create_first_admin};
pub use invite::InviteList;
/// The signed in user of a request, for other modules' handlers.
pub(crate) use session::current as current_session;
pub use users::normalise_email;

/// Name of the cookie that carries the session token; only its SHA-256 is stored.
pub const SESSION_COOKIE: &str = "lls_session";
/// Name of the cookie the web app echoes back in a header so `protect` can reject cross site posts.
pub const CSRF_COOKIE: &str = "lls_csrf";
const CHALLENGE_COOKIE: &str = "lls_challenge";
const OAUTH_COOKIE: &str = "lls_oauth";

/// How long a session lasts from sign in. There is no sliding renewal.
pub const SESSION_DAYS: i64 = 30;
/// How long a magic link works.
pub const MAGIC_LINK_MINUTES: i64 = 15;
/// Magic link requests allowed per normalised email address per hour.
pub const MAGIC_LINKS_PER_EMAIL_PER_HOUR: NonZeroU32 = NonZeroU32::new(5).unwrap();
/// Magic link requests allowed per client IP address per hour.
pub const MAGIC_LINKS_PER_IP_PER_HOUR: NonZeroU32 = NonZeroU32::new(30).unwrap();
/// Passkey login starts, and OAuth sign in starts, each allowed this many per
/// client IP address per hour (burst 120, one more every 30 seconds). The two
/// routes have a budget each, so a classroom signing in one way never uses up
/// the other. Every start inserts one `auth_challenge` row, and the purge runs
/// every 10 minutes, so a row outlives its expiry by up to 10 minutes: a
/// passkey row (5 minute life) can be held for 15 minutes, an OAuth row (10
/// minute life) for 20. One client can therefore hold at most 120 + 15 * 2 =
/// 150 passkey rows and 120 + 20 * 2 = 160 OAuth rows, 310 together; the
/// ticket's unthrottled script made about 600,000 per purge window. 120 an
/// hour is twice the 60 that a class of 60 learners signing in at once needs,
/// where the magic link limit of 30 an hour per IP would turn the 31st
/// learner behind a campus address away.
pub const SIGN_IN_STARTS_PER_IP_PER_HOUR: NonZeroU32 = NonZeroU32::new(120).unwrap();

/// An `OpenID` Connect client registered with a provider (Google).
pub struct OidcConfig {
    /// The provider's issuer URL.
    pub issuer: String,
    /// The client id registered with the provider.
    pub client_id: String,
    /// The client secret; never printed by `Debug`.
    pub client_secret: String,
}

impl std::fmt::Debug for OidcConfig {
    /// Never prints the client secret.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("OidcConfig")
            .field("issuer", &self.issuer)
            .field("client_id", &self.client_id)
            .field("client_secret", &"<redacted>")
            .finish()
    }
}

/// Sign in with Apple. Apple's client secret is a short lived JWT signed
/// with the team's private key (ES256), made fresh for every token request.
pub struct AppleConfig {
    /// Issuer URL used for discovery.
    pub issuer: String,
    /// The Services ID.
    pub client_id: String,
    /// The Apple developer team id, the issuer of the client secret JWT.
    pub team_id: String,
    /// The id of the signing key, put in the JWT header.
    pub key_id: String,
    /// The .p8 key file's contents (PKCS#8 PEM).
    pub private_key_pem: String,
}

impl std::fmt::Debug for AppleConfig {
    /// Never prints the private key.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AppleConfig")
            .field("issuer", &self.issuer)
            .field("client_id", &self.client_id)
            .field("team_id", &self.team_id)
            .field("key_id", &self.key_id)
            .field("private_key_pem", &"<redacted>")
            .finish()
    }
}

/// Everything sign in needs to know about its deployment. Its `Debug` output
/// redacts the client secrets and the private key.
#[derive(Debug)]
pub struct AuthConfig {
    /// The web app's origin, as the browser sees it, such as
    /// `http://localhost:8081`. Origin checks, `WebAuthn`, link and redirect
    /// URLs all use it.
    pub site_origin: Url,
    /// Mark cookies Secure. Only local plain http turns this off.
    pub cookie_secure: bool,
    /// Our own proxies (`TRUSTED_PROXIES`): a request from one of them is
    /// from its rightmost untrusted X-Forwarded-For hop; any other peer is
    /// the client, whatever it forwards.
    pub trusted_proxies: Vec<proxy::ProxyNet>,
    /// The pilot invite list (`INVITE_EMAILS`): when set, only these emails
    /// may sign in, by any way (link, Google, Apple, passkey). `None` leaves
    /// sign in open to every address.
    pub invite_list: Option<InviteList>,
    /// Sign in with Google; `None` leaves it off.
    pub google: Option<OidcConfig>,
    /// Sign in with Apple; `None` leaves it off.
    pub apple: Option<AppleConfig>,
    /// How long a provider's discovery document and signing keys count as
    /// fresh. Past it, one background fetch refreshes them while sign in
    /// keeps serving the old copy. Defaults to [`DEFAULT_METADATA_TTL`]; the
    /// tests shorten it.
    pub metadata_ttl: std::time::Duration,
    /// How long an old copy may be served while refreshes keep failing,
    /// counted from its fetch. Past it the copy is not served: callers wait
    /// for one shared fresh fetch, and sign in with that provider is refused
    /// only if it fails. Defaults to [`DEFAULT_METADATA_MAX_STALE`].
    pub metadata_max_stale: std::time::Duration,
}

/// The default for [`AuthConfig::metadata_ttl`]: one hour.
pub const DEFAULT_METADATA_TTL: std::time::Duration = std::time::Duration::from_secs(3600);
/// The default for [`AuthConfig::metadata_max_stale`]: 24 hours.
pub const DEFAULT_METADATA_MAX_STALE: std::time::Duration =
    std::time::Duration::from_secs(24 * 3600);

/// The sign in configuration in the environment is incomplete or invalid;
/// the message says which.
#[derive(Debug, thiserror::Error)]
#[error("auth configuration: {0}")]
pub struct ConfigError(pub String);

impl AuthConfig {
    /// How many addresses the invite list holds, or `None` when it is off.
    #[must_use]
    pub fn invite_count(&self) -> Option<usize> {
        self.invite_list.as_ref().map(InviteList::len)
    }

    /// Read the configuration from the environment; see [`Self::from_lookup`].
    ///
    /// # Errors
    ///
    /// Returns [`ConfigError`] under the conditions of [`Self::from_lookup`].
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|k| std::env::var(k).ok())
    }

    /// `SITE_ORIGIN` (required), `COOKIE_SECURE` (default true),
    /// `TRUSTED_PROXIES` (default none; `TRUST_FORWARDED_FOR=true` is
    /// refused), `INVITE_EMAILS` (a comma separated list; unset or blank
    /// leaves sign in open, a list with a bad entry or no address is
    /// refused); Google is on when both
    /// `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set, Apple when all
    /// of `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` and
    /// `APPLE_PRIVATE_KEY` are. Setting only some of a provider's variables
    /// is an error, so a typo cannot silently switch a provider off.
    ///
    /// # Errors
    ///
    /// Returns [`ConfigError`] when `SITE_ORIGIN` is missing or not a URL, a flag
    /// is neither true nor false, `INVITE_EMAILS` is malformed, or only some of a provider's variables are set.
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
        let google = all_or_none(&get, ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"])?.map(
            |[client_id, client_secret]| OidcConfig {
                issuer: get("GOOGLE_ISSUER")
                    .unwrap_or_else(|| "https://accounts.google.com".into()),
                client_id,
                client_secret,
            },
        );
        let apple = all_or_none(
            &get,
            [
                "APPLE_CLIENT_ID",
                "APPLE_TEAM_ID",
                "APPLE_KEY_ID",
                "APPLE_PRIVATE_KEY",
            ],
        )?
        .map(
            |[client_id, team_id, key_id, private_key_pem]| AppleConfig {
                issuer: get("APPLE_ISSUER").unwrap_or_else(|| "https://appleid.apple.com".into()),
                client_id,
                team_id,
                key_id,
                private_key_pem,
            },
        );
        Ok(Self {
            site_origin,
            cookie_secure: flag("COOKIE_SECURE", true)?,
            trusted_proxies: {
                // The old switch trusted the header from any peer, which a
                // direct caller could forge; refuse it rather than keep it.
                if flag("TRUST_FORWARDED_FOR", false)? {
                    return Err(ConfigError(
                        "TRUST_FORWARDED_FOR is replaced by TRUSTED_PROXIES: list the proxies' addresses or \
                         networks, and X-Forwarded-For is read only from them"
                            .to_owned(),
                    ));
                }
                proxy::parse_list(&get("TRUSTED_PROXIES").unwrap_or_default())
                    .map_err(|e| ConfigError(format!("TRUSTED_PROXIES: {e}")))?
            },
            invite_list: get("INVITE_EMAILS")
                .map(|v| InviteList::parse(&v))
                .transpose()?,
            google,
            apple,
            metadata_ttl: DEFAULT_METADATA_TTL,
            metadata_max_stale: DEFAULT_METADATA_MAX_STALE,
        })
    }
}

/// Read `N` variables that belong together: all unset gives `None`, all set
/// gives their values in order, and a mix is an error naming the unset ones.
fn all_or_none<const N: usize>(
    get: &impl Fn(&str) -> Option<String>,
    keys: [&str; N],
) -> Result<Option<[String; N]>, ConfigError> {
    let values = keys.map(get);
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
    Ok(Some(values.map(Option::unwrap_or_default)))
}

/// Sign in, built once at startup and shared by every request.
#[derive(Clone)]
pub struct Auth(Arc<Inner>);

impl std::fmt::Debug for Auth {
    /// Names the type only: the inside holds the rate limiters, the mailer
    /// and the `WebAuthn` state, none of which are worth (or safe) printing.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Auth").finish_non_exhaustive()
    }
}

struct Inner {
    /// `site_origin` as a browser writes it in the Origin header.
    origin: String,
    cookie_secure: bool,
    trusted_proxies: Vec<proxy::ProxyNet>,
    invite_list: Option<InviteList>,
    mailer: Option<Arc<dyn Mailer>>,
    webauthn: Webauthn,
    google: Option<oauth::Provider>,
    apple: Option<oauth::Provider>,
    per_email: DefaultKeyedRateLimiter<String>,
    per_ip: DefaultKeyedRateLimiter<IpAddr>,
    /// Passkey login starts, one budget per client IP (see
    /// `SIGN_IN_STARTS_PER_IP_PER_HOUR`), apart from the magic link budget.
    passkey_starts_per_ip: DefaultKeyedRateLimiter<IpAddr>,
    /// OAuth starts, a budget of their own.
    oauth_starts_per_ip: DefaultKeyedRateLimiter<IpAddr>,
}

impl Auth {
    /// `mailer` is None when no SMTP server is configured; sign in by email
    /// is then switched off.
    ///
    /// # Errors
    ///
    /// Returns [`ConfigError`] when the site origin has no host or origin, or
    /// when the `WebAuthn`, HTTP client or provider setup fails.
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
        let http = oauth::http_client().map_err(|e| ConfigError(format!("HTTP client: {e}")))?;
        let times = oauth::CacheTimes {
            ttl: config.metadata_ttl,
            max_stale: config.metadata_max_stale,
        };
        let google = config
            .google
            .map(|c| oauth::Provider::google(c, http.clone(), times))
            .transpose()?;
        let apple = config
            .apple
            .map(|c| oauth::Provider::apple(c, http.clone(), times))
            .transpose()?;
        Ok(Self(Arc::new(Inner {
            origin,
            cookie_secure: config.cookie_secure,
            trusted_proxies: config.trusted_proxies,
            invite_list: config.invite_list,
            mailer,
            webauthn,
            google,
            apple,
            per_email: RateLimiter::keyed(Quota::per_hour(MAGIC_LINKS_PER_EMAIL_PER_HOUR)),
            per_ip: RateLimiter::keyed(Quota::per_hour(MAGIC_LINKS_PER_IP_PER_HOUR)),
            passkey_starts_per_ip: RateLimiter::keyed(Quota::per_hour(
                SIGN_IN_STARTS_PER_IP_PER_HOUR,
            )),
            oauth_starts_per_ip: RateLimiter::keyed(Quota::per_hour(
                SIGN_IN_STARTS_PER_IP_PER_HOUR,
            )),
        })))
    }

    /// Whether this address may sign in: always, when no invite list is set,
    /// else only when it is listed. `email` is normalised here, so a stored
    /// or provider supplied address can be passed as it is. Every way in
    /// asks this, not only the magic link request.
    fn may_sign_in(&self, email: &str) -> bool {
        self.0
            .invite_list
            .as_ref()
            .is_none_or(|list| normalise_email(email).is_some_and(|e| list.contains(&e)))
    }

    /// Forget rate limit state that has fully recovered, so the keyed
    /// limiters do not grow without bound. Call it now and then.
    pub fn housekeeping(&self) {
        self.0.per_email.retain_recent();
        self.0.per_ip.retain_recent();
        self.0.passkey_starts_per_ip.retain_recent();
        self.0.oauth_starts_per_ip.retain_recent();
    }

    /// The rate limit key of the client that sent `parts`, as the magic link
    /// limit keys it: the socket peer, or the forwarded address when the peer
    /// is a trusted proxy (`client_ip`).
    fn start_key(&self, parts: &axum::http::request::Parts) -> IpAddr {
        let peer = parts
            .extensions
            .get::<axum::extract::ConnectInfo<std::net::SocketAddr>>()
            .map(|c| c.0);
        client_ip(self, &parts.headers, peer)
    }

    /// Spend one passkey login start for the client that sent `parts`. False
    /// when it has used them up, and the route must refuse with 429.
    fn allow_passkey_start(&self, parts: &axum::http::request::Parts) -> bool {
        self.0
            .passkey_starts_per_ip
            .check_key(&self.start_key(parts))
            .is_ok()
    }

    /// Spend one OAuth start for the client that sent `parts`. False when it
    /// has used them up, and the route must redirect with `error=rate`.
    fn allow_oauth_start(&self, parts: &axum::http::request::Parts) -> bool {
        self.0
            .oauth_starts_per_ip
            .check_key(&self.start_key(parts))
            .is_ok()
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
///
/// # Errors
///
/// Returns the database error if a delete fails.
pub async fn purge_expired(db: &DatabaseConnection) -> Result<u64, sea_orm::DbErr> {
    use crate::entities::{auth_challenge, magic_link_token, session};
    use sea_orm::{ColumnTrait as _, EntityTrait as _, QueryFilter as _};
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
        .route("/api/auth/oauth/apple/finish", get(oauth::apple_finish))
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
    #[expect(
        clippy::expect_used,
        reason = "no secret can be made without the OS random source, and every caller would only turn this into a 500; failing loudly is the safe response"
    )]
    getrandom::fill(&mut bytes).expect("internal error: the OS random source failed");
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
