//! Passkeys, driven by webauthn-authenticator-rs's software passkey.
//!
//! The software passkey cannot make a resident (discoverable) credential and
//! leaves the user handle out of its assertions, so the tests stand in for a
//! real platform authenticator in two places that no signature covers: they
//! drop `requireResidentKey` before registering, and at login they name the
//! credential in `allowCredentials` and add the user handle afterwards.

#![expect(
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use axum::http::StatusCode;
use common::{Client, Harness, ORIGIN};
use lelastslice_server::entities::passkey_credential;
use sea_orm::{EntityTrait as _, PaginatorTrait as _};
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

#[tokio::test]
async fn register_then_log_in_with_a_passkey() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let me = c.get("/api/me").await.json();
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut c, &mut key, "Laptop").await;
    assert_eq!(
        c.get("/api/me").await.json()["identities"],
        json!([{"kind": "email"}, {"kind": "passkey", "label": "Laptop"}])
    );

    // A new browser with no session signs in with the passkey alone.
    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    let cred = assert_with(&mut key, r.json(), &reg, me["id"].as_str().unwrap());
    let r = b
        .post_json(
            "/api/auth/passkey/login/finish",
            json!({"credential": cred}),
        )
        .await;
    assert_eq!(
        r.status,
        StatusCode::OK,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json()["id"], me["id"]);
    assert!(b.cookie("lls_session").is_some());
    assert_eq!(b.get("/api/me").await.json()["email"], "ada@example.com");
}

#[tokio::test]
async fn registration_asks_for_a_discoverable_credential() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let r = c
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    let sel = &r.json()["authenticatorSelection"];
    assert_eq!(sel["residentKey"], "required");
    assert_eq!(sel["requireResidentKey"], true);
    assert_eq!(sel["userVerification"], "required");
    let cookie = r.set_cookie("lls_challenge").unwrap();
    assert!(cookie.contains("HttpOnly"), "{cookie}");
}

#[tokio::test]
async fn registering_needs_a_session() {
    let h = Harness::new().await;
    let r = h
        .client()
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn a_registration_challenge_works_once() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let r = c
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    let challenge = c.cookie("lls_challenge").unwrap();
    let mut key = SoftPasskey::new(true);
    let reg = create(&mut key, r.json());
    let body = json!({"credential": reg, "label": "Laptop"});
    let r = c
        .post_json("/api/auth/passkey/register/finish", body.clone())
        .await;
    assert_eq!(r.status, StatusCode::CREATED);
    // Replaying the same challenge and response is refused.
    c.cookies.insert("lls_challenge".into(), challenge);
    let r = c.post_json("/api/auth/passkey/register/finish", body).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "challenge"}));
    assert_eq!(
        passkey_credential::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        1
    );
}

#[tokio::test]
async fn a_registration_challenge_is_bound_to_the_session_that_began_it() {
    let h = Harness::new().await;
    let mut a = h.signed_in("ada@example.com").await;
    let mut b = h.signed_in("ada@example.com").await;
    let r = a
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    let mut key = SoftPasskey::new(true);
    let reg = create(&mut key, r.json());
    // The same user's other session presents A's challenge cookie.
    b.cookies
        .insert("lls_challenge".into(), a.cookie("lls_challenge").unwrap());
    let r = b
        .post_json(
            "/api/auth/passkey/register/finish",
            json!({"credential": reg, "label": "Stolen"}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "challenge"}));
    assert_eq!(
        passkey_credential::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        0
    );
}

#[tokio::test]
async fn a_login_challenge_works_once() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut c, &mut key, "Laptop").await;

    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let challenge = b.cookie("lls_challenge").unwrap();
    let cred = assert_with(&mut key, r.json(), &reg, &id);
    let body = json!({"credential": cred});
    let r = b
        .post_json("/api/auth/passkey/login/finish", body.clone())
        .await;
    assert_eq!(r.status, StatusCode::OK);
    // A replay of the same assertion with the same challenge is refused.
    let mut replay = h.client();
    replay.cookies.insert("lls_challenge".into(), challenge);
    let r = replay
        .post_json("/api/auth/passkey/login/finish", body)
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(replay.cookie("lls_session").is_none());
}

#[tokio::test]
async fn a_login_assertion_only_counts_in_the_browser_that_asked() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut c, &mut key, "Laptop").await;

    // The victim's browser starts a login; an attacker's browser starts its
    // own and submits the victim's signed assertion against it.
    let mut victim = h.client();
    let r = victim
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let cred = assert_with(&mut key, r.json(), &reg, &id);
    let mut attacker = h.client_from("198.51.100.66");
    attacker
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let r = attacker
        .post_json(
            "/api/auth/passkey/login/finish",
            json!({"credential": cred.clone()}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(attacker.cookie("lls_session").is_none());
    // And with no challenge cookie at all.
    let mut bare = h.client();
    let r = bare
        .post_json(
            "/api/auth/passkey/login/finish",
            json!({"credential": cred}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "challenge"}));
}

#[tokio::test]
async fn a_passkey_does_not_sign_in_another_user() {
    let h = Harness::new().await;
    let mut ada = h.signed_in("ada@example.com").await;
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut ada, &mut key, "Laptop").await;
    let mut bob = h.signed_in("bob@example.com").await;
    let bob_id = bob.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();

    // Ada's credential, claiming to be Bob's user handle.
    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let cred = assert_with(&mut key, r.json(), &reg, &bob_id);
    let r = b
        .post_json(
            "/api/auth/passkey/login/finish",
            json!({"credential": cred}),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(b.cookie("lls_session").is_none());
}

#[tokio::test]
async fn the_start_routes_return_the_inner_options_object() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let r = c
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    let o = r.json();
    assert!(o.get("publicKey").is_none(), "wrapped: {o}");
    assert_eq!(o["rp"]["id"], "localhost");
    assert_eq!(o["user"]["name"], "ada@example.com");
    let user_id = common::b64url_decode(o["user"]["id"].as_str().unwrap());
    assert_eq!(
        user_id,
        uuid::Uuid::parse_str(&id).unwrap().as_bytes().to_vec()
    );
    assert!(common::b64url_decode(o["challenge"].as_str().unwrap()).len() >= 32);
    assert!(
        o["pubKeyCredParams"]
            .as_array()
            .is_some_and(|a| !a.is_empty())
    );

    let r = h
        .client()
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
    let o = r.json();
    assert!(o.get("publicKey").is_none(), "wrapped: {o}");
    assert_eq!(o["rpId"], "localhost");
    assert_eq!(o["userVerification"], "required");
    assert!(common::b64url_decode(o["challenge"].as_str().unwrap()).len() >= 32);
    assert!(
        o.get("allowCredentials")
            .is_none_or(|a| a.as_array().is_some_and(Vec::is_empty)),
        "a discoverable login names no credentials: {o}"
    );
}

/// The exact fields @simplewebauthn/browser's startRegistration returns
/// (`RegistrationResponseJSON`), built from what the authenticator made.
fn registration_response_json(reg: &RegisterPublicKeyCredential) -> Value {
    let r = serde_json::to_value(reg).unwrap();
    json!({
        "id": r["id"],
        "rawId": r["rawId"],
        "response": {
            "clientDataJSON": r["response"]["clientDataJSON"],
            "attestationObject": r["response"]["attestationObject"],
            "transports": ["hybrid", "internal"],
            "publicKeyAlgorithm": -7,
        },
        "authenticatorAttachment": "platform",
        "clientExtensionResults": {"credProps": {"rk": true}},
        "type": "public-key",
    })
}

/// The exact fields startAuthentication returns (`AuthenticationResponseJSON`).
fn authentication_response_json(cred: &PublicKeyCredential) -> Value {
    let a = serde_json::to_value(cred).unwrap();
    json!({
        "id": a["id"],
        "rawId": a["rawId"],
        "response": {
            "clientDataJSON": a["response"]["clientDataJSON"],
            "authenticatorData": a["response"]["authenticatorData"],
            "signature": a["response"]["signature"],
            "userHandle": a["response"]["userHandle"],
        },
        "authenticatorAttachment": "platform",
        "clientExtensionResults": {},
        "type": "public-key",
    })
}

#[tokio::test]
async fn simplewebauthn_shaped_bodies_register_and_log_in() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let mut key = SoftPasskey::new(true);

    let r = c
        .post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    let reg = create(&mut key, r.json());
    let body = registration_response_json(&reg);
    for b64 in [
        &body["id"],
        &body["rawId"],
        &body["response"]["clientDataJSON"],
    ] {
        let s = b64.as_str().unwrap();
        assert!(!s.contains(['=', '+', '/']), "not unpadded base64url: {s}");
    }
    let r = c.post_json("/api/auth/passkey/register/finish", body).await;
    assert_eq!(
        r.status,
        StatusCode::CREATED,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json(), json!({"kind": "passkey", "label": "Passkey"}));

    let mut b = h.client();
    let r = b
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let cred = assert_with(&mut key, r.json(), &reg, &id);
    let r = b
        .post_json(
            "/api/auth/passkey/login/finish",
            authentication_response_json(&cred),
        )
        .await;
    assert_eq!(
        r.status,
        StatusCode::OK,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json()["id"], id);
}

#[tokio::test]
async fn a_body_that_is_not_a_credential_is_400_and_keeps_the_challenge() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    c.post_json("/api/auth/passkey/register/start", json!({}))
        .await;
    let r = c
        .post_json("/api/auth/passkey/register/finish", json!({"hello": 1}))
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "credential"}));
    assert!(c.cookie("lls_challenge").is_some());
}

/// LLS-5.3: login/start is unauthenticated and inserts an `auth_challenge`
/// row each time, so one client must not be able to flood it. Past the limit
/// it answers 429 and inserts nothing, and another client is unaffected.
#[tokio::test]
async fn passkey_login_start_is_limited_per_client_and_bounds_challenge_rows() {
    use lelastslice_server::auth::SIGN_IN_STARTS_PER_IP_PER_HOUR;
    use lelastslice_server::entities::auth_challenge;

    let h = Harness::new().await;
    let mut flood = h.client_from("198.51.100.9");
    let csrf = flood.ensure_csrf().await;
    let (admitted, refused) = flood
        .until_limited_with(
            |_| {
                axum::http::Request::builder()
                    .method(axum::http::Method::POST)
                    .uri("/api/auth/passkey/login/start")
                    .header("content-type", "application/json")
                    .header("origin", ORIGIN)
                    .header("x-csrf-token", &csrf)
                    .body(axum::body::Body::from("{}"))
                    .unwrap()
            },
            SIGN_IN_STARTS_PER_IP_PER_HOUR.get(),
            std::time::Duration::from_secs(3600) / SIGN_IN_STARTS_PER_IP_PER_HOUR.get(),
            std::time::Duration::ZERO,
        )
        .await;
    assert_eq!(refused.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(refused.json(), json!({"error": "rate_limited"}));

    // Every admitted start made one row; the refused ones and a further
    // flood made none.
    let rows = async |h: &Harness| auth_challenge::Entity::find().count(&h.db.conn).await;
    assert_eq!(rows(&h).await.unwrap(), admitted.len() as u64);
    for _ in 0..20 {
        let r = flood
            .post_json("/api/auth/passkey/login/start", json!({}))
            .await;
        assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS);
    }
    assert_eq!(rows(&h).await.unwrap(), admitted.len() as u64);

    // The limit is per client address.
    let mut other = h.client_from("198.51.100.10");
    let r = other
        .post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    assert_eq!(r.status, StatusCode::OK);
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

/// The stored passkey (its sign count included) of the only credential.
async fn stored_passkey(h: &Harness) -> Value {
    passkey_credential::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap()
        .passkey
}

#[tokio::test]
async fn a_passkey_logs_in_a_listed_user_when_the_list_is_on() {
    let h = Harness::with_config(invited("ada@example.com")).await;
    let mut c = h.signed_in("ada@example.com").await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned();
    let mut key = SoftPasskey::new(true);
    let reg = register(&mut c, &mut key, "Laptop").await;
    let before = stored_passkey(&h).await;
    let (b, r) = passkey_login(&h, &mut key, &reg, &id).await;
    assert_eq!(r.status, StatusCode::OK);
    assert!(b.cookie("lls_session").is_some());
    // Control for the refusal test below: a genuine login does move the
    // stored passkey, so "unchanged" there means something.
    assert_ne!(stored_passkey(&h).await, before);
}

#[tokio::test]
async fn a_passkey_refuses_a_user_removed_from_the_list() {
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
    let before = stored_passkey(&h).await;
    let (b, r) = passkey_login(&h, &mut key, &reg, &id).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "passkey"}));
    assert!(b.cookie("lls_session").is_none());
    // A refused genuine assertion does not advance the stored sign count.
    assert_eq!(stored_passkey(&h).await, before);
}
