//! The guards around sign in: CSRF double submit and Origin on every state
//! changing request, rate limits on magic link requests, and no secrets in
//! the logs.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::io::Write;
use std::sync::{Arc, Mutex};

use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use common::{Harness, ORIGIN, test_config};
use lelastslice_server::entities::session;
use sea_orm::{EntityTrait as _, PaginatorTrait as _};
use serde_json::json;

/// For one route: every way of leaving out or faking the CSRF header or the
/// Origin is 403, and the genuine request is not.
async fn assert_guarded(h: &Harness, c: &mut common::Client, uri: &str, body: serde_json::Value) {
    let csrf = c.ensure_csrf().await;
    let cases: [(&str, Option<&str>, Option<&str>); 6] = [
        ("no csrf header", Some(ORIGIN), None),
        (
            "wrong csrf header",
            Some(ORIGIN),
            Some("AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"),
        ),
        ("empty csrf header", Some(ORIGIN), Some("")),
        ("no origin", None, Some(&csrf)),
        ("foreign origin", Some("https://evil.example"), Some(&csrf)),
        (
            "origin with another port",
            Some("http://localhost:9999"),
            Some(&csrf),
        ),
    ];
    let mails = h.mailer.count();
    for (what, origin, token) in cases {
        let r = c.post_raw(uri, origin, token, body.clone()).await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{uri}: {what}");
    }
    assert_eq!(
        h.mailer.count(),
        mails,
        "{uri}: a refused request sent mail"
    );
}

#[tokio::test]
async fn an_anonymous_post_needs_csrf_and_origin() {
    let h = Harness::new().await;
    let mut c = h.client();
    assert_guarded(
        &h,
        &mut c,
        "/api/auth/magic-link",
        json!({"email": "ada@example.com"}),
    )
    .await;
    // Control: the same request with both is accepted.
    assert_eq!(
        c.request_link("ada@example.com").await.status,
        StatusCode::ACCEPTED
    );
}

#[tokio::test]
async fn a_signed_in_post_needs_csrf_and_origin() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    assert_guarded(&h, &mut c, "/api/auth/logout", json!({})).await;
    // None of those logged the user out.
    assert_eq!(session::Entity::find().count(&h.db.conn).await.unwrap(), 1);
    assert_eq!(c.get("/api/me").await.status, StatusCode::OK);
    assert_guarded(&h, &mut c, "/api/auth/passkey/register/start", json!({})).await;
    // Control: logout with both works.
    let r = c.post_json("/api/auth/logout", json!({})).await;
    assert_eq!(r.status, StatusCode::NO_CONTENT);
}

#[tokio::test]
async fn a_csrf_header_without_the_cookie_is_refused() {
    let h = Harness::new().await;
    let mut c = h.client();
    let csrf = c.ensure_csrf().await;
    c.cookies.remove("lls_csrf");
    let r = c
        .post_raw(
            "/api/auth/magic-link",
            Some(ORIGIN),
            Some(&csrf),
            json!({"email": "a@b.co"}),
        )
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
}

#[tokio::test]
async fn put_and_delete_are_guarded_too() {
    let h = Harness::new().await;
    let mut c = h.client();
    for method in [Method::PUT, Method::DELETE, Method::PATCH] {
        let r = c
            .send(
                Request::builder()
                    .method(method.clone())
                    .uri("/api/me")
                    .body(Body::empty())
                    .unwrap(),
            )
            .await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{method}");
    }
}

#[tokio::test]
async fn magic_links_are_limited_to_five_an_hour_per_email() {
    let h = Harness::new().await;
    for i in 0..5 {
        // A fresh address each time from a fresh IP, so only the email counts.
        let mut c = h.client_from(&format!("198.51.100.{i}"));
        let r = c.request_link("ada@example.com").await;
        assert_eq!(r.status, StatusCode::ACCEPTED, "request {i}");
    }
    let mut c = h.client_from("198.51.100.99");
    let r = c.request_link(" ADA@example.com").await;
    assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(h.mailer.count(), 5);
    // Control: another address from the same IP is not limited.
    assert_eq!(
        c.request_link("bob@example.com").await.status,
        StatusCode::ACCEPTED
    );
}

#[tokio::test]
async fn magic_links_are_limited_to_thirty_an_hour_per_ip() {
    let h = Harness::new().await;
    let mut c = h.client_from("198.51.100.7");
    for i in 0..30 {
        let r = c.request_link(&format!("user{i}@example.com")).await;
        assert_eq!(r.status, StatusCode::ACCEPTED, "request {i}");
    }
    let r = c.request_link("one-more@example.com").await;
    assert_eq!(r.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(h.mailer.count(), 30);
    // Control: another IP is not limited.
    let mut other = h.client_from("198.51.100.8");
    assert_eq!(
        other.request_link("one-more@example.com").await.status,
        StatusCode::ACCEPTED
    );
}

async fn post_link_with_forwarded_for(
    c: &mut common::Client,
    email: &str,
    xff: &str,
) -> StatusCode {
    let csrf = c.ensure_csrf().await;
    c.send(
        Request::builder()
            .method(Method::POST)
            .uri("/api/auth/magic-link")
            .header("content-type", "application/json")
            .header("origin", ORIGIN)
            .header("x-csrf-token", csrf)
            .header("x-forwarded-for", xff)
            .body(Body::from(json!({"email": email}).to_string()))
            .unwrap(),
    )
    .await
    .status
}

#[tokio::test]
async fn a_forged_forwarded_for_does_not_escape_the_ip_limit() {
    let h = Harness::new().await;
    let mut c = h.client_from("198.51.100.7");
    for i in 0..30 {
        let s = post_link_with_forwarded_for(
            &mut c,
            &format!("u{i}@example.com"),
            &format!("10.0.0.{i}"),
        )
        .await;
        assert_eq!(s, StatusCode::ACCEPTED);
    }
    let s = post_link_with_forwarded_for(&mut c, "x@example.com", "10.9.9.9").await;
    assert_eq!(s, StatusCode::TOO_MANY_REQUESTS);
}

#[tokio::test]
async fn a_forwarded_for_header_from_an_untrusted_peer_is_ignored() {
    let mut config = test_config();
    config.trusted_proxies = lelastslice_server::auth::proxy::parse_list("172.18.0.5").unwrap();
    let h = Harness::with_config(config).await;
    // A direct caller, not our proxy, forging a new address each time: it
    // is still one client.
    let mut direct = h.client_from("192.0.2.66");
    for i in 0..30 {
        let s = post_link_with_forwarded_for(
            &mut direct,
            &format!("f{i}@example.com"),
            &format!("10.0.0.{i}"),
        )
        .await;
        assert_eq!(s, StatusCode::ACCEPTED);
    }
    let s = post_link_with_forwarded_for(&mut direct, "x@example.com", "10.9.9.9").await;
    assert_eq!(s, StatusCode::TOO_MANY_REQUESTS);
}

#[tokio::test]
async fn behind_a_trusted_proxy_the_last_forwarded_for_hop_is_the_client() {
    let mut config = test_config();
    config.trusted_proxies = lelastslice_server::auth::proxy::parse_list("172.18.0.5").unwrap();
    let h = Harness::with_config(config).await;
    // Every request reaches us from the proxy's address.
    let mut proxy = h.client_from("172.18.0.5");
    for i in 0..30 {
        // A client can prepend anything; the proxy appends the real peer.
        let s = post_link_with_forwarded_for(
            &mut proxy,
            &format!("u{i}@example.com"),
            &format!("1.1.1.{i}, 198.51.100.7"),
        )
        .await;
        assert_eq!(s, StatusCode::ACCEPTED);
    }
    let s = post_link_with_forwarded_for(&mut proxy, "x@example.com", "198.51.100.7").await;
    assert_eq!(s, StatusCode::TOO_MANY_REQUESTS);
    // Control: another real client behind the same proxy is not limited.
    let s = post_link_with_forwarded_for(&mut proxy, "y@example.com", "198.51.100.8").await;
    assert_eq!(s, StatusCode::ACCEPTED);
}

#[derive(Clone, Default)]
struct Captured(Arc<Mutex<Vec<u8>>>);

impl Write for Captured {
    fn write(&mut self, buf: &[u8]) -> std::io::Result<usize> {
        self.0.lock().unwrap().extend_from_slice(buf);
        Ok(buf.len())
    }
    fn flush(&mut self) -> std::io::Result<()> {
        Ok(())
    }
}

/// Every log line at every level, from every crate, while a whole magic
/// link sign in and logout runs, holds neither the link token, the session
/// token, nor the CSRF token.
#[tokio::test(flavor = "current_thread")]
async fn no_token_reaches_the_logs() {
    let captured = Captured::default();
    let sink = captured.clone();
    let subscriber = tracing_subscriber::fmt()
        .with_max_level(tracing::Level::TRACE)
        .with_writer(move || sink.clone())
        .with_ansi(false)
        .finish();
    let _guard = tracing::subscriber::set_default(subscriber);
    tracing::info!("capture works");

    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    assert_eq!(c.verify(&token).await.status, StatusCode::OK);
    let session = c.cookie("lls_session").unwrap();
    let csrf = c.cookie("lls_csrf").unwrap();
    assert_eq!(c.get("/api/me").await.status, StatusCode::OK);
    // A replayed and an unknown token take the error paths, and so do the
    // refused ways in: a GET with the token, and a POST without CSRF.
    assert_eq!(c.verify(&token).await.status, StatusCode::BAD_REQUEST);
    c.verify("forged-token-value").await;
    c.get(&format!("/api/auth/magic-link/verify?token={token}"))
        .await;
    c.post_raw(
        "/api/auth/magic-link/verify",
        Some(ORIGIN),
        None,
        json!({"token": "forged-token-value"}),
    )
    .await;
    c.post_json("/api/auth/logout", json!({})).await;

    let logs = String::from_utf8(captured.0.lock().unwrap().clone()).unwrap();
    assert!(logs.contains("capture works"), "the capture is not working");
    for (what, secret) in [
        ("link token", &token),
        ("session", &session),
        ("csrf", &csrf),
    ] {
        assert!(
            !logs.contains(secret.as_str()),
            "the {what} token is in the logs"
        );
    }
    assert!(
        !logs.contains("forged-token-value"),
        "a submitted token is in the logs"
    );
}

/// The web app's first load calls /api/me (401 when signed out) and
/// /api/auth/providers; either must hand it the CSRF cookie, so its first
/// POST can succeed.
#[tokio::test]
async fn a_signed_out_me_hands_out_the_csrf_cookie_for_the_first_post() {
    let h = Harness::new().await;
    let mut c = h.client();
    let r = c.get("/api/me").await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    assert!(
        r.set_cookie("lls_csrf").is_some(),
        "no csrf cookie on the 401"
    );
    let csrf = c.cookie("lls_csrf").unwrap();
    let r = c
        .post_raw(
            "/api/auth/magic-link",
            Some(ORIGIN),
            Some(&csrf),
            json!({"email": "ada@example.com"}),
        )
        .await;
    assert_eq!(r.status, StatusCode::ACCEPTED);
    // Once the browser holds it, it is not replaced on every response.
    let again = c.get("/api/auth/providers").await;
    assert!(again.set_cookie("lls_csrf").is_none());
}

#[tokio::test]
async fn a_first_post_before_any_get_is_refused() {
    let h = Harness::new().await;
    for uri in [
        "/api/auth/magic-link",
        "/api/auth/passkey/login/start",
        "/api/auth/passkey/login/finish",
    ] {
        let mut c = h.client();
        let r = c
            .post_raw(
                uri,
                Some(ORIGIN),
                Some("guessed"),
                json!({"email": "ada@example.com"}),
            )
            .await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{uri}");
    }
    assert_eq!(h.mailer.count(), 0);
}

/// One IPv6 holder usually has a whole /64, so the per IP limit counts the
/// /64, not the address.
#[tokio::test]
async fn ipv6_clients_are_limited_per_64_prefix() {
    let h = Harness::new().await;
    for i in 0..30 {
        let mut c = h.client_from(&format!("2001:db8:1:2::{:x}", i + 1));
        let r = c.request_link(&format!("u{i}@example.com")).await;
        assert_eq!(r.status, StatusCode::ACCEPTED, "request {i}");
    }
    let mut same_64 = h.client_from("2001:db8:1:2:ffff::1");
    assert_eq!(
        same_64.request_link("x@example.com").await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
    // Control: the next /64 is a different client.
    let mut next_64 = h.client_from("2001:db8:1:3::1");
    assert_eq!(
        next_64.request_link("x@example.com").await.status,
        StatusCode::ACCEPTED
    );
}
