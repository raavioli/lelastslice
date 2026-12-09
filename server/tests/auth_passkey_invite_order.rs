//! The invite list is read after the passkey signature has checked out.
//!
//! Alone in its own test binary because it reads the log: tests that hit the
//! same log callsites with no subscriber can leave their interest cached as
//! "never" and make a capture flaky.

#![expect(
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use axum::http::StatusCode;
use common::{Client, Harness, ORIGIN};
use serde_json::{Value, json};
use webauthn_authenticator_rs::WebauthnAuthenticator as _;
use webauthn_authenticator_rs::prelude::Url;
use webauthn_authenticator_rs::softpasskey::SoftPasskey;
use webauthn_rs::prelude::{
    CreationChallengeResponse, PublicKeyCredential, RegisterPublicKeyCredential,
    RequestChallengeResponse,
};

fn origin() -> Url {
    Url::parse(ORIGIN).unwrap()
}

/// What a browser would do with creation options from register/start (the
/// inner `publicKey` object).
fn create(key: &mut SoftPasskey, options: Value) -> RegisterPublicKeyCredential {
    let mut ccr: CreationChallengeResponse =
        serde_json::from_value(json!({ "publicKey": options })).unwrap();
    if let Some(sel) = ccr.public_key.authenticator_selection.as_mut() {
        sel.require_resident_key = false;
    }
    key.do_registration(origin(), ccr).unwrap()
}

/// What a browser would do with request options from login/start, for the
/// credential `reg` of user `user_id`.
fn assert_with(
    key: &mut SoftPasskey,
    mut options: Value,
    reg: &RegisterPublicKeyCredential,
    user_id: &str,
) -> PublicKeyCredential {
    options["allowCredentials"] = json!([{"type": "public-key", "id": reg.id}]);
    let rcr: RequestChallengeResponse =
        serde_json::from_value(json!({ "publicKey": options })).unwrap();
    let mut cred = key.do_authentication(origin(), rcr).unwrap();
    let handle = uuid::Uuid::parse_str(user_id).unwrap().as_bytes().to_vec();
    cred.response.user_handle = Some(handle);
    cred
}

/// Register a passkey for the signed in client; returns what the
/// authenticator sent, for later logins.
async fn register(
    c: &mut Client,
    key: &mut SoftPasskey,
    label: &str,
) -> RegisterPublicKeyCredential {
    let r = c
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    let reg = create(key, r.json());
    let r = c
        .post_json(
            "/api/auth/passkey/register/finish",
            json!({"credential": reg, "label": label}),
        )
        .await;
    assert_eq!(
        r.status,
        StatusCode::CREATED,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json(), json!({"kind": "passkey", "label": label}));
    reg
}

fn invited(list: &str) -> lelastslice_server::auth::AuthConfig {
    let mut c = common::test_config();
    c.invite_list = Some(lelastslice_server::auth::InviteList::parse(list).unwrap());
    c
}

/// Log in with the passkey from a fresh browser; the finish answer.
async fn passkey_login(
    h: &Harness,
    key: &mut SoftPasskey,
    reg: &RegisterPublicKeyCredential,
    user_id: &str,
) -> (Client, common::Resp) {
    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let cred = assert_with(key, r.json(), reg, user_id);
    let r = b
        .post_json(
            "/api/auth/passkey/login/finish",
            json!({"credential": cred}),
        )
        .await;
    (b, r)
}

#[derive(Clone, Default)]
struct Captured(std::sync::Arc<std::sync::Mutex<Vec<u8>>>);

impl std::io::Write for Captured {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

/// The list is read only once the signature has checked out: a forged
/// assertion for a user off the list is refused by the signature check, not
/// by the list, so it learns nothing about who is invited. The log line the
/// list check writes is the observable; a genuine assertion writes it
/// (control), a forged one must not.
#[tokio::test]
async fn a_forged_assertion_is_refused_by_the_signature_before_the_list_is_read() {
    let captured = Captured::default();
    let sink = captured.clone();
    let subscriber = tracing_subscriber::fmt()
        .with_max_level(tracing::Level::INFO)
        .with_writer(move || sink.clone())
        .with_ansi(false)
        .finish();
    let _guard = tracing::subscriber::set_default(subscriber);
    tracing::info!("capture works");

    let h = Harness::with_config(invited("ada@example.com")).await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut c, &mut key, "Laptop").await;
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        "UPDATE app_user SET email = 'removed@example.com'",
    )
    .await
    .unwrap();
    let logs = || String::from_utf8(captured.0.lock().unwrap().clone()).unwrap();

    // Control: a genuine assertion from the unlisted user reaches the list.
    let (_, r) = passkey_login(&h, &mut key, &reg, &id).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(logs().contains("not invited"), "control: {}", logs());
    let before = logs().len();

    // A forged signature: flip the first byte.
    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let cred = assert_with(&mut key, r.json(), &reg, &id);
    let mut v = serde_json::to_value(&cred).unwrap();
    let sig = &mut v["response"]["signature"];
    if let Some(a) = sig.as_array_mut() {
        a[0] = json!((a[0].as_u64().unwrap() + 1) % 256);
    } else {
        let mut bytes = common::b64url_decode(sig.as_str().unwrap());
        bytes[0] ^= 0xff;
        *sig = json!(base64::Engine::encode(
            &base64::engine::general_purpose::URL_SAFE_NO_PAD,
            bytes
        ));
    }
    let r = b
        .post_json("/api/auth/passkey/login/finish", json!({"credential": v}))
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "passkey"}));
    let after = logs();
    assert!(
        after[before..].contains("passkey login refused"),
        "the signature path wrote nothing: {}",
        &after[before..]
    );
    assert!(
        !after[before..].contains("not invited"),
        "the list was read before the signature: {}",
        &after[before..]
    );
}
