//! Test setup shared by the integration tests: one throwaway database per
//! test, created and migrated through SeaORM, dropped when the test ends.

#![allow(dead_code)]

use std::sync::atomic::{AtomicUsize, Ordering};

use lelastslice_server::migration::{Migrator, MigratorTrait};
use sea_orm::{ConnectionTrait, Database, DatabaseConnection};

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

pub struct TestDb {
    pub conn: DatabaseConnection,
    name: String,
    admin_url: String,
}

impl TestDb {
    /// A fresh database with no tables.
    pub async fn empty() -> Self {
        let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
        let (prefix, query) = split_url(&url);
        let name = format!(
            "lls_test_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        );
        let admin_url = url.clone();
        let admin = Database::connect(&admin_url).await.unwrap();
        admin
            .execute_unprepared(&format!("CREATE DATABASE {name}"))
            .await
            .unwrap();
        admin.close().await.unwrap();
        let conn = Database::connect(format!("{prefix}{name}{query}"))
            .await
            .unwrap();
        TestDb {
            conn,
            name,
            admin_url,
        }
    }

    /// The connection URL of this database, for a child process.
    pub fn url(&self) -> String {
        let url = std::env::var("DATABASE_URL").unwrap();
        let (prefix, query) = split_url(&url);
        format!("{prefix}{}{query}", self.name)
    }

    /// A fresh database with every migration applied.
    pub async fn migrated() -> Self {
        let db = Self::empty().await;
        Migrator::up(&db.conn, None).await.unwrap();
        db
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
                .block_on(async {
                    if let Ok(admin) = Database::connect(&admin_url).await {
                        let _ = admin
                            .execute_unprepared(&format!("DROP DATABASE {name} WITH (FORCE)"))
                            .await;
                    }
                });
        })
        .join();
    }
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
use http_body_util::BodyExt;
use lelastslice_server::auth::{Auth, AuthConfig};
use lelastslice_server::mail::{Email, MailError, Mailer};
use tower::ServiceExt;

pub const ORIGIN: &str = "http://localhost:8081";

#[derive(Default)]
pub struct MemoryMailer {
    pub sent: Mutex<Vec<Email>>,
}

impl Mailer for MemoryMailer {
    fn send(
        &self,
        email: Email,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<(), MailError>> + Send + '_>>
    {
        self.sent.lock().unwrap().push(email);
        Box::pin(async { Ok(()) })
    }
}

impl MemoryMailer {
    pub fn count(&self) -> usize {
        self.sent.lock().unwrap().len()
    }

    pub fn last(&self) -> Email {
        self.sent
            .lock()
            .unwrap()
            .last()
            .cloned()
            .expect("no email sent")
    }

    /// The sign in link in the last email.
    pub fn last_link(&self) -> String {
        let body = self.last().body;
        body.split_whitespace()
            .find(|w| w.starts_with(ORIGIN))
            .expect("no link in the email")
            .to_owned()
    }

    /// The token in the last email's link.
    pub fn last_token(&self) -> String {
        token_of(&self.last_link())
    }
}

/// The configuration every test starts from: the local web origin, secure
/// cookies, no OAuth providers, client IPs from the socket only.
pub fn test_config() -> AuthConfig {
    AuthConfig {
        site_origin: url::Url::parse(ORIGIN).unwrap(),
        cookie_secure: true,
        trust_forwarded_for: false,
        google: None,
        apple: None,
    }
}

/// The app with the test configuration and a mailer nobody reads, for the
/// catalogue tests.
pub fn app(db: sea_orm::DatabaseConnection) -> Router {
    let mailer: Arc<dyn Mailer> = Arc::new(MemoryMailer::default());
    lelastslice_server::app(db, Auth::new(test_config(), Some(mailer)).unwrap())
}

pub struct Harness {
    pub db: TestDb,
    pub mailer: Arc<MemoryMailer>,
    pub router: Router,
}

impl Harness {
    pub async fn new() -> Self {
        Self::with_config(test_config()).await
    }

    pub async fn with_config(config: AuthConfig) -> Self {
        let db = TestDb::migrated().await;
        let mailer = Arc::new(MemoryMailer::default());
        let dyn_mailer: Arc<dyn Mailer> = mailer.clone();
        let router = lelastslice_server::app(
            db.conn.clone(),
            Auth::new(config, Some(dyn_mailer)).unwrap(),
        );
        Harness { db, mailer, router }
    }

    /// A browser with no cookies, connecting from 203.0.113.1.
    pub fn client(&self) -> Client {
        self.client_from("203.0.113.1")
    }

    pub fn client_from(&self, ip: &str) -> Client {
        Client {
            router: self.router.clone(),
            cookies: BTreeMap::new(),
            ip: ip.parse().unwrap(),
        }
    }

    /// A browser signed in by magic link as `email`.
    pub async fn signed_in(&self, email: &str) -> Client {
        let mut c = self.client();
        c.sign_in_by_link(self, email).await;
        c
    }
}

pub struct Resp {
    pub status: StatusCode,
    pub headers: HeaderMap,
    pub body: Vec<u8>,
}

impl Resp {
    pub fn json(&self) -> serde_json::Value {
        serde_json::from_slice(&self.body).unwrap_or_else(|_| {
            panic!(
                "not JSON ({}): {}",
                self.status,
                String::from_utf8_lossy(&self.body)
            )
        })
    }

    pub fn location(&self) -> &str {
        self.headers
            .get("location")
            .expect("no Location header")
            .to_str()
            .unwrap()
    }

    /// Every Set-Cookie header naming `name`.
    pub fn set_cookie(&self, name: &str) -> Option<String> {
        self.headers
            .get_all("set-cookie")
            .iter()
            .map(|v| v.to_str().unwrap().to_owned())
            .find(|v| v.starts_with(&format!("{name}=")))
    }
}

pub struct Client {
    pub router: Router,
    pub cookies: BTreeMap<String, String>,
    pub ip: IpAddr,
}

impl Client {
    pub fn cookie(&self, name: &str) -> Option<String> {
        self.cookies.get(name).cloned()
    }

    /// Send a request with this browser's cookies and connection address,
    /// and keep the cookies the response sets or clears.
    pub async fn send(&mut self, mut req: Request<Body>) -> Resp {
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

    pub async fn get(&mut self, uri: &str) -> Resp {
        self.send(Request::get(uri).body(Body::empty()).unwrap())
            .await
    }

    /// Make sure the browser holds the CSRF cookie, as a page load would.
    pub async fn ensure_csrf(&mut self) -> String {
        if self.cookie("lls_csrf").is_none() {
            self.get("/api/auth/providers").await;
        }
        self.cookie("lls_csrf").expect("no lls_csrf cookie issued")
    }

    /// A request as the web app sends it: JSON, the site Origin and the
    /// CSRF header matching the cookie.
    pub async fn post_json(&mut self, uri: &str, body: serde_json::Value) -> Resp {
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
    pub async fn post_raw(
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

    pub async fn request_link(&mut self, email: &str) -> Resp {
        self.post_json(
            "/api/auth/magic-link",
            serde_json::json!({ "email": email }),
        )
        .await
    }

    /// What the confirm page does with the token from the link's fragment.
    pub async fn verify(&mut self, token: &str) -> Resp {
        self.post_json(
            "/api/auth/magic-link/verify",
            serde_json::json!({ "token": token }),
        )
        .await
    }

    /// Request a link for `email`, confirm it, and check it signed in.
    pub async fn sign_in_by_link(&mut self, h: &Harness, email: &str) {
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
pub fn token_of(link: &str) -> String {
    link.split_once("#token=")
        .map(|(_, t)| t.to_owned())
        .expect("no #token= in the link")
}

/// A refused link: 400 `{"error":"link"}`.
pub fn assert_link_refused(r: &Resp) {
    assert_eq!(
        r.status,
        StatusCode::BAD_REQUEST,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json(), serde_json::json!({"error": "link"}));
}

pub fn sha256(bytes: &[u8]) -> Vec<u8> {
    use sha2::Digest;
    sha2::Sha256::digest(bytes).to_vec()
}

pub fn b64url_decode(s: &str) -> Vec<u8> {
    use base64::Engine;
    base64::engine::general_purpose::URL_SAFE_NO_PAD
        .decode(s)
        .unwrap()
}
