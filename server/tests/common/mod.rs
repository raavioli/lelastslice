//! Test setup shared by the integration tests: one throwaway database per
//! test, created and migrated through `SeaORM`, dropped when the test ends.

#![expect(
    dead_code,
    clippy::expect_used,
    clippy::panic,
    clippy::print_stderr,
    clippy::unwrap_used,
    reason = "shared test helpers: each test crate uses a subset of them, a failed unwrap or index is the test failing, and stderr names a leaked database and each connection retry"
)]

use std::sync::atomic::{AtomicUsize, Ordering};

use lelastslice_server::migration::{Migrator, MigratorTrait as _};
use sea_orm::{
    ConnectOptions, ConnectionTrait as _, Database, DatabaseConnection, DbErr, RuntimeErr, sqlx,
};

static NEXT: AtomicUsize = AtomicUsize::new(0);

/// Split `DATABASE_URL` into the part before the database name and the
/// query string (if any), so a sibling database can be addressed.
fn split_url(url: &str) -> (String, String) {
    let (base, query) = match url.split_once('?') {
        Some((b, q)) => (b, format!("?{q}")),
        None => (url, String::new()),
    };
    let (prefix, _db) = base.rsplit_once('/').expect("DATABASE_URL has no database");
    (format!("{prefix}/"), query)
}

/// How many times a step that opens connections is tried, so at most four
/// retries (LLS-89). Through the port forward into the Colima VM a
/// connection closed before Postgres answered in 1 of 15 concurrent runs of
/// the auth test binaries (2026-12-08, the ticket), and in 3 of 10 rounds
/// of 29 test binaries at once (2026-12-10); the second try of this loop
/// succeeded every time it was
/// exercised (one injected fault per connection in tests, about one in 500
/// injected in a 50 run loop). That is a sample, not a guarantee, so the loop
/// is bounded rather than trusted.
const ATTEMPTS: u32 = 5;

/// How long the admin connect waits. A refused or silent port is a real outage
/// and fails after this, once, instead of the 30 s sqlx waits by default.
const CONNECT_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(10);

/// Whether `err` is the one failure this file retries: a connection closed
/// before the server answered, which sqlx 0.9 reports as a `Protocol` error
/// (`unexpected response from SSLRequest: 0x00`: it reads the reply into a
/// zeroed buffer and ignores a zero length read). With `sslmode=disable` no
/// `SSLRequest` is sent and the same close is an `Io` end of file error, which
/// this does not match. A refused port, a pool timeout, a wrong password or a
/// bad statement is not retried.
fn is_closed_before_reply(err: &DbErr) -> bool {
    matches!(
        err,
        DbErr::Conn(RuntimeErr::SqlxError(e)) if matches!(**e, sqlx::Error::Protocol(_))
    )
}

/// Run `step` until it succeeds, up to [`ATTEMPTS`] times, pausing a little
/// longer after each closed connection. Any other error is returned at once. It
/// nests once: `drop_database` retries inside the create retries when an attempt
/// is abandoned, so the worst case is 5 by 5 attempts, and only for connections
/// closed before a reply, about 3 s of pauses. The 10 s connect timeout is never
/// multiplied, since a silent port is not retried.
pub(crate) async fn retrying<T, F, Fut>(mut step: F) -> Result<T, DbErr>
where
    F: FnMut() -> Fut,
    Fut: Future<Output = Result<T, DbErr>>,
{
    let mut attempt = 1;
    loop {
        match step().await {
            Err(err) if is_closed_before_reply(&err) && attempt < ATTEMPTS => {
                eprintln!(
                    "test database: connection closed before a reply on attempt {attempt}, retrying: {err}"
                );
                tokio::time::sleep(std::time::Duration::from_millis(50 * u64::from(attempt))).await;
                attempt += 1;
            }
            done => return done,
        }
    }
}

/// Connect as the admin: the server `url` names, failing in [`CONNECT_TIMEOUT`].
async fn connect_admin(url: &str) -> Result<DatabaseConnection, DbErr> {
    let mut options = ConnectOptions::new(url);
    options.connect_timeout(CONNECT_TIMEOUT);
    Database::connect(options).await
}

pub(crate) struct TestDb {
    pub conn: DatabaseConnection,
    name: String,
    admin_url: String,
    base_url: String,
}

impl TestDb {
    /// A fresh database with no tables, on the server `DATABASE_URL` names.
    pub(crate) async fn empty() -> Self {
        let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
        Self::empty_at(&url).await
    }

    /// A fresh database with no tables, on the server `url` names.
    pub(crate) async fn empty_at(url: &str) -> Self {
        Self::try_empty_at(url).await.unwrap()
    }

    /// Like [`Self::empty_at`], but hands back the error instead of panicking.
    /// A connection closed before a reply ([`is_closed_before_reply`]) is tried up to [`ATTEMPTS`] times,
    /// each on a fresh database name; any other error comes back at once. A
    /// lost reply to `CREATE DATABASE` can still leave its database behind
    /// (pre existing: the lost reply looks like a failure, and the next attempt
    /// uses a new name).
    pub(crate) async fn try_empty_at(url: &str) -> Result<Self, DbErr> {
        retrying(|| Self::create_at(url)).await
    }

    async fn create_at(url: &str) -> Result<Self, DbErr> {
        let (prefix, query) = split_url(url);
        let name = format!(
            "lls_test_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        );
        let admin = connect_admin(url).await?;
        let created = admin
            .execute_unprepared(&format!("CREATE DATABASE {name}"))
            .await;
        let _ = admin.close().await;
        created?;
        match Database::connect(format!("{prefix}{name}{query}")).await {
            Ok(conn) => Ok(Self {
                conn,
                name,
                admin_url: url.to_owned(),
                base_url: url.to_owned(),
            }),
            Err(err) => {
                // The attempt is abandoned: do not leave its database behind.
                drop_database(url, &name).await;
                Err(err)
            }
        }
    }

    /// The connection URL of this database, for a child process.
    pub(crate) fn url(&self) -> String {
        let (prefix, query) = split_url(&self.base_url);
        format!("{prefix}{}{query}", self.name)
    }

    /// A fresh database with every migration applied.
    ///
    /// Migrating opens more pool connections, so the create and the migrate are
    /// retried together, up to [`ATTEMPTS`] times, each time on a fresh database.
    pub(crate) async fn migrated() -> Self {
        let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
        retrying(|| async {
            let db = Self::create_at(&url).await?;
            Migrator::up(&db.conn, None).await?;
            Ok(db)
        })
        .await
        .unwrap()
    }
}

impl Drop for TestDb {
    fn drop(&mut self) {
        let name = self.name.clone();
        let admin_url = self.admin_url.clone();
        // Drop needs its own runtime: the test's runtime is busy unwinding.
        let _ = std::thread::spawn(move || {
            tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .unwrap()
                .block_on(drop_database(&admin_url, &name));
        })
        .join();
    }
}

/// Remove a test database, best effort: the test is already over. A connection
/// closed before a reply ([`is_closed_before_reply`]) is tried up to
/// [`ATTEMPTS`] times, like the create (LLS-108); on the abandoned create path
/// this nests inside that retry, which stays bounded. If the database cannot
/// be removed, say so on stderr, so the leaked name is visible.
async fn drop_database(admin_url: &str, name: &str) {
    let dropped = retrying(|| async {
        let admin = connect_admin(admin_url).await?;
        let result = admin
            .execute_unprepared(&format!("DROP DATABASE IF EXISTS {name} WITH (FORCE)"))
            .await
            .map(|_| ());
        let _ = admin.close().await;
        result
    })
    .await;
    if let Err(err) = dropped {
        eprintln!("test database {name} was not dropped and is leaked: {err}");
    }
}

/// The vocabulary of every test concept bundle: the one type and the
/// predicates the tests use, `needs` with its inverse `needed_by`.
pub(crate) const TEST_VOCABULARY: &str = "types:\n  Concept: An idea.\npredicates:\n  needs:\n    meaning: Needs it first.\n    inverse: needed_by\n    weights: { general: 1.0, usage: 0.4 }\n  needed_by:\n    meaning: Is needed by it.\n    inverse: needs\n    weights: { general: 0.6, usage: 1.0 }\n  uses:\n    meaning: Uses it.\n    weights: { general: 1.0 }\n";

/// An empty concept bundle folder holding only the test vocabulary.
pub(crate) fn bundle_dir() -> tempfile::TempDir {
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("vocabulary.yaml"), TEST_VOCABULARY).unwrap();
    dir
}

// ---------------------------------------------------------------------------
// The HTTP side: the app with a test configuration, a mailer that keeps what
// it sends, and a client that keeps cookies like a browser.

use std::collections::BTreeMap;
use std::net::{IpAddr, SocketAddr};
use std::sync::{Arc, Mutex};

use axum::Router;
use axum::body::Body;
use axum::extract::ConnectInfo;
use axum::http::{HeaderMap, Method, Request, StatusCode};
use http_body_util::BodyExt as _;
use lelastslice_server::auth::{Auth, AuthConfig};
use lelastslice_server::mail::{Email, MailError, Mailer};
use tower::ServiceExt as _;

pub(crate) const ORIGIN: &str = "http://localhost:8081";

#[derive(Default)]
pub(crate) struct MemoryMailer {
    pub sent: Mutex<Vec<Email>>,
}

impl Mailer for MemoryMailer {
    fn send(
        &self,
        email: Email,
    ) -> std::pin::Pin<Box<dyn Future<Output = Result<(), MailError>> + Send + '_>> {
        self.sent.lock().unwrap().push(email);
        Box::pin(async { Ok(()) })
    }
}

impl MemoryMailer {
    pub(crate) fn count(&self) -> usize {
        self.sent.lock().unwrap().len()
    }

    pub(crate) fn last(&self) -> Email {
        self.sent
            .lock()
            .unwrap()
            .last()
            .cloned()
            .expect("no email sent")
    }

    /// The sign in link in the last email.
    pub(crate) fn last_link(&self) -> String {
        let body = self.last().body;
        body.split_whitespace()
            .find(|w| w.starts_with(ORIGIN))
            .expect("no link in the email")
            .to_owned()
    }

    /// The token in the last email's link.
    pub(crate) fn last_token(&self) -> String {
        token_of(&self.last_link())
    }
}

/// The configuration every test starts from: the local web origin, secure
/// cookies, no OAuth providers, client IPs from the socket only.
pub(crate) fn test_config() -> AuthConfig {
    AuthConfig {
        site_origin: url::Url::parse(ORIGIN).unwrap(),
        cookie_secure: true,
        trusted_proxies: Vec::new(),
        invite_list: None,
        google: None,
        apple: None,
        metadata_ttl: lelastslice_server::auth::DEFAULT_METADATA_TTL,
        metadata_max_stale: lelastslice_server::auth::DEFAULT_METADATA_MAX_STALE,
    }
}

/// The app with the test configuration and a mailer nobody reads, for the
/// catalogue tests.
pub(crate) fn app(db: DatabaseConnection) -> Router {
    let mailer: Arc<dyn Mailer> = Arc::new(MemoryMailer::default());
    lelastslice_server::app(db, Auth::new(test_config(), Some(mailer)).unwrap())
}

pub(crate) struct Harness {
    pub db: TestDb,
    pub mailer: Arc<MemoryMailer>,
    pub router: Router,
}

impl Harness {
    pub(crate) async fn new() -> Self {
        Self::with_config(test_config()).await
    }

    /// The app over `db`, with `embeddings` scoring concept search.
    pub(crate) async fn with_embeddings(
        db: TestDb,
        embeddings: Arc<dyn lelastslice_server::concepts::retrieve::EmbeddingScorer>,
    ) -> Self {
        let mailer = Arc::new(MemoryMailer::default());
        let dyn_mailer: Arc<dyn Mailer> = mailer.clone();
        let router = lelastslice_server::app_with_content_and_embeddings(
            db.conn.clone(),
            Auth::new(test_config(), Some(dyn_mailer)).unwrap(),
            lelastslice_server::payments::Payments::default(),
            lelastslice_server::content::Content::default(),
            embeddings,
        );
        Self { db, mailer, router }
    }

    pub(crate) async fn with_config(config: AuthConfig) -> Self {
        let db = TestDb::migrated().await;
        let mailer = Arc::new(MemoryMailer::default());
        let dyn_mailer: Arc<dyn Mailer> = mailer.clone();
        let router = lelastslice_server::app(
            db.conn.clone(),
            Auth::new(config, Some(dyn_mailer)).unwrap(),
        );
        Self { db, mailer, router }
    }

    /// A browser with no cookies, connecting from 203.0.113.1.
    pub(crate) fn client(&self) -> Client {
        self.client_from("203.0.113.1")
    }

    pub(crate) fn client_from(&self, ip: &str) -> Client {
        Client {
            router: self.router.clone(),
            cookies: BTreeMap::new(),
            ip: ip.parse().unwrap(),
        }
    }

    /// A browser signed in by magic link as `email`.
    pub(crate) async fn signed_in(&self, email: &str) -> Client {
        let mut c = self.client();
        c.sign_in_by_link(self, email).await;
        c
    }
}

/// How long a limit of `n` a minute takes to give one request back.
pub(crate) fn per_minute_refill(n: u32) -> std::time::Duration {
    std::time::Duration::from_secs(60) / n
}

pub(crate) struct Resp {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: Vec<u8>,
}

impl Resp {
    pub(crate) fn json(&self) -> serde_json::Value {
        serde_json::from_slice(&self.body).unwrap_or_else(|_| {
            panic!(
                "not JSON ({}): {}",
                self.status,
                String::from_utf8_lossy(&self.body)
            )
        })
    }

    pub(crate) fn location(&self) -> &str {
        self.headers
            .get("location")
            .expect("no Location header")
            .to_str()
            .unwrap()
    }

    /// Every Set-Cookie header naming `name`.
    pub(crate) fn set_cookie(&self, name: &str) -> Option<String> {
        self.headers
            .get_all("set-cookie")
            .iter()
            .map(|v| v.to_str().unwrap().to_owned())
            .find(|v| v.starts_with(&format!("{name}=")))
    }
}

pub(crate) struct Client {
    pub router: Router,
    pub cookies: BTreeMap<String, String>,
    pub ip: IpAddr,
}

impl Client {
    pub(crate) fn cookie(&self, name: &str) -> Option<String> {
        self.cookies.get(name).cloned()
    }

    /// Send a request with this browser's cookies and connection address,
    /// and keep the cookies the response sets or clears.
    pub(crate) async fn send(&mut self, mut req: Request<Body>) -> Resp {
        if !self.cookies.is_empty() {
            let header = self
                .cookies
                .iter()
                .map(|(k, v)| format!("{k}={v}"))
                .collect::<Vec<_>>()
                .join("; ");
            req.headers_mut().insert("cookie", header.parse().unwrap());
        }
        req.extensions_mut()
            .insert(ConnectInfo(SocketAddr::new(self.ip, 40000)));
        let res = self.router.clone().oneshot(req).await.unwrap();
        let status = res.status();
        let headers = res.headers().clone();
        for v in headers.get_all("set-cookie") {
            let v = v.to_str().unwrap();
            let pair = v.split(';').next().unwrap();
            let (name, value) = pair.split_once('=').unwrap();
            let cleared = value.is_empty()
                || v.split(';')
                    .any(|a| a.trim().eq_ignore_ascii_case("max-age=0"));
            if cleared {
                self.cookies.remove(name);
            } else {
                self.cookies.insert(name.to_owned(), value.to_owned());
            }
        }
        let body = res.into_body().collect().await.unwrap().to_bytes().to_vec();
        Resp {
            status,
            headers,
            body,
        }
    }

    pub(crate) async fn get(&mut self, uri: &str) -> Resp {
        self.send(Request::get(uri).body(Body::empty()).unwrap())
            .await
    }

    /// Ask for `uri` over and over, `pause` apart, until the endpoint answers
    /// 429, and return what it let through and that 429; see
    /// [`Client::until_limited_with`].
    pub(crate) async fn until_limited(
        &mut self,
        uri: &str,
        burst: u32,
        refill: std::time::Duration,
        pause: std::time::Duration,
    ) -> (Vec<StatusCode>, Resp) {
        let uri = uri.to_owned();
        self.until_limited_with(
            move |_| Request::get(&uri).body(Body::empty()).unwrap(),
            burst,
            refill,
            pause,
        )
        .await
    }

    /// Send `next(i)` (the i'th request, from 0) until the endpoint answers
    /// 429, `pause` apart, and return what it let through and that 429.
    ///
    /// A token bucket admits its burst and then one more request for every
    /// `refill` that passes, so how many get through depends on how long the
    /// asking took, and a test that says "the 21st is limited" fails on a
    /// slow machine. This checks the contract instead: no 429 before `burst`
    /// were admitted, and never more admitted than `burst` plus one per whole
    /// `refill` elapsed since the first request. Under one `refill` that is
    /// exactly `burst`. The only slack is [`CLOCK_SKEW`], counted toward the
    /// next refill, because the test measures time with `Instant` and the
    /// limiter with governor's own (quanta) clock, and the two can disagree
    /// by a few milliseconds across a refill boundary.
    pub(crate) async fn until_limited_with(
        &mut self,
        next: impl FnMut(usize) -> Request<Body>,
        burst: u32,
        refill: std::time::Duration,
        pause: std::time::Duration,
    ) -> (Vec<StatusCode>, Resp) {
        self.until_refused_with(
            next,
            |r| r.status == StatusCode::TOO_MANY_REQUESTS,
            burst,
            refill,
            pause,
        )
        .await
    }

    /// [`Client::until_limited_with`] for a route that refuses some other
    /// way than 429 (OAuth start redirects): `refused` says which response
    /// is the refusal.
    pub(crate) async fn until_refused_with(
        &mut self,
        mut next: impl FnMut(usize) -> Request<Body>,
        refused: impl Fn(&Resp) -> bool,
        burst: u32,
        refill: std::time::Duration,
        pause: std::time::Duration,
    ) -> (Vec<StatusCode>, Resp) {
        /// How far the two clocks may disagree.
        const CLOCK_SKEW: std::time::Duration = std::time::Duration::from_millis(20);
        let started = std::time::Instant::now();
        let mut admitted = Vec::new();
        loop {
            let r = self.send(next(admitted.len())).await;
            let refilled =
                usize::try_from((started.elapsed() + CLOCK_SKEW).as_nanos() / refill.as_nanos())
                    .unwrap_or(usize::MAX);
            let most = burst as usize + refilled;
            if refused(&r) {
                assert!(
                    admitted.len() >= burst as usize,
                    "limited after only {} of the burst of {burst}",
                    admitted.len()
                );
                return (admitted, r);
            }
            admitted.push(r.status);
            assert!(
                admitted.len() <= most,
                "{} admitted beyond the burst of {burst} in {:?} (refill every {refill:?})",
                admitted.len(),
                started.elapsed()
            );
            tokio::time::sleep(pause).await;
        }
    }

    /// Make sure the browser holds the CSRF cookie, as a page load would.
    pub(crate) async fn ensure_csrf(&mut self) -> String {
        if self.cookie("lls_csrf").is_none() {
            self.get("/api/auth/providers").await;
        }
        self.cookie("lls_csrf").expect("no lls_csrf cookie issued")
    }

    /// A request as the web app sends it: JSON, the site Origin and the
    /// CSRF header matching the cookie.
    pub(crate) async fn post_json(&mut self, uri: &str, body: serde_json::Value) -> Resp {
        let csrf = self.ensure_csrf().await;
        self.send(
            Request::builder()
                .method(Method::POST)
                .uri(uri)
                .header("content-type", "application/json")
                .header("origin", ORIGIN)
                .header("x-csrf-token", csrf)
                .body(Body::from(body.to_string()))
                .unwrap(),
        )
        .await
    }

    /// POST with the given Origin and CSRF header (None leaves it out).
    pub(crate) async fn post_raw(
        &mut self,
        uri: &str,
        origin: Option<&str>,
        csrf: Option<&str>,
        body: serde_json::Value,
    ) -> Resp {
        let mut b = Request::builder()
            .method(Method::POST)
            .uri(uri)
            .header("content-type", "application/json");
        if let Some(o) = origin {
            b = b.header("origin", o);
        }
        if let Some(t) = csrf {
            b = b.header("x-csrf-token", t);
        }
        self.send(b.body(Body::from(body.to_string())).unwrap())
            .await
    }

    pub(crate) async fn request_link(&mut self, email: &str) -> Resp {
        self.post_json(
            "/api/auth/magic-link",
            serde_json::json!({ "email": email }),
        )
        .await
    }

    /// What the confirm page does with the token from the link's fragment.
    pub(crate) async fn verify(&mut self, token: &str) -> Resp {
        self.post_json(
            "/api/auth/magic-link/verify",
            serde_json::json!({ "token": token }),
        )
        .await
    }

    /// Request a link for `email`, confirm it, and check it signed in.
    pub(crate) async fn sign_in_by_link(&mut self, h: &Harness, email: &str) {
        let r = self.request_link(email).await;
        assert_eq!(r.status, StatusCode::ACCEPTED);
        let r = self.verify(&h.mailer.last_token()).await;
        assert_eq!(
            r.status,
            StatusCode::OK,
            "{}",
            String::from_utf8_lossy(&r.body)
        );
    }
}

/// The token in a magic link URL, which carries it in the fragment:
/// `{ORIGIN}/registrar/confirm#token=...`.
pub(crate) fn token_of(link: &str) -> String {
    link.split_once("#token=")
        .map(|(_, t)| t.to_owned())
        .expect("no #token= in the link")
}

/// A refused link: 400 `{"error":"link"}`.
pub(crate) fn assert_link_refused(r: &Resp) {
    assert_eq!(
        r.status,
        StatusCode::BAD_REQUEST,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json(), serde_json::json!({"error": "link"}));
}

pub(crate) fn sha256(bytes: &[u8]) -> Vec<u8> {
    use sha2::Digest as _;
    sha2::Sha256::digest(bytes).to_vec()
}

pub(crate) fn b64url_decode(s: &str) -> Vec<u8> {
    use base64::Engine as _;
    base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(s)
        .unwrap()
}
