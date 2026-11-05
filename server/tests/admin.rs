//! The first admin: `lelastslice-server admin create --email <email>`.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::process::Command;

use axum::http::StatusCode;
use common::{Harness, TestDb};
use lelastslice_server::auth::{AdminError, create_first_admin};
use lelastslice_server::entities::{app_user, user_role};
use sea_orm::{ConnectionTrait as _, EntityTrait as _, PaginatorTrait as _};

#[tokio::test]
async fn the_first_admin_is_the_one_grant_with_no_granter() {
    let db = TestDb::migrated().await;
    let id = create_first_admin(&db.conn, "  Founder@Example.com ")
        .await
        .unwrap();
    let user = app_user::Entity::find_by_id(id)
        .one(&db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(user.email, "founder@example.com");
    let grants = user_role::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(grants.len(), 1);
    let g = &grants[0];
    assert_eq!((g.user_id, g.role.as_str()), (id, "admin"));
    assert_eq!(g.granted_by, None);
    assert_eq!(g.course_slug, None);
    assert_eq!((g.revoked_by, g.revoked_at), (None, None));
}

#[tokio::test]
async fn a_second_admin_create_is_refused() {
    let db = TestDb::migrated().await;
    create_first_admin(&db.conn, "founder@example.com")
        .await
        .unwrap();
    for email in ["founder@example.com", "someone@example.com"] {
        let err = create_first_admin(&db.conn, email).await.unwrap_err();
        assert!(matches!(err, AdminError::AdminExists), "{email}: {err}");
    }
    assert_eq!(user_role::Entity::find().count(&db.conn).await.unwrap(), 1);
    // The refused address got no account either.
    assert_eq!(app_user::Entity::find().count(&db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn any_admin_granted_in_the_app_also_blocks_it() {
    let db = TestDb::migrated().await;
    // An admin made by another admin, with the bootstrap grant revoked:
    // the one time command is still spent.
    db.conn
        .execute_unprepared(
            "INSERT INTO app_user (id, email) VALUES \
               ('00000000-0000-0000-0000-00000000000a', 'a@example.com'), \
               ('00000000-0000-0000-0000-00000000000b', 'b@example.com'); \
             INSERT INTO user_role (id, user_id, role, granted_by, revoked_by, revoked_at) VALUES \
               (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', 'admin', \
                '00000000-0000-0000-0000-00000000000a', NULL, NULL)",
        )
        .await
        .unwrap();
    let err = create_first_admin(&db.conn, "c@example.com")
        .await
        .unwrap_err();
    assert!(matches!(err, AdminError::AdminExists), "{err}");
}

#[tokio::test]
async fn a_revoked_bootstrap_grant_cannot_be_made_again() {
    let db = TestDb::migrated().await;
    let id = create_first_admin(&db.conn, "founder@example.com")
        .await
        .unwrap();
    db.conn
        .execute_unprepared(&format!(
            "UPDATE user_role SET revoked_by = '{id}', revoked_at = now()"
        ))
        .await
        .unwrap();
    let err = create_first_admin(&db.conn, "other@example.com")
        .await
        .unwrap_err();
    assert!(matches!(err, AdminError::AdminExists), "{err}");
}

#[tokio::test]
async fn a_malformed_email_is_refused() {
    let db = TestDb::migrated().await;
    let err = create_first_admin(&db.conn, "not an email")
        .await
        .unwrap_err();
    assert!(matches!(err, AdminError::BadEmail(_)), "{err}");
    assert_eq!(user_role::Entity::find().count(&db.conn).await.unwrap(), 0);
}

#[tokio::test]
async fn an_existing_learner_becomes_the_admin_and_me_shows_it() {
    let h = Harness::new().await;
    let mut c = h.signed_in("founder@example.com").await;
    let before = c.get("/api/me").await.json();
    assert_eq!(before["roles"], serde_json::json!(["learner"]));
    let id = create_first_admin(&h.db.conn, "founder@example.com")
        .await
        .unwrap();
    assert_eq!(before["id"], id.to_string());
    let after = c.get("/api/me").await;
    assert_eq!(after.status, StatusCode::OK);
    assert_eq!(
        after.json()["roles"],
        serde_json::json!(["learner", "admin"])
    );
}

fn run_cli(db: &TestDb, args: &[&str]) -> std::process::Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(args)
        .env_clear()
        .env("DATABASE_URL", db.url())
        .output()
        .unwrap()
}

#[tokio::test]
async fn the_server_command_creates_the_admin_once() {
    let db = TestDb::migrated().await;
    let first = run_cli(&db, &["admin", "create", "--email", "founder@example.com"]);
    assert!(
        first.status.success(),
        "{}",
        String::from_utf8_lossy(&first.stderr)
    );
    assert!(String::from_utf8_lossy(&first.stdout).contains("admin created"));
    let second = run_cli(&db, &["admin", "create", "--email", "other@example.com"]);
    assert_eq!(second.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&second.stderr).contains("admin already exists"));
    assert_eq!(user_role::Entity::find().count(&db.conn).await.unwrap(), 1);
    let usage = run_cli(&db, &["admin", "create"]);
    assert_eq!(usage.status.code(), Some(2));
}
