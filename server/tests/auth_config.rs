//! Configuration from the environment, and user data surviving a content
//! reload.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::collections::HashMap;

use axum::http::StatusCode;
use common::{Harness, TestDb};
use lelastslice_server::auth::AuthConfig;
use lelastslice_server::entities::{app_user, auth_identity, session, user_role};
use lelastslice_server::load_courses;
use lelastslice_server::mail::{SmtpConfig, SmtpTls};
use sea_orm::{ConnectionTrait as _, EntityTrait as _, PaginatorTrait as _};

fn env(pairs: &[(&str, &str)]) -> impl Fn(&str) -> Option<String> {
    let map: HashMap<String, String> = pairs
        .iter()
        .map(|(k, v)| (k.to_string(), v.to_string()))
        .collect();
    move |k| map.get(k).cloned()
}

const ORIGIN: (&str, &str) = ("SITE_ORIGIN", "http://localhost:8081");

#[test]
fn site_origin_is_required() {
    assert!(AuthConfig::from_lookup(env(&[])).is_err());
    assert!(AuthConfig::from_lookup(env(&[("SITE_ORIGIN", "not a url")])).is_err());
    let c = AuthConfig::from_lookup(env(&[ORIGIN])).unwrap();
    assert_eq!(c.site_origin.as_str(), "http://localhost:8081/");
}

#[test]
fn cookies_are_secure_unless_switched_off() {
    let c = AuthConfig::from_lookup(env(&[ORIGIN])).unwrap();
    assert!(c.cookie_secure);
    assert!(c.trusted_proxies.is_empty());
    let c = AuthConfig::from_lookup(env(&[ORIGIN, ("COOKIE_SECURE", "false")])).unwrap();
    assert!(!c.cookie_secure);
    assert!(AuthConfig::from_lookup(env(&[ORIGIN, ("COOKIE_SECURE", "nope")])).is_err());
}

#[test]
fn trusted_proxies_are_listed_and_the_old_blanket_switch_is_refused() {
    let c = AuthConfig::from_lookup(env(&[
        ORIGIN,
        ("TRUSTED_PROXIES", "172.30.81.10, 10.0.0.0/8"),
    ]))
    .unwrap();
    assert_eq!(c.trusted_proxies.len(), 2);
    let e =
        AuthConfig::from_lookup(env(&[ORIGIN, ("TRUSTED_PROXIES", "10.0.0.0/33")])).unwrap_err();
    assert!(e.0.starts_with("TRUSTED_PROXIES"), "{e:?}");
    let e = AuthConfig::from_lookup(env(&[ORIGIN, ("TRUST_FORWARDED_FOR", "true")])).unwrap_err();
    assert!(e.0.contains("TRUSTED_PROXIES"), "{e:?}");
    assert!(AuthConfig::from_lookup(env(&[ORIGIN, ("TRUST_FORWARDED_FOR", "false")])).is_ok());
}

#[test]
fn the_invite_list_is_off_unless_configured() {
    let c = AuthConfig::from_lookup(env(&[ORIGIN])).unwrap();
    assert!(c.invite_list.is_none());
    assert!(c.invite_count().is_none());
    // A blank value is unset, like every other variable here.
    let c = AuthConfig::from_lookup(env(&[ORIGIN, ("INVITE_EMAILS", "  ")])).unwrap();
    assert!(c.invite_list.is_none());
}

#[test]
fn the_invite_list_is_comma_separated_trimmed_and_lower_cased() {
    let c = AuthConfig::from_lookup(env(&[
        ORIGIN,
        (
            "INVITE_EMAILS",
            " Ada@Example.com ,grace@example.com,,ada@example.com ",
        ),
    ]))
    .unwrap();
    // The repeated address counts once.
    assert_eq!(c.invite_count(), Some(2));
    let list = c.invite_list.unwrap();
    assert!(list.contains("ada@example.com"));
    assert!(list.contains("grace@example.com"));
    assert!(!list.contains("nobody@example.com"));
}

#[test]
fn a_malformed_invite_list_is_refused_naming_the_entry_but_not_its_text() {
    for (bad, entry, text) in [
        ("ada@example.com, zzleak", Some(2), "zzleak"),
        ("ada@example.com;grace@example.com", Some(1), "grace"),
        ("a@example.com,,b@example.com,yyleak", Some(4), "yyleak"),
        (",", None, ""),
        (" , ,", None, ""),
    ] {
        let e = AuthConfig::from_lookup(env(&[ORIGIN, ("INVITE_EMAILS", bad)])).unwrap_err();
        assert!(e.0.starts_with("INVITE_EMAILS"), "{bad:?}: {e:?}");
        if let Some(n) = entry {
            assert!(e.0.contains(&format!("entry {n} ")), "{bad:?}: {e:?}");
            assert!(!e.0.contains(text), "the value leaked: {e:?}");
        } else {
            assert!(e.0.contains("no email address"), "{bad:?}: {e:?}");
        }
    }
}

#[test]
fn the_invite_list_debug_output_has_a_count_and_no_addresses() {
    let c = AuthConfig::from_lookup(env(&[ORIGIN, ("INVITE_EMAILS", "ada@example.com")])).unwrap();
    let list = c.invite_list.unwrap();
    assert_eq!(format!("{list:?}"), "InviteList { entries: 1 }");
}

#[test]
fn google_is_on_only_with_both_credentials() {
    let c = AuthConfig::from_lookup(env(&[ORIGIN])).unwrap();
    assert!(c.google.is_none() && c.apple.is_none());
    let c = AuthConfig::from_lookup(env(&[
        ORIGIN,
        ("GOOGLE_CLIENT_ID", "id"),
        ("GOOGLE_CLIENT_SECRET", "secret"),
    ]))
    .unwrap();
    let g = c.google.unwrap();
    assert_eq!(g.issuer, "https://accounts.google.com");
    assert_eq!(
        (g.client_id.as_str(), g.client_secret.as_str()),
        ("id", "secret")
    );
    // One without the other is a mistake, not "off".
    let err = AuthConfig::from_lookup(env(&[ORIGIN, ("GOOGLE_CLIENT_ID", "id")]))
        .err()
        .unwrap();
    assert!(err.to_string().contains("GOOGLE_CLIENT_SECRET"), "{err}");
}

#[test]
fn apple_is_on_only_with_all_four_values() {
    let all = [
        ORIGIN,
        ("APPLE_CLIENT_ID", "com.lelastslice.web"),
        ("APPLE_TEAM_ID", "TEAM"),
        ("APPLE_KEY_ID", "KEY"),
        ("APPLE_PRIVATE_KEY", "-----BEGIN PRIVATE KEY-----"),
    ];
    let a = AuthConfig::from_lookup(env(&all)).unwrap().apple.unwrap();
    assert_eq!(a.issuer, "https://appleid.apple.com");
    assert_eq!(a.team_id, "TEAM");
    for missing in 1..all.len() {
        let partial: Vec<_> = all
            .iter()
            .enumerate()
            .filter(|(i, _)| *i != missing)
            .map(|(_, p)| *p)
            .collect();
        let err = AuthConfig::from_lookup(env(&partial)).err();
        assert!(err.is_some(), "accepted without {}", all[missing].0);
    }
}

#[test]
fn smtp_is_off_without_a_host_and_needs_a_sender_with_one() {
    assert!(SmtpConfig::from_lookup(env(&[])).unwrap().is_none());
    assert!(SmtpConfig::from_lookup(env(&[("SMTP_HOST", "mail")])).is_err());
    let c = SmtpConfig::from_lookup(env(&[
        ("SMTP_HOST", "mail"),
        ("SMTP_PORT", "1025"),
        ("SMTP_TLS", "none"),
        ("MAIL_FROM", "Le Last Slice <registrar@lelastslice.local>"),
    ]))
    .unwrap()
    .unwrap();
    assert_eq!(
        (c.host.as_str(), c.port, c.tls),
        ("mail", Some(1025), SmtpTls::None)
    );
    let c = SmtpConfig::from_lookup(env(&[
        ("SMTP_HOST", "smtp.example.com"),
        ("MAIL_FROM", "a@b.co"),
    ]))
    .unwrap()
    .unwrap();
    assert_eq!(c.tls, SmtpTls::StartTls);
    assert!(
        SmtpConfig::from_lookup(env(&[
            ("SMTP_HOST", "smtp.example.com"),
            ("MAIL_FROM", "a@b.co"),
            ("SMTP_USERNAME", "u"),
        ]))
        .is_err()
    );
    assert!(
        SmtpConfig::from_lookup(env(&[
            ("SMTP_HOST", "smtp.example.com"),
            ("MAIL_FROM", "a@b.co"),
            ("SMTP_TLS", "maybe"),
        ]))
        .is_err()
    );
}

fn courses_dir(root: &std::path::Path, slugs: &[&str]) {
    std::fs::write(
        root.join("campus.json"),
        serde_json::json!({"formatVersion": 1, "schools": [{"slug": "s", "title": "S", "slot": {"i": -1, "j": 0}, "courses": slugs}]})
            .to_string(),
    )
    .unwrap();
    for slug in slugs {
        let dir = root.join(slug);
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(
            dir.join("course.json"),
            serde_json::json!({
                "formatVersion": 1, "slug": slug, "title": slug, "school": "s",
                "prerequisites": [],
                "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]}]
            })
            .to_string(),
        )
        .unwrap();
    }
}

#[tokio::test]
async fn reloading_courses_leaves_users_sessions_and_roles_alone() {
    let h = Harness::new().await;
    let first = tempfile::tempdir().unwrap();
    courses_dir(first.path(), &["algebra", "geometry"]);
    load_courses(&h.db.conn, first.path()).await.unwrap();

    let mut c = h.signed_in("ada@example.com").await;
    let admin = lelastslice_server::auth::create_first_admin(&h.db.conn, "founder@example.com")
        .await
        .unwrap();
    // A grant scoped to a course the next load removes.
    h.db.conn
        .execute_unprepared(&format!(
            "INSERT INTO user_role (id, user_id, role, course_slug, granted_by) \
             SELECT gen_random_uuid(), id, 'instructor', 'geometry', '{admin}' \
             FROM app_user WHERE email = 'ada@example.com'"
        ))
        .await
        .unwrap();
    let counts = |db: sea_orm::DatabaseConnection| async move {
        (
            app_user::Entity::find().count(&db).await.unwrap(),
            auth_identity::Entity::find().count(&db).await.unwrap(),
            session::Entity::find().count(&db).await.unwrap(),
            user_role::Entity::find().count(&db).await.unwrap(),
        )
    };
    let before = counts(h.db.conn.clone()).await;
    assert_eq!(before, (2, 2, 1, 2));

    let second = tempfile::tempdir().unwrap();
    courses_dir(second.path(), &["algebra"]);
    load_courses(&h.db.conn, second.path()).await.unwrap();
    load_courses(&h.db.conn, second.path()).await.unwrap();

    assert_eq!(counts(h.db.conn.clone()).await, before);
    let me = c.get("/api/me").await;
    assert_eq!(me.status, StatusCode::OK);
    assert_eq!(me.json()["email"], "ada@example.com");
}

#[tokio::test]
async fn migrating_down_and_up_again_works() {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let db = TestDb::migrated().await;
    Migrator::down(&db.conn, Some(1)).await.unwrap();
    Migrator::up(&db.conn, None).await.unwrap();
}
