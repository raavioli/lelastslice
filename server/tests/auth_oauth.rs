//! Sign in with Google and Apple against a mock `OpenID` provider on
//! 127.0.0.1: discovery, JWKS, and a token endpoint that enforces PKCE and
//! single use codes and signs RS256 ID tokens.

#![expect(
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use axum::body::Body;
use axum::extract::State;
use axum::http::{Method, Request, StatusCode};
use axum::routing::{get, post};
use axum::{Form, Json, Router};
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use common::{Client, Harness, ORIGIN, test_config};
use jsonwebtoken::{Algorithm, DecodingKey, EncodingKey, Header, Validation};
use lelastslice_server::auth::{AppleConfig, AuthConfig, OidcConfig};
use lelastslice_server::entities::{app_user, auth_challenge, auth_identity, session};
use rsa::pkcs1::EncodeRsaPrivateKey as _;
use rsa::traits::PublicKeyParts as _;
use sea_orm::sea_query::Expr;
use sea_orm::{ColumnTrait as _, EntityTrait as _, PaginatorTrait as _, QueryFilter as _};
use serde_json::{Value, json};

const GOOGLE_CLIENT: &str = "google-client-id";
const APPLE_CLIENT: &str = "com.lelastslice.web";

struct Keys {
    rsa_pem: String,
    n: String,
    e: String,
    apple_private_pem: String,
    apple_public_pem: String,
}

/// One RSA key for the provider and one P-256 key for "Apple", per test
/// binary.
fn keys() -> &'static Keys {
    static KEYS: OnceLock<Keys> = OnceLock::new();
    KEYS.get_or_init(|| {
        use p256::pkcs8::{EncodePrivateKey as _, EncodePublicKey as _, LineEnding};
        let mut rng = rsa::rand_core::OsRng;
        let rsa = rsa::RsaPrivateKey::new(&mut rng, 2048).unwrap();
        let ec = p256::SecretKey::random(&mut rng);
        Keys {
            rsa_pem: rsa.to_pkcs1_pem(LineEnding::LF).unwrap().to_string(),
            n: URL_SAFE_NO_PAD.encode(rsa.n().to_bytes_be()),
            e: URL_SAFE_NO_PAD.encode(rsa.e().to_bytes_be()),
            apple_private_pem: ec.to_pkcs8_pem(LineEnding::LF).unwrap().to_string(),
            apple_public_pem: ec.public_key().to_public_key_pem(LineEnding::LF).unwrap(),
        }
    })
}

/// What the provider will put in the ID token for the next approval.
#[derive(Clone)]
struct Person {
    sub: String,
    email: Option<String>,
    email_verified: Value,
    /// Overrides the nonce from the authorization request.
    nonce: Option<String>,
    /// Overrides the audience (the client id).
    aud: Option<String>,
}

fn person(sub: &str, email: &str) -> Person {
    Person {
        sub: sub.into(),
        email: Some(email.into()),
        email_verified: json!(true),
        nonce: None,
        aud: None,
    }
}

struct Grant {
    client_id: String,
    redirect_uri: String,
    challenge: String,
    nonce: String,
    person: Person,
}

struct IdpState {
    issuer: String,
    grants: Mutex<HashMap<String, Grant>>,
    token_requests: Mutex<Vec<HashMap<String, String>>>,
    discovery_requests: Mutex<u32>,
    /// Discovery answers 500 while this is set.
    discovery_fails: AtomicBool,
    /// Discovery waits for a permit from `gate` while this is set.
    discovery_gated: AtomicBool,
    gate: tokio::sync::Semaphore,
}

impl Idp {
    fn discovery_count(&self) -> u32 {
        *self.0.discovery_requests.lock().unwrap()
    }

    fn fail_discovery(&self, on: bool) {
        self.0.discovery_fails.store(on, Ordering::SeqCst);
    }

    fn gate_discovery(&self) {
        self.0.discovery_gated.store(true, Ordering::SeqCst);
    }

    fn release_discovery(&self) {
        self.0.discovery_gated.store(false, Ordering::SeqCst);
        self.0.gate.add_permits(1000);
    }

    /// Wait (up to 3 s) until discovery has been asked for `n` times.
    async fn wait_for_discovery_count(&self, n: u32) {
        for _ in 0..300 {
            if self.discovery_count() >= n {
                return;
            }
            tokio::time::sleep(Duration::from_millis(10)).await;
        }
        assert!(
            self.discovery_count() >= n,
            "discovery was asked {} times, not {n}",
            self.discovery_count()
        );
    }
}

#[derive(Clone)]
struct Idp(Arc<IdpState>);

async fn discovery(State(idp): State<Idp>) -> (StatusCode, Json<Value>) {
    *idp.0.discovery_requests.lock().unwrap() += 1;
    if idp.0.discovery_gated.load(Ordering::SeqCst) {
        idp.0.gate.acquire().await.unwrap().forget();
    }
    if idp.0.discovery_fails.load(Ordering::SeqCst) {
        return (StatusCode::INTERNAL_SERVER_ERROR, Json(json!({})));
    }
    let i = &idp.0.issuer;
    (
        StatusCode::OK,
        Json(json!({
            "issuer": i,
            "authorization_endpoint": format!("{i}/authorize"),
            "token_endpoint": format!("{i}/token"),
            "jwks_uri": format!("{i}/jwks"),
            "response_types_supported": ["code"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": ["RS256"],
        })),
    )
}

async fn jwks() -> Json<Value> {
    let k = keys();
    Json(
        json!({"keys": [{"kty": "RSA", "use": "sig", "alg": "RS256", "kid": "k1", "n": k.n, "e": k.e}]}),
    )
}

async fn token(
    State(idp): State<Idp>,
    Form(f): Form<HashMap<String, String>>,
) -> (StatusCode, Json<Value>) {
    idp.0.token_requests.lock().unwrap().push(f.clone());
    let bad = |what: &str| {
        (
            StatusCode::BAD_REQUEST,
            Json(json!({"error": "invalid_grant", "error_description": what})),
        )
    };
    let Some(grant) = f
        .get("code")
        .and_then(|c| idp.0.grants.lock().unwrap().remove(c))
    else {
        return bad("unknown or used code");
    };
    if f.get("grant_type").map(String::as_str) != Some("authorization_code") {
        return bad("grant_type");
    }
    if f.get("client_id") != Some(&grant.client_id)
        || f.get("redirect_uri") != Some(&grant.redirect_uri)
    {
        return bad("client or redirect");
    }
    let verifier = f.get("code_verifier").cloned().unwrap_or_default();
    let computed = URL_SAFE_NO_PAD.encode(common::sha256(verifier.as_bytes()));
    if computed != grant.challenge {
        return bad("PKCE verifier does not match the challenge");
    }
    let now = chrono::Utc::now().timestamp();
    let p = grant.person;
    let mut claims = json!({
        "iss": idp.0.issuer,
        "aud": p.aud.unwrap_or(grant.client_id),
        "sub": p.sub,
        "iat": now,
        "exp": now + 300,
        "nonce": p.nonce.unwrap_or(grant.nonce),
        "email_verified": p.email_verified,
    });
    if let Some(e) = p.email {
        claims["email"] = json!(e);
    }
    let mut header = Header::new(Algorithm::RS256);
    header.kid = Some("k1".into());
    let id_token = jsonwebtoken::encode(
        &header,
        &claims,
        &EncodingKey::from_rsa_pem(keys().rsa_pem.as_bytes()).unwrap(),
    )
    .unwrap();
    (
        StatusCode::OK,
        Json(
            json!({"access_token": "at", "token_type": "Bearer", "expires_in": 300, "id_token": id_token}),
        ),
    )
}

async fn start_idp() -> Idp {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr: SocketAddr = listener.local_addr().unwrap();
    let idp = Idp(Arc::new(IdpState {
        issuer: format!("http://{addr}"),
        grants: Mutex::default(),
        token_requests: Mutex::default(),
        discovery_requests: Mutex::default(),
        discovery_fails: AtomicBool::new(false),
        discovery_gated: AtomicBool::new(false),
        gate: tokio::sync::Semaphore::new(0),
    }));
    let router = Router::new()
        .route("/.well-known/openid-configuration", get(discovery))
        .route("/jwks", get(jwks))
        .route("/token", post(token))
        .with_state(idp.clone());
    tokio::spawn(async move { axum::serve(listener, router).await.unwrap() });
    idp
}

fn config_for(idp: &Idp) -> AuthConfig {
    let mut c = test_config();
    c.google = Some(OidcConfig {
        issuer: idp.0.issuer.clone(),
        client_id: GOOGLE_CLIENT.into(),
        client_secret: "google-secret".into(),
    });
    c.apple = Some(AppleConfig {
        issuer: idp.0.issuer.clone(),
        client_id: APPLE_CLIENT.into(),
        team_id: "TEAM123456".into(),
        key_id: "KEY1234567".into(),
        private_key_pem: keys().apple_private_pem.clone(),
    });
    c
}

async fn setup() -> (Harness, Idp) {
    let idp = start_idp().await;
    let h = Harness::with_config(config_for(&idp)).await;
    (h, idp)
}

/// Like [`setup`], with the metadata cache lifetimes shortened so a test can
/// outlive them.
async fn setup_with_cache(ttl: Duration, max_stale: Duration) -> (Harness, Idp) {
    let idp = start_idp().await;
    let mut c = config_for(&idp);
    c.metadata_ttl = ttl;
    c.metadata_max_stale = max_stale;
    let h = Harness::with_config(c).await;
    (h, idp)
}

/// GET /start and return the authorization request's parameters.
async fn begin(c: &mut Client, idp: &Idp, provider: &str) -> HashMap<String, String> {
    // /start only works for a browser that already holds the CSRF cookie, as
    // one that loaded the registrar page does.
    c.ensure_csrf().await;
    let r = c.get(&format!("/api/auth/oauth/{provider}/start")).await;
    assert_eq!(
        r.status,
        StatusCode::SEE_OTHER,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert!(
        r.location()
            .starts_with(&format!("{}/authorize?", idp.0.issuer)),
        "{}",
        r.location()
    );
    let url = url::Url::parse(r.location()).unwrap();
    url.query_pairs().into_owned().collect()
}

/// The provider approves the request for `p` and returns the code.
fn approve(idp: &Idp, req: &HashMap<String, String>, p: Person) -> String {
    let code = format!("code-{}", uuid::Uuid::new_v4());
    idp.0.grants.lock().unwrap().insert(
        code.clone(),
        Grant {
            client_id: req["client_id"].clone(),
            redirect_uri: req["redirect_uri"].clone(),
            challenge: req["code_challenge"].clone(),
            nonce: req["nonce"].clone(),
            person: p,
        },
    );
    code
}

async fn google_callback(c: &mut Client, code: &str, state: &str) -> common::Resp {
    c.get(&format!(
        "/api/auth/oauth/google/callback?code={code}&state={state}"
    ))
    .await
}

/// Apple's callback as a real browser sends it: a cross site form POST, with
/// Apple's Origin and no CSRF header. The browser withholds every SameSite=Lax
/// cookie (the session, the CSRF cookie) from it and sends only the
/// SameSite=None `lls_oauth`, so that is all this sends. Cookies the answer
/// sets or clears are applied to the client's full jar.
async fn apple_callback(c: &mut Client, code: &str, state: &str) -> common::Resp {
    let full = std::mem::take(&mut c.cookies);
    c.cookies = full
        .iter()
        .filter(|(k, _)| k.as_str() == "lls_oauth")
        .map(|(k, v)| (k.clone(), v.clone()))
        .collect();
    let r = c
        .send(
            Request::builder()
                .method(Method::POST)
                .uri("/api/auth/oauth/apple/callback")
                .header("content-type", "application/x-www-form-urlencoded")
                .header("origin", "https://appleid.apple.com")
                .body(Body::from(format!("code={code}&state={state}")))
                .unwrap(),
        )
        .await;
    let mut merged = full;
    for v in r.headers.get_all("set-cookie") {
        let name = v.to_str().unwrap().split('=').next().unwrap().to_owned();
        match c.cookies.get(&name) {
            Some(value) => merged.insert(name, value.clone()),
            None => merged.remove(&name),
        };
    }
    c.cookies = merged;
    r
}

/// The whole Apple sign in after the provider approved: the cross site
/// callback, then the browser follows its 303 with the full jar. Returns the
/// answer of the second hop.
async fn apple_sign_in(c: &mut Client, code: &str, state: &str) -> common::Resp {
    let r = apple_callback(c, code, state).await;
    assert_eq!(r.status, StatusCode::SEE_OTHER);
    let to = r.location().to_owned();
    c.get(&to).await
}

const FINISH: &str = "/api/auth/oauth/apple/finish";

async fn sessions(h: &Harness) -> u64 {
    session::Entity::find().count(&h.db.conn).await.unwrap()
}

async fn finish_challenges(h: &Harness) -> u64 {
    auth_challenge::Entity::find()
        .filter(auth_challenge::Column::Kind.eq("oauth_apple_finish"))
        .count(&h.db.conn)
        .await
        .unwrap()
}

/// A browser holding only the session cookie `token`.
fn holding(h: &Harness, token: &str) -> Client {
    let mut c = h.client();
    c.cookies.insert("lls_session".into(), token.into());
    c
}

fn refused(r: &common::Resp) {
    assert_eq!(
        r.status,
        StatusCode::SEE_OTHER,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.location(), "/registrar?error=oauth");
}

#[tokio::test]
async fn unconfigured_providers_are_404() {
    let h = Harness::new().await;
    let mut c = h.client();
    for p in ["google", "apple", "github"] {
        assert_eq!(
            c.get(&format!("/api/auth/oauth/{p}/start")).await.status,
            StatusCode::NOT_FOUND,
            "{p}"
        );
        assert_eq!(
            c.get(&format!("/api/auth/oauth/{p}/callback?code=x&state=y"))
                .await
                .status,
            StatusCode::NOT_FOUND,
            "{p}"
        );
    }
}

#[tokio::test]
async fn configured_providers_are_listed_as_enabled() {
    let (h, _idp) = setup().await;
    let r = h.client().get("/api/auth/providers").await;
    assert_eq!(
        r.json(),
        json!([
            {"id": "email", "enabled": true},
            {"id": "passkey", "enabled": true},
            {"id": "google", "enabled": true},
            {"id": "apple", "enabled": true}
        ])
    );
}

#[tokio::test]
async fn google_start_sends_state_nonce_and_an_s256_pkce_challenge() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    assert_eq!(req["client_id"], GOOGLE_CLIENT);
    assert_eq!(req["response_type"], "code");
    assert_eq!(
        req["redirect_uri"],
        format!("{ORIGIN}/api/auth/oauth/google/callback")
    );
    assert_eq!(req["code_challenge_method"], "S256");
    assert!(
        URL_SAFE_NO_PAD
            .decode(&req["code_challenge"])
            .unwrap()
            .len()
            == 32
    );
    assert!(req["state"].len() >= 16 && req["nonce"].len() >= 16);
    let scopes: Vec<&str> = req["scope"].split(' ').collect();
    assert!(
        scopes.contains(&"openid") && scopes.contains(&"email"),
        "{scopes:?}"
    );
    // The state, nonce and verifier stay on the server; the browser gets
    // an opaque HttpOnly cookie.
    let cookie = c.cookies.get("lls_oauth").unwrap().clone();
    for v in [&req["state"], &req["nonce"]] {
        assert!(!cookie.contains(v.as_str()));
    }
    let r = c.get("/api/auth/oauth/google/start").await;
    let set = r.set_cookie("lls_oauth").unwrap();
    for attr in ["HttpOnly", "Secure", "SameSite=Lax", "Path=/api/auth/oauth"] {
        assert!(set.contains(attr), "{set}");
    }
}

/// Only Apple's callback is a cross site POST, so only its flow cookie is
/// SameSite=None; Google's GET callback is a top level navigation.
#[tokio::test]
async fn only_the_apple_flow_cookie_is_sent_cross_site() {
    let (h, _idp) = setup().await;
    let mut c = h.client();
    c.ensure_csrf().await;
    let set = c
        .get("/api/auth/oauth/apple/start")
        .await
        .set_cookie("lls_oauth")
        .unwrap();
    for attr in [
        "HttpOnly",
        "Secure",
        "SameSite=None",
        "Path=/api/auth/oauth",
    ] {
        assert!(set.contains(attr), "{set}");
    }
}

#[tokio::test]
async fn google_sign_in_creates_the_user_and_the_session() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "Grace@Example.com"));
    let r = google_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.status, StatusCode::SEE_OTHER);
    assert_eq!(r.location(), "/registrar");
    let me = c.get("/api/me").await.json();
    assert_eq!(me["email"], "grace@example.com");
    assert_eq!(me["identities"], json!([{"kind": "google"}]));
    assert!(
        c.cookie("lls_oauth").is_none(),
        "the flow cookie was not cleared"
    );
    // The token request authenticated the client in the body.
    let t = idp
        .0
        .token_requests
        .lock()
        .unwrap()
        .last()
        .cloned()
        .unwrap();
    assert_eq!(t["client_secret"], "google-secret");
}

#[tokio::test]
async fn google_joins_the_account_with_the_same_verified_email() {
    let (h, idp) = setup().await;
    let mut a = h.signed_in("grace@example.com").await;
    let id = a.get("/api/me").await.json()["id"].clone();
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    assert_eq!(
        google_callback(&mut c, &code, &req["state"])
            .await
            .location(),
        "/registrar"
    );
    let me = c.get("/api/me").await.json();
    assert_eq!(me["id"], id);
    assert_eq!(
        me["identities"],
        json!([{"kind": "email"}, {"kind": "google"}])
    );

    // Next time the subject alone finds the user, whatever the email says.
    let mut d = h.client();
    let req = begin(&mut d, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "new-address@example.com"));
    assert_eq!(
        google_callback(&mut d, &code, &req["state"])
            .await
            .location(),
        "/registrar"
    );
    assert_eq!(d.get("/api/me").await.json()["id"], id);
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn an_unverified_email_creates_and_joins_nothing() {
    let (h, idp) = setup().await;
    h.signed_in("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let mut p = person("g-evil", "grace@example.com");
    p.email_verified = json!(false);
    let code = approve(&idp, &req, p);
    refused(&google_callback(&mut c, &code, &req["state"]).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(
        auth_identity::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        1
    );
}

#[tokio::test]
async fn a_wrong_state_is_refused_before_the_code_is_spent() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    refused(&google_callback(&mut c, &code, "forged-state-value").await);
    assert!(c.cookie("lls_session").is_none());
    assert!(
        idp.0.token_requests.lock().unwrap().is_empty(),
        "the code was exchanged"
    );
    // The flow is spent too: the right state no longer works.
    refused(&google_callback(&mut c, &code, &req["state"]).await);
    // And no state at all.
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    refused(
        &c.get(&format!("/api/auth/oauth/google/callback?code={code}"))
            .await,
    );
}

#[tokio::test]
async fn a_callback_in_another_browser_is_refused() {
    let (h, idp) = setup().await;
    // An attacker starts a flow, gets a code for their own account, and
    // sends the callback link to a victim.
    let mut attacker = h.client();
    let req = begin(&mut attacker, &idp, "google").await;
    let code = approve(&idp, &req, person("g-attacker", "attacker@example.com"));
    let mut victim = h.client();
    refused(&google_callback(&mut victim, &code, &req["state"]).await);
    assert!(victim.cookie("lls_session").is_none());
}

#[tokio::test]
async fn a_wrong_nonce_is_refused() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let mut p = person("g-123", "grace@example.com");
    p.nonce = Some("replayed-nonce".into());
    let code = approve(&idp, &req, p);
    refused(&google_callback(&mut c, &code, &req["state"]).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 0);
}

#[tokio::test]
async fn an_id_token_for_another_client_is_refused() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let mut p = person("g-123", "grace@example.com");
    p.aud = Some("someone-elses-client".into());
    let code = approve(&idp, &req, p);
    refused(&google_callback(&mut c, &code, &req["state"]).await);
    assert!(c.cookie("lls_session").is_none());
}

#[tokio::test]
async fn the_code_exchange_carries_the_pkce_verifier() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    assert_eq!(
        google_callback(&mut c, &code, &req["state"])
            .await
            .location(),
        "/registrar"
    );
    let t = idp
        .0
        .token_requests
        .lock()
        .unwrap()
        .last()
        .cloned()
        .unwrap();
    let verifier = &t["code_verifier"];
    assert!(verifier.len() >= 43, "{verifier}");
    assert_eq!(
        URL_SAFE_NO_PAD.encode(common::sha256(verifier.as_bytes())),
        req["code_challenge"]
    );
}

#[tokio::test]
async fn a_flow_works_once() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let flow_cookie = c.cookie("lls_oauth").unwrap();
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    assert_eq!(
        google_callback(&mut c, &code, &req["state"])
            .await
            .location(),
        "/registrar"
    );
    let mut replay = h.client();
    replay.cookies.insert("lls_oauth".into(), flow_cookie);
    refused(&google_callback(&mut replay, &code, &req["state"]).await);
    assert!(replay.cookie("lls_session").is_none());
}

#[tokio::test]
async fn apple_signs_in_by_form_post_with_a_signed_client_secret() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    assert_eq!(req["response_mode"], "form_post");
    assert_eq!(req["client_id"], APPLE_CLIENT);
    let scopes: Vec<&str> = req["scope"].split(' ').collect();
    assert!(
        scopes.contains(&"name") && scopes.contains(&"email"),
        "{scopes:?}"
    );
    // Apple sends email_verified as a string.
    let mut p = person("001234.abcd", "x7@privaterelay.appleid.com");
    p.email_verified = json!("true");
    let code = approve(&idp, &req, p);
    let r = apple_sign_in(&mut c, &code, &req["state"]).await;
    assert_eq!(
        r.status,
        StatusCode::SEE_OTHER,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.location(), "/registrar");
    let me = c.get("/api/me").await.json();
    assert_eq!(me["identities"], json!([{"kind": "apple"}]));

    let t = idp
        .0
        .token_requests
        .lock()
        .unwrap()
        .last()
        .cloned()
        .unwrap();
    let mut v = Validation::new(Algorithm::ES256);
    v.set_audience(&[idp.0.issuer.as_str()]);
    v.set_issuer(&["TEAM123456"]);
    let secret = jsonwebtoken::decode::<Value>(
        &t["client_secret"],
        &DecodingKey::from_ec_pem(keys().apple_public_pem.as_bytes()).unwrap(),
        &v,
    )
    .unwrap();
    assert_eq!(secret.header.kid.as_deref(), Some("KEY1234567"));
    assert_eq!(secret.claims["sub"], APPLE_CLIENT);
    let life = secret.claims["exp"].as_i64().unwrap() - secret.claims["iat"].as_i64().unwrap();
    assert_eq!(life, 300);
}

#[tokio::test]
async fn apple_with_a_wrong_state_is_refused() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    refused(&apple_callback(&mut c, &code, "forged-state-value").await);
    assert!(c.cookie("lls_session").is_none());
}

#[tokio::test]
async fn each_provider_answers_only_its_own_way() {
    let (h, _idp) = setup().await;
    let mut c = h.client();
    // Apple never answers with a GET.
    assert_eq!(
        c.get("/api/auth/oauth/apple/callback?code=x&state=y")
            .await
            .status,
        StatusCode::METHOD_NOT_ALLOWED
    );
    // A cross site POST to Google's callback meets the CSRF guard.
    let r = c
        .send(
            Request::builder()
                .method(Method::POST)
                .uri("/api/auth/oauth/google/callback")
                .header("content-type", "application/x-www-form-urlencoded")
                .header("origin", "https://evil.example")
                .body(Body::from("code=x&state=y"))
                .unwrap(),
        )
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
}

/// LLS-5.3: /start is unauthenticated and inserts an `auth_challenge` row each
/// time, so one client must not be able to flood it. Past the limit it
/// redirects to the registrar with `error=rate` and inserts nothing, and
/// another client is unaffected.
#[tokio::test]
async fn oauth_start_is_limited_per_client_and_bounds_challenge_rows() {
    use lelastslice_server::auth::SIGN_IN_STARTS_PER_IP_PER_HOUR;
    use lelastslice_server::entities::auth_challenge;

    let (h, _idp) = setup().await;
    let mut flood = h.client_from("198.51.100.9");
    flood.ensure_csrf().await;
    let burst = SIGN_IN_STARTS_PER_IP_PER_HOUR.get();
    let (admitted, refused) = flood
        .until_refused_with(
            |_| {
                Request::get("/api/auth/oauth/google/start")
                    .body(Body::empty())
                    .unwrap()
            },
            is_rate_refusal,
            burst,
            Duration::from_secs(3600) / burst,
            Duration::ZERO,
        )
        .await;
    assert_eq!(refused.status, StatusCode::SEE_OTHER);
    assert_eq!(refused.location(), "/registrar?error=rate");

    let rows = async |h: &Harness| auth_challenge::Entity::find().count(&h.db.conn).await;
    assert_eq!(rows(&h).await.unwrap(), admitted.len() as u64);
    for _ in 0..20 {
        assert!(is_rate_refusal(
            &flood.get("/api/auth/oauth/google/start").await
        ));
    }
    assert_eq!(rows(&h).await.unwrap(), admitted.len() as u64);

    // Apple's start shares the OAuth budget; passkey login has its own, so
    // it still answers; and another client address is unaffected.
    assert!(is_rate_refusal(
        &flood.get("/api/auth/oauth/apple/start").await
    ));
    let r = flood
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    let mut other = h.client_from("198.51.100.10");
    other.ensure_csrf().await;
    assert_eq!(
        other.get("/api/auth/oauth/google/start").await.status,
        StatusCode::SEE_OTHER
    );
}

fn is_rate_refusal(r: &common::Resp) -> bool {
    r.status == StatusCode::SEE_OTHER && r.location() == "/registrar?error=rate"
}

/// The other direction: a client that has used up its passkey starts can
/// still start an OAuth sign in.
#[tokio::test]
async fn exhausting_passkey_starts_leaves_oauth_start_working() {
    use lelastslice_server::auth::SIGN_IN_STARTS_PER_IP_PER_HOUR;

    let (h, idp) = setup().await;
    let mut c = h.client_from("198.51.100.11");
    let mut last = StatusCode::OK;
    for _ in 0..=SIGN_IN_STARTS_PER_IP_PER_HOUR.get() {
        last = c
            .post_json("/api/auth/passkey/login/start", json!({}))
            .await
            .status;
    }
    assert_eq!(last, StatusCode::TOO_MANY_REQUESTS);
    begin(&mut c, &idp, "google").await;
}

/// LLS-5.3 review: /start is a GET, so the CSRF guard lets a cross site
/// `<img>` through, and it carries no `lls_csrf` cookie (SameSite=Lax keeps
/// it off subresource requests). Such a request must spend no budget and
/// insert no challenge, or any web page could use up a shared address's
/// starts.
#[tokio::test]
async fn cookieless_oauth_starts_spend_no_budget_and_insert_no_challenge() {
    use lelastslice_server::auth::SIGN_IN_STARTS_PER_IP_PER_HOUR;
    use lelastslice_server::entities::auth_challenge;

    let (h, idp) = setup().await;
    let ip = "198.51.100.12";
    // Each request is a fresh browser: an image tag keeps no cookie.
    for _ in 0..(SIGN_IN_STARTS_PER_IP_PER_HOUR.get() + 10) {
        let r = h.client_from(ip).get("/api/auth/oauth/google/start").await;
        assert_eq!(r.status, StatusCode::SEE_OTHER);
        assert_eq!(r.location(), "/registrar");
        assert!(r.set_cookie("lls_oauth").is_none());
    }
    assert_eq!(
        auth_challenge::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        0
    );
    // The budget is untouched: passkey and OAuth starts still work.
    let mut c = h.client_from(ip);
    let r = c
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    begin(&mut c, &idp, "apple").await;
}

/// LLS-5.3 review: a start over its limit must be refused before the
/// provider's metadata is fetched, or a flood makes the server call out.
#[tokio::test]
async fn an_over_limit_oauth_start_fetches_no_provider_metadata() {
    use lelastslice_server::auth::SIGN_IN_STARTS_PER_IP_PER_HOUR;

    let (h, idp) = setup().await;
    let mut c = h.client_from("198.51.100.13");
    c.ensure_csrf().await;
    // Google's metadata is fetched once and cached; Apple's is not fetched
    // yet. Both providers share the stub's discovery route.
    for _ in 0..SIGN_IN_STARTS_PER_IP_PER_HOUR.get() {
        assert_eq!(
            c.get("/api/auth/oauth/google/start").await.status,
            StatusCode::SEE_OTHER
        );
    }
    let before = *idp.0.discovery_requests.lock().unwrap();
    assert_eq!(before, 1, "google's metadata is cached after one fetch");
    assert!(is_rate_refusal(&c.get("/api/auth/oauth/apple/start").await));
    assert_eq!(
        *idp.0.discovery_requests.lock().unwrap(),
        before,
        "a refused start fetched metadata"
    );
}

// ---------------------------------------------------------------------------
// LLS-5.9: Apple's callback is a cross site POST, so the browser withholds the
// SameSite=Lax session cookie from it and the old session would survive.
// The callback therefore hands over to a same site GET that carries it.

/// Sign `email` in by magic link, then through Apple, as one browser.
async fn apple_flow_after_magic_link(h: &Harness, idp: &Idp, email: &str) -> (Client, String) {
    let mut c = h.signed_in(email).await;
    let old = c.cookie("lls_session").unwrap();
    let req = begin(&mut c, idp, "apple").await;
    let mut p = person("001234.abcd", email);
    p.email_verified = json!("true");
    let code = approve(idp, &req, p);
    let r = apple_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.status, StatusCode::SEE_OTHER);
    assert_eq!(r.location(), FINISH);
    (c, old)
}

#[tokio::test]
async fn apple_callback_deletes_the_old_session_row() {
    let (h, idp) = setup().await;
    let (mut c, old) = apple_flow_after_magic_link(&h, &idp, "grace@example.com").await;
    // The cross site POST starts no session: the hop does.
    assert_eq!(sessions(&h).await, 1, "the callback itself made a session");
    let r = c.get(FINISH).await;
    assert_eq!(r.status, StatusCode::SEE_OTHER);
    assert_eq!(r.location(), "/registrar");
    assert_eq!(sessions(&h).await, 1, "the old session row survived");
    let new = c.cookie("lls_session").unwrap();
    assert_ne!(new, old);
    assert_eq!(
        holding(&h, &old).get("/api/me").await.status,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(
        holding(&h, &new).get("/api/me").await.status,
        StatusCode::OK
    );
    assert!(c.cookie("lls_oauth").is_none(), "the finish cookie stayed");
}

#[tokio::test]
async fn the_apple_callback_hands_over_with_a_lax_httponly_cookie_and_no_token_in_the_url() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    let r = apple_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), FINISH);
    let token = c.cookie("lls_oauth").unwrap();
    assert!(!r.location().contains(&token));
    assert!(r.set_cookie("lls_session").is_none());
    let set = r.set_cookie("lls_oauth").unwrap();
    for attr in [
        "HttpOnly",
        "Secure",
        "SameSite=Lax",
        "Path=/api/auth/oauth",
        "Max-Age=60",
    ] {
        assert!(set.contains(attr), "{set}");
    }
    assert!(!set.contains("SameSite=None"), "{set}");
    assert_eq!(finish_challenges(&h).await, 1);
}

#[tokio::test]
async fn the_apple_hop_works_only_in_the_browser_that_posted() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    let r = apple_callback(&mut c, &code, &req["state"]).await;
    // A victim's browser sent to the constant URL has no finish cookie.
    let mut other = h.client();
    refused(&other.get(r.location()).await);
    assert!(other.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 0);
    // The real one still can.
    assert_eq!(c.get(FINISH).await.location(), "/registrar");
    assert_eq!(sessions(&h).await, 1);
}

#[tokio::test]
async fn the_apple_finish_token_works_once() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    apple_callback(&mut c, &code, &req["state"]).await;
    let token = c.cookie("lls_oauth").unwrap();
    assert_eq!(c.get(FINISH).await.location(), "/registrar");
    let mut replay = h.client();
    replay.cookies.insert("lls_oauth".into(), token);
    refused(&replay.get(FINISH).await);
    assert!(replay.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 1);
}

#[tokio::test]
async fn an_expired_apple_finish_token_is_refused() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    apple_callback(&mut c, &code, &req["state"]).await;
    auth_challenge::Entity::update_many()
        .col_expr(
            auth_challenge::Column::ExpiresAt,
            Expr::value(chrono::Utc::now() - chrono::Duration::seconds(1)),
        )
        .filter(auth_challenge::Column::Kind.eq("oauth_apple_finish"))
        .exec(&h.db.conn)
        .await
        .unwrap();
    refused(&c.get(FINISH).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn the_apple_finish_token_lives_about_a_minute() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    apple_callback(&mut c, &code, &req["state"]).await;
    let row = auth_challenge::Entity::find()
        .filter(auth_challenge::Column::Kind.eq("oauth_apple_finish"))
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    let left = row.expires_at - chrono::Utc::now();
    assert!(
        left > chrono::Duration::seconds(50) && left <= chrono::Duration::seconds(60),
        "{left}"
    );
}

#[tokio::test]
async fn a_user_deleted_during_the_apple_hop_is_refused() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    apple_callback(&mut c, &code, &req["state"]).await;
    app_user::Entity::update_many()
        .col_expr(app_user::Column::DeletedAt, Expr::current_timestamp())
        .exec(&h.db.conn)
        .await
        .unwrap();
    refused(&c.get(FINISH).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn an_ordinary_apple_flow_cookie_cannot_finish() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    begin(&mut c, &idp, "apple").await;
    refused(&c.get(FINISH).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn the_apple_finish_without_a_cookie_is_refused() {
    let (h, _idp) = setup().await;
    refused(&h.client().get(FINISH).await);
}

#[tokio::test]
async fn an_apple_callback_with_a_wrong_state_makes_no_session_and_no_finish_challenge() {
    let (h, idp) = setup().await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "a@example.com"));
    refused(&apple_callback(&mut c, &code, "forged-state-value").await);
    assert_eq!(sessions(&h).await, 0);
    assert_eq!(finish_challenges(&h).await, 0);
    refused(&c.get(FINISH).await);
}

#[tokio::test]
async fn google_still_rotates_the_session_in_one_step() {
    let (h, idp) = setup().await;
    let mut c = h.signed_in("grace@example.com").await;
    let old = c.cookie("lls_session").unwrap();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    let r = google_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), "/registrar");
    assert_eq!(sessions(&h).await, 1);
    assert_eq!(
        holding(&h, &old).get("/api/me").await.status,
        StatusCode::UNAUTHORIZED
    );
    assert_eq!(c.get("/api/me").await.status, StatusCode::OK);
    assert_eq!(finish_challenges(&h).await, 0);
}

// ---------------------------------------------------------------------------
// LLS-5.9: provider metadata is served stale while one background fetch
// refreshes it.

const SHORT_TTL: Duration = Duration::from_millis(200);
const A_DAY: Duration = Duration::from_secs(24 * 3600);

/// Let the cache's `SHORT_TTL` run out.
async fn outlive_ttl() {
    tokio::time::sleep(SHORT_TTL + Duration::from_millis(150)).await;
}

#[tokio::test]
async fn start_serves_stale_metadata_when_discovery_fails_after_the_ttl() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    let mut c = h.client();
    begin(&mut c, &idp, "google").await;
    assert_eq!(idp.discovery_count(), 1);
    outlive_ttl().await;
    idp.fail_discovery(true);
    // begin asserts the redirect to the provider.
    begin(&mut c, &idp, "google").await;
    // The refresh was attempted, and one attempt only: more starts, over a
    // while, still serve stale and ask the provider nothing more.
    idp.wait_for_discovery_count(2).await;
    for _ in 0..30 {
        begin(&mut c, &idp, "google").await;
        assert_eq!(idp.discovery_count(), 2);
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
}

#[tokio::test]
async fn concurrent_starts_do_not_queue_behind_one_discovery() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    let mut c = h.client();
    begin(&mut c, &idp, "google").await;
    outlive_ttl().await;
    idp.gate_discovery();
    let mut tasks = tokio::task::JoinSet::new();
    for i in 0..8 {
        let mut client = h.client_from(&format!("203.0.113.{}", 10 + i));
        let idp = idp.clone();
        tasks.spawn(async move { begin(&mut client, &idp, "google").await });
    }
    // The gate stays shut until all 8 starts have answered, so a start queued
    // behind the refresh can never answer. The test passes by the starts
    // finishing, not by their speed; this bound only turns a queued start
    // into a failure instead of a hang, and is far above any loaded run.
    let all_answered = tokio::time::timeout(Duration::from_secs(60), async {
        let mut served = 0;
        while let Some(done) = tasks.join_next().await {
            done.unwrap();
            served += 1;
        }
        served
    })
    .await;
    // The refresh is still gated at the provider, and its request is already
    // on the way: wait for it to arrive rather than assume it has.
    idp.wait_for_discovery_count(2).await;
    let count = idp.discovery_count();
    idp.release_discovery();
    assert_eq!(
        all_answered.ok(),
        Some(8),
        "some starts queued behind the discovery"
    );
    assert_eq!(count, 2, "one refresh, not one per caller");
}

#[tokio::test]
async fn a_cold_cache_with_failing_discovery_refuses() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    idp.fail_discovery(true);
    let mut c = h.client();
    c.ensure_csrf().await;
    refused(&c.get("/api/auth/oauth/google/start").await);
}

#[tokio::test]
async fn concurrent_starts_on_a_cold_cache_share_one_fetch() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    idp.gate_discovery();
    let mut tasks = tokio::task::JoinSet::new();
    for i in 0..8 {
        let mut client = h.client_from(&format!("203.0.113.{}", 10 + i));
        let idp = idp.clone();
        tasks.spawn(async move { begin(&mut client, &idp, "google").await });
    }
    idp.wait_for_discovery_count(1).await;
    tokio::time::sleep(Duration::from_millis(200)).await;
    let count = idp.discovery_count();
    idp.release_discovery();
    while let Some(done) = tasks.join_next().await {
        done.unwrap();
    }
    assert_eq!(count, 1, "each caller fetched on its own");
    assert_eq!(idp.discovery_count(), 1);
}

#[tokio::test]
async fn stale_metadata_past_the_hard_maximum_is_refused() {
    let (h, idp) = setup_with_cache(Duration::from_millis(100), Duration::from_millis(400)).await;
    let mut c = h.client();
    begin(&mut c, &idp, "google").await;
    tokio::time::sleep(Duration::from_millis(600)).await;
    idp.fail_discovery(true);
    refused(&c.get("/api/auth/oauth/google/start").await);
}

#[tokio::test]
async fn a_failed_refresh_backs_off_before_the_next_attempt() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    let mut c = h.client();
    begin(&mut c, &idp, "google").await;
    outlive_ttl().await;
    idp.fail_discovery(true);
    begin(&mut c, &idp, "google").await;
    idp.wait_for_discovery_count(2).await;
    // Ask again, over and over, for a full second. If the failed refresh is
    // still running, these starts find it in flight and start nothing; once
    // it is over, only the back off stops the next one, and a refresh that
    // started would reach the provider within milliseconds. So a missing
    // back off shows as a third request, whenever the first one finished. The
    // exact "finished, then idle" state is pinned by the unit test
    // `a_failed_refresh_backs_off_and_starts_nothing_more`.
    for _ in 0..100 {
        begin(&mut c, &idp, "google").await;
        assert_eq!(idp.discovery_count(), 2, "retried inside the back off");
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
}

#[tokio::test]
async fn a_callback_completes_from_stale_metadata_while_discovery_fails() {
    let (h, idp) = setup_with_cache(SHORT_TTL, A_DAY).await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-123", "grace@example.com"));
    outlive_ttl().await;
    idp.fail_discovery(true);
    let r = google_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), "/registrar");
    assert_eq!(c.get("/api/me").await.json()["email"], "grace@example.com");
}

// The pilot invite list gates every way in: the OAuth callback and the Apple
// finish refuse an address that is not on it, new or existing.

async fn setup_invited(list: &str) -> (Harness, Idp) {
    let idp = start_idp().await;
    let mut c = config_for(&idp);
    c.invite_list = Some(lelastslice_server::auth::InviteList::parse(list).unwrap());
    let h = Harness::with_config(c).await;
    (h, idp)
}

#[tokio::test]
async fn google_signs_a_listed_address_in_when_the_list_is_on() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-1", "Grace@Example.com"));
    let r = google_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), "/registrar");
    assert_eq!(c.get("/api/me").await.json()["email"], "grace@example.com");
}

#[tokio::test]
async fn google_creates_no_user_and_no_session_for_an_unlisted_address() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-2", "mallory@example.com"));
    refused(&google_callback(&mut c, &code, &req["state"]).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    assert_eq!(
        auth_identity::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        0
    );
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn google_refuses_an_existing_user_whose_address_is_no_longer_listed() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "google").await;
    let code = approve(&idp, &req, person("g-3", "grace@example.com"));
    assert_eq!(
        google_callback(&mut c, &code, &req["state"])
            .await
            .location(),
        "/registrar"
    );
    // The address leaves the list: the same subject is now refused.
    app_user::Entity::update_many()
        .col_expr(app_user::Column::Email, Expr::value("removed@example.com"))
        .exec(&h.db.conn)
        .await
        .unwrap();
    let mut d = h.client();
    let req = begin(&mut d, &idp, "google").await;
    let code = approve(&idp, &req, person("g-3", "grace@example.com"));
    refused(&google_callback(&mut d, &code, &req["state"]).await);
    assert!(d.cookie("lls_session").is_none());
    // Only the first sign in's session exists.
    assert_eq!(sessions(&h).await, 1);
}

#[tokio::test]
async fn apple_refuses_an_unlisted_address_at_the_callback() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "mallory@example.com"));
    refused(&apple_callback(&mut c, &code, &req["state"]).await);
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    assert_eq!(finish_challenges(&h).await, 0);
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn apple_finish_refuses_a_user_removed_from_the_list_during_the_hop() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "grace@example.com"));
    let r = apple_callback(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), FINISH);
    app_user::Entity::update_many()
        .col_expr(app_user::Column::Email, Expr::value("removed@example.com"))
        .exec(&h.db.conn)
        .await
        .unwrap();
    refused(&c.get(FINISH).await);
    assert!(c.cookie("lls_session").is_none());
    assert_eq!(sessions(&h).await, 0);
}

#[tokio::test]
async fn apple_signs_a_listed_address_in_when_the_list_is_on() {
    let (h, idp) = setup_invited("grace@example.com").await;
    let mut c = h.client();
    let req = begin(&mut c, &idp, "apple").await;
    let code = approve(&idp, &req, person("001234.abcd", "grace@example.com"));
    let r = apple_sign_in(&mut c, &code, &req["state"]).await;
    assert_eq!(r.location(), "/registrar");
    assert_eq!(c.get("/api/me").await.json()["email"], "grace@example.com");
}
