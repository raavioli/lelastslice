//! Sign in by email magic link, sessions, /api/me and logout.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use axum::http::StatusCode;
use chrono::{Duration, Utc};
use common::{Harness, ORIGIN, assert_link_refused, b64url_decode, sha256, test_config, token_of};
use lelastslice_server::entities::{app_user, magic_link_token, session};
use sea_orm::{
    ColumnTrait as _, ConnectionTrait as _, EntityTrait as _, PaginatorTrait as _, QueryFilter as _,
};
use serde_json::json;

#[tokio::test]
async fn providers_lists_email_and_passkey_and_disables_unconfigured_oauth() {
    let h = Harness::new().await;
    let r = h.client().get("/api/auth/providers").await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(
        r.json(),
        json!([
            {"id": "email", "enabled": true},
            {"id": "passkey", "enabled": true},
            {"id": "google", "enabled": false},
            {"id": "apple", "enabled": false}
        ])
    );
}

#[tokio::test]
async fn a_page_load_gets_a_readable_csrf_cookie() {
    let h = Harness::new().await;
    let r = h.client().get("/api/auth/providers").await;
    let c = r.set_cookie("lls_csrf").expect("no lls_csrf cookie");
    let value = c.split(';').next().unwrap().split_once('=').unwrap().1;
    assert!(
        b64url_decode(value).len() >= 32,
        "csrf token too short: {c}"
    );
    assert!(
        !c.contains("HttpOnly"),
        "the web app must be able to read it: {c}"
    );
    assert!(c.contains("SameSite=Lax"), "{c}");
    assert!(c.contains("Secure"), "{c}");
    assert!(c.contains("Path=/"), "{c}");
}

#[tokio::test]
async fn a_magic_link_request_is_accepted_and_sends_one_link() {
    let h = Harness::new().await;
    let mut c = h.client();
    let r = c.request_link("ada@example.com").await;
    assert_eq!(r.status, StatusCode::ACCEPTED);
    assert_eq!(h.mailer.count(), 1);
    let email = h.mailer.last();
    assert_eq!(email.to, "ada@example.com");
    // The token rides in the fragment, which browsers never send to a
    // server, so it stays out of proxy logs and Referer headers.
    assert!(
        h.mailer
            .last_link()
            .starts_with(&format!("{ORIGIN}/registrar/confirm#token=")),
        "{}",
        email.body
    );
    assert!(email.body.contains("/registrar/confirm#token="));
    assert!(!email.body.contains("?token="), "{}", email.body);
}

#[tokio::test]
async fn the_answer_is_the_same_whether_or_not_the_account_exists() {
    let h = Harness::new().await;
    h.signed_in("known@example.com").await;
    let known = h.client().request_link("known@example.com").await;
    let unknown = h.client().request_link("nobody@example.com").await;
    assert_eq!(known.status, StatusCode::ACCEPTED);
    assert_eq!(unknown.status, known.status);
    assert_eq!(unknown.body, known.body);
}

fn invited(emails: &str) -> lelastslice_server::auth::AuthConfig {
    let mut c = test_config();
    c.invite_list = Some(lelastslice_server::auth::InviteList::parse(emails).unwrap());
    c
}

#[tokio::test]
async fn a_listed_email_gets_a_link_and_an_unlisted_one_gets_none() {
    let h = Harness::with_config(invited("ada@example.com, grace@example.com")).await;
    let listed = h.client().request_link("ada@example.com").await;
    assert_eq!(listed.status, StatusCode::ACCEPTED);
    assert_eq!(h.mailer.count(), 1);
    assert_eq!(h.mailer.last().to, "ada@example.com");
    let unlisted = h.client().request_link("mallory@example.com").await;
    assert_eq!(unlisted.status, StatusCode::ACCEPTED);
    assert_eq!(h.mailer.count(), 1, "an unlisted address was mailed");
    // No link row either: nothing was issued.
    assert_eq!(
        magic_link_token::Entity::find()
            .count(&h.db.conn)
            .await
            .unwrap(),
        1
    );
}

#[tokio::test]
async fn the_answer_for_an_unlisted_email_is_byte_identical_to_a_listed_one() {
    let h = Harness::with_config(invited("ada@example.com")).await;
    let listed = h.client().request_link("ada@example.com").await;
    let unlisted = h.client().request_link("mallory@example.com").await;
    assert_eq!(unlisted.status, listed.status);
    assert_eq!(unlisted.body, listed.body);
    // Headers: the same names, and no Set-Cookie beyond the CSRF cookie
    // (every response sets it, with its own random value). The date differs
    // by the clock and is left out.
    let names = |r: &common::Resp| {
        let mut n: Vec<String> = r
            .headers
            .keys()
            .map(|k| k.as_str().to_owned())
            .filter(|k| k != "date")
            .collect();
        n.sort();
        n
    };
    assert_eq!(names(&unlisted), names(&listed));
    let cookies = |r: &common::Resp| {
        r.headers
            .get_all("set-cookie")
            .iter()
            .map(|v| v.to_str().unwrap().split('=').next().unwrap().to_owned())
            .collect::<Vec<_>>()
    };
    assert_eq!(cookies(&unlisted), cookies(&listed));
    assert!(
        cookies(&listed).iter().all(|n| n == "lls_csrf"),
        "{:?}",
        cookies(&listed)
    );
}

#[tokio::test]
async fn case_and_spaces_around_a_listed_email_still_get_a_link() {
    let h = Harness::with_config(invited("Ada@Example.com")).await;
    for (n, variant) in ["ada@example.com", "ADA@EXAMPLE.COM", "  Ada@example.com  "]
        .into_iter()
        .enumerate()
    {
        let r = h
            .client_from(&format!("203.0.113.{}", n + 10))
            .request_link(variant)
            .await;
        assert_eq!(r.status, StatusCode::ACCEPTED);
        assert_eq!(h.mailer.count(), n + 1, "no mail for {variant:?}");
        assert_eq!(h.mailer.last().to, "ada@example.com");
    }
}

#[tokio::test]
async fn an_unlisted_request_stores_no_link_row_for_that_address() {
    let h = Harness::with_config(invited("ada@example.com")).await;
    h.client().request_link("mallory@example.com").await;
    let rows = |email: &str| {
        magic_link_token::Entity::find()
            .filter(magic_link_token::Column::Email.eq(email))
            .count(&h.db.conn)
    };
    assert_eq!(rows("mallory@example.com").await.unwrap(), 0);
    // Control: a listed address does store one.
    h.client().request_link("ada@example.com").await;
    assert_eq!(rows("ada@example.com").await.unwrap(), 1);
}

/// A link row for `email` whose token is `token`, as one issued earlier.
async fn issue_link(h: &Harness, email: &str, token: &str) {
    use sea_orm::{ActiveModelTrait as _, Set};
    magic_link_token::ActiveModel {
        id: Set(uuid::Uuid::new_v4()),
        token_hash: Set(sha256(token.as_bytes())),
        email: Set(email.into()),
        created_at: Set(Utc::now()),
        expires_at: Set(Utc::now() + Duration::minutes(10)),
        used_at: Set(None),
    }
    .insert(&h.db.conn)
    .await
    .unwrap();
}

#[tokio::test]
async fn a_link_for_an_address_not_on_the_list_creates_no_user_and_no_session() {
    // Issued before the list was turned on, or for an address removed since.
    let h = Harness::with_config(invited("ada@example.com")).await;
    issue_link(&h, "mallory@example.com", "old-token").await;
    let mut c = h.client();
    let r = c.verify("old-token").await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json(), json!({"error": "link"}));
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    assert_eq!(session::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    assert!(c.cookie("lls_session").is_none());
}

#[tokio::test]
async fn a_link_for_a_listed_address_still_signs_in_when_the_list_is_on() {
    let h = Harness::with_config(invited("ada@example.com")).await;
    issue_link(&h, "ada@example.com", "good-token").await;
    let mut c = h.client();
    assert_eq!(c.verify("good-token").await.status, StatusCode::OK);
    assert_eq!(c.get("/api/me").await.json()["email"], "ada@example.com");
}

#[tokio::test]
async fn an_unlisted_address_hits_the_same_rate_limit_as_a_listed_one() {
    let h = Harness::with_config(invited("ada@example.com")).await;
    let mut c = h.client();
    for _ in 0..5 {
        assert_eq!(
            c.request_link("mallory@example.com").await.status,
            StatusCode::ACCEPTED
        );
    }
    assert_eq!(
        c.request_link("mallory@example.com").await.status,
        StatusCode::TOO_MANY_REQUESTS
    );
    let r = c.request_link("mallory@example.com").await;
    assert_eq!(r.json(), json!({"error": "rate_limited"}));
}

#[tokio::test]
async fn without_an_invite_list_every_valid_address_gets_a_link() {
    let h = Harness::new().await;
    h.client().request_link("anyone@example.com").await;
    assert_eq!(h.mailer.count(), 1);
}

#[tokio::test]
async fn a_request_does_not_create_the_user_the_first_verified_use_does() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("new@example.com").await;
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    let r = c.verify(&h.mailer.last_token()).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 1);
    // The answer is the /api/me body.
    assert_eq!(r.json(), c.get("/api/me").await.json());
    assert_eq!(r.json()["email"], "new@example.com");
    // A second link for the same address signs in the same user.
    h.signed_in("new@example.com").await;
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn me_after_a_magic_link_shows_the_learner() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let r = c.get("/api/me").await;
    assert_eq!(r.status, StatusCode::OK);
    let user = app_user::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        r.json(),
        json!({
            "id": user.id.to_string(),
            "email": "ada@example.com",
            "displayName": null,
            "roles": ["learner"],
            "identities": [{"kind": "email"}]
        })
    );
}

#[tokio::test]
async fn me_without_a_session_is_401() {
    let h = Harness::new().await;
    assert_eq!(
        h.client().get("/api/me").await.status,
        StatusCode::UNAUTHORIZED
    );
    let mut forged = h.client();
    forged.cookies.insert(
        "lls_session".into(),
        "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA".into(),
    );
    assert_eq!(forged.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn magic_link_tokens_are_long_random_and_stored_only_as_a_hash() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let first = token_of(&h.mailer.last_link());
    c.request_link("ada@example.com").await;
    let second = token_of(&h.mailer.last_link());
    assert_ne!(first, second);
    let raw = b64url_decode(&first);
    assert!(raw.len() >= 32, "token has {} bytes", raw.len());

    let rows = magic_link_token::Entity::find()
        .all(&h.db.conn)
        .await
        .unwrap();
    assert_eq!(rows.len(), 2);
    let hashes: Vec<Vec<u8>> = rows.iter().map(|r| r.token_hash.clone()).collect();
    assert!(hashes.contains(&sha256(first.as_bytes())));
    assert!(hashes.contains(&sha256(second.as_bytes())));
    // Nothing in the table holds the token itself.
    let dump = format!("{rows:?}");
    assert!(!dump.contains(&first));
    for r in &rows {
        assert_ne!(r.token_hash, first.as_bytes());
        assert_ne!(r.token_hash, raw);
    }
}

#[tokio::test]
async fn a_magic_link_expires_after_fifteen_minutes() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let row = magic_link_token::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(row.expires_at - row.created_at, Duration::minutes(15));

    // Fourteen minutes old: still good.
    let token = h.mailer.last_token();
    age_links(&h, Duration::minutes(14)).await;
    let r = h.client().verify(&token).await;
    assert_eq!(r.status, StatusCode::OK);

    // Sixteen minutes old: refused.
    c.request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    age_links(&h, Duration::minutes(16)).await;
    let mut late = h.client();
    assert_link_refused(&late.verify(&token).await);
    assert!(late.cookie("lls_session").is_none());
}

/// Move every unused link's creation and expiry back by `by`.
async fn age_links(h: &Harness, by: Duration) {
    let rows = magic_link_token::Entity::find()
        .filter(magic_link_token::Column::UsedAt.is_null())
        .all(&h.db.conn)
        .await
        .unwrap();
    for r in rows {
        let mut a: magic_link_token::ActiveModel = r.clone().into();
        a.created_at = sea_orm::Set(r.created_at - by);
        a.expires_at = sea_orm::Set(r.expires_at - by);
        magic_link_token::Entity::update(a)
            .exec(&h.db.conn)
            .await
            .unwrap();
    }
}

#[tokio::test]
async fn a_magic_link_works_once() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    assert_eq!(c.verify(&token).await.status, StatusCode::OK);
    let mut again = h.client();
    assert_link_refused(&again.verify(&token).await);
    assert!(again.cookie("lls_session").is_none());
    // The same browser cannot reuse it either.
    assert_link_refused(&c.verify(&token).await);
}

#[tokio::test]
async fn an_unknown_or_missing_token_is_refused() {
    let h = Harness::new().await;
    let mut c = h.client();
    for body in [
        json!({"token": "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}),
        json!({"token": ""}),
        json!({}),
    ] {
        let r = c
            .post_json("/api/auth/magic-link/verify", body.clone())
            .await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{body}");
        assert_eq!(r.json(), json!({"error": "link"}), "{body}");
    }
    assert!(c.cookie("lls_session").is_none());
}

#[tokio::test]
async fn emails_are_trimmed_and_lower_cased_before_use() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("  Ada.Lovelace@Example.COM ").await;
    assert_eq!(h.mailer.last().to, "ada.lovelace@example.com");
    c.verify(&h.mailer.last_token()).await;
    let user = app_user::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(user.email, "ada.lovelace@example.com");
    // Another spelling of the same address reaches the same account.
    let mut d = h.client();
    d.sign_in_by_link(&h, "ADA.LOVELACE@example.com\t").await;
    let me = d.get("/api/me").await.json();
    assert_eq!(me["id"], user.id.to_string());
    assert_eq!(app_user::Entity::find().count(&h.db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn a_malformed_email_is_400_and_sends_nothing() {
    let h = Harness::new().await;
    let mut c = h.client();
    for bad in ["", "   ", "not-an-email", "a@", "@b", "a b@c.d"] {
        let r = c.request_link(bad).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad:?}");
    }
    assert_eq!(h.mailer.count(), 0);
}

#[tokio::test]
async fn the_session_cookie_is_random_http_only_lax_and_secure() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let r = c.verify(&h.mailer.last_token()).await;
    let set = r.set_cookie("lls_session").expect("no session cookie");
    assert!(set.contains("HttpOnly"), "{set}");
    assert!(set.contains("SameSite=Lax"), "{set}");
    assert!(set.contains("Secure"), "{set}");
    assert!(set.contains("Path=/"), "{set}");
    let value = c.cookie("lls_session").unwrap();
    assert!(b64url_decode(&value).len() >= 32);
    // Stored server side, as a hash only.
    let rows = session::Entity::find().all(&h.db.conn).await.unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].token_hash, sha256(value.as_bytes()));
}

#[tokio::test]
async fn secure_can_be_switched_off_for_local_http() {
    let mut config = test_config();
    config.cookie_secure = false;
    let h = Harness::with_config(config).await;
    let mut c = h.client();
    let csrf = c
        .get("/api/auth/providers")
        .await
        .set_cookie("lls_csrf")
        .unwrap();
    assert!(!csrf.contains("Secure"), "{csrf}");
    c.request_link("ada@example.com").await;
    let r = c.verify(&h.mailer.last_token()).await;
    let set = r.set_cookie("lls_session").unwrap();
    assert!(!set.contains("Secure"), "{set}");
    assert!(set.contains("HttpOnly"), "{set}");
}

#[tokio::test]
async fn a_session_expires() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let row = session::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert!(row.expires_at > Utc::now() + Duration::days(29));
    assert!(row.expires_at <= Utc::now() + Duration::days(30));
    assert_eq!(c.get("/api/me").await.status, StatusCode::OK);
    h.db.conn
        .execute_unprepared("UPDATE session SET expires_at = now() - interval '1 second'")
        .await
        .unwrap();
    assert_eq!(c.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn signing_in_again_rotates_the_session() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let first = c.cookie("lls_session").unwrap();
    c.sign_in_by_link(&h, "ada@example.com").await;
    let second = c.cookie("lls_session").unwrap();
    assert_ne!(first, second);
    // The old session is gone from the server, not just from the browser.
    let rows = session::Entity::find().all(&h.db.conn).await.unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(rows[0].token_hash, sha256(second.as_bytes()));
    let mut stale = h.client();
    stale.cookies.insert("lls_session".into(), first);
    assert_eq!(stale.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn logout_destroys_the_session_on_the_server() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    let token = c.cookie("lls_session").unwrap();
    let r = c.post_json("/api/auth/logout", json!({})).await;
    assert_eq!(r.status, StatusCode::NO_CONTENT);
    assert!(c.cookie("lls_session").is_none(), "cookie not cleared");
    assert_eq!(session::Entity::find().count(&h.db.conn).await.unwrap(), 0);
    // Replaying the old cookie does not work either.
    let mut replay = h.client();
    replay.cookies.insert("lls_session".into(), token);
    assert_eq!(replay.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn logout_without_a_session_is_still_204() {
    let h = Harness::new().await;
    let r = h.client().post_json("/api/auth/logout", json!({})).await;
    assert_eq!(r.status, StatusCode::NO_CONTENT);
}

#[tokio::test]
async fn a_deleted_user_cannot_sign_in() {
    let h = Harness::new().await;
    let mut c = h.signed_in("ada@example.com").await;
    h.db.conn
        .execute_unprepared("UPDATE app_user SET deleted_at = now()")
        .await
        .unwrap();
    assert_eq!(c.get("/api/me").await.status, StatusCode::UNAUTHORIZED);
    let mut d = h.client();
    d.request_link("ada@example.com").await;
    assert_link_refused(&d.verify(&h.mailer.last_token()).await);
    assert!(d.cookie("lls_session").is_none());
}

#[tokio::test]
async fn sessions_are_per_user() {
    let h = Harness::new().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    assert_eq!(a.get("/api/me").await.json()["email"], "a@example.com");
    assert_eq!(b.get("/api/me").await.json()["email"], "b@example.com");
    let users = app_user::Entity::find()
        .filter(app_user::Column::Email.eq("a@example.com"))
        .count(&h.db.conn)
        .await
        .unwrap();
    assert_eq!(users, 1);
}

#[tokio::test]
async fn purge_deletes_expired_sign_in_rows_and_keeps_live_ones() {
    let h = Harness::new().await;
    let mut live = h.signed_in("live@example.com").await;
    let mut old = h.signed_in("old@example.com").await;
    let old_hash = sha256(old.cookie("lls_session").unwrap().as_bytes());
    h.client().request_link("pending@example.com").await;
    h.client().request_link("stale@example.com").await;
    old.post_json("/api/auth/passkey/login/start", json!({}))
        .await;
    let past = "now() - interval '1 second'";
    h.db.conn
        .execute_unprepared(&format!(
            "UPDATE session SET expires_at = {past} WHERE token_hash = '\\x{}'; \
             UPDATE magic_link_token SET expires_at = {past} WHERE email = 'stale@example.com'; \
             UPDATE auth_challenge SET expires_at = {past};",
            old_hash
                .iter()
                .map(|b| format!("{b:02x}"))
                .collect::<String>()
        ))
        .await
        .unwrap();
    // The expired session, the stale link and the expired challenge; the
    // two spent links have not expired yet, so they stay.
    let gone = lelastslice_server::auth::purge_expired(&h.db.conn)
        .await
        .unwrap();
    assert_eq!(gone, 3);
    assert_eq!(session::Entity::find().count(&h.db.conn).await.unwrap(), 1);
    let links: Vec<String> = magic_link_token::Entity::find()
        .all(&h.db.conn)
        .await
        .unwrap()
        .into_iter()
        .map(|l| l.email)
        .collect();
    assert!(links.contains(&"pending@example.com".to_owned()));
    assert!(!links.contains(&"stale@example.com".to_owned()));
    assert_eq!(live.get("/api/me").await.status, StatusCode::OK);
}

/// The old GET verify is gone: a GET or HEAD carrying a valid token (a
/// mail scanner, a stale bookmark) is 405, signs nobody in, and leaves the
/// token unspent.
#[tokio::test]
async fn get_and_head_on_verify_neither_sign_in_nor_spend_the_token() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    let uri = format!("/api/auth/magic-link/verify?token={token}");
    let mut probe = h.client();
    for method in [axum::http::Method::GET, axum::http::Method::HEAD] {
        let r = probe
            .send(
                axum::http::Request::builder()
                    .method(method.clone())
                    .uri(uri.as_str())
                    .body(axum::body::Body::empty())
                    .unwrap(),
            )
            .await;
        assert_eq!(r.status, StatusCode::METHOD_NOT_ALLOWED, "{method}");
        assert!(r.set_cookie("lls_session").is_none(), "{method}");
    }
    let unspent = magic_link_token::Entity::find()
        .filter(magic_link_token::Column::UsedAt.is_null())
        .count(&h.db.conn)
        .await
        .unwrap();
    assert_eq!(unspent, 1);
    assert_eq!(c.verify(&token).await.status, StatusCode::OK);
}

/// Verify is a POST like any other: without the CSRF header or with a
/// foreign Origin it is 403, and the token is not spent.
#[tokio::test]
async fn verify_without_csrf_or_origin_is_403_and_keeps_the_token() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    let csrf = c.ensure_csrf().await;
    let body = json!({ "token": token });
    for (what, origin, header) in [
        ("no csrf header", Some(ORIGIN), None),
        (
            "foreign origin",
            Some("https://evil.example"),
            Some(csrf.as_str()),
        ),
        ("no origin", None, Some(csrf.as_str())),
    ] {
        let r = c
            .post_raw("/api/auth/magic-link/verify", origin, header, body.clone())
            .await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{what}");
        assert!(c.cookie("lls_session").is_none(), "{what}");
    }
    let row = magic_link_token::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(row.used_at, None, "a refused request spent the token");
    assert_eq!(c.verify(&token).await.status, StatusCode::OK);
}

/// Two confirm requests with one token at the same moment: one signs in,
/// one is refused.
#[tokio::test]
async fn a_token_posted_twice_at_once_signs_in_once() {
    let h = Harness::new().await;
    h.client().request_link("ada@example.com").await;
    let token = h.mailer.last_token();
    let (mut a, mut b) = (h.client(), h.client());
    a.ensure_csrf().await;
    b.ensure_csrf().await;
    let (ra, rb) = tokio::join!(a.verify(&token), b.verify(&token));
    let mut statuses = vec![ra.status.as_u16(), rb.status.as_u16()];
    statuses.sort();
    assert_eq!(statuses, [200, 400]);
    assert_eq!(session::Entity::find().count(&h.db.conn).await.unwrap(), 1);
}

/// Only ASCII letters are lower cased, so a look alike such as the Kelvin
/// sign (U+212A) never folds onto someone else's address.
#[tokio::test]
async fn a_look_alike_address_never_reaches_another_account() {
    let h = Harness::new().await;
    let mut c = h.client();
    c.request_link("\u{212A}evin@example.com").await;
    assert_ne!(h.mailer.last().to, "kevin@example.com");
    assert_eq!(
        lelastslice_server::auth::normalise_email(" \u{212A}EVIN@Example.com"),
        Some("\u{212A}evin@example.com".to_owned())
    );
}
