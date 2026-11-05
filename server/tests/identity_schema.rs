//! The identity migration: accounts, sign in methods, sessions, one time
//! links, challenges, and roles with their own audit trail. Checked against
//! `information_schema` and by inserting rows the constraints must refuse.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use common::TestDb;
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};

async fn rows(db: &DatabaseConnection, sql: &str, cols: &[&str]) -> Vec<Vec<String>> {
    db.query_all_raw(Statement::from_string(
        db.get_database_backend(),
        sql.to_owned(),
    ))
    .await
    .unwrap()
    .iter()
    .map(|r| cols.iter().map(|c| r.try_get("", c).unwrap()).collect())
    .collect()
}

fn strs(rows: &[&[&str]]) -> Vec<Vec<String>> {
    rows.iter()
        .map(|r| r.iter().map(ToString::to_string).collect())
        .collect()
}

const IDENTITY_TABLES: &str = "('app_user','auth_identity','passkey_credential','session',\
'magic_link_token','role','user_role','auth_challenge')";

const TZ: &str = "timestamp with time zone";

#[tokio::test]
async fn identity_migration_creates_the_columns() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT table_name::text AS t, column_name::text AS c, data_type::text AS d, \
             is_nullable::text AS n FROM information_schema.columns \
             WHERE table_schema = 'public' AND table_name IN {IDENTITY_TABLES} ORDER BY 1, 2"
        ),
        &["t", "c", "d", "n"],
    )
    .await;
    let want = strs(&[
        &["app_user", "created_at", TZ, "NO"],
        &["app_user", "deleted_at", TZ, "YES"],
        &["app_user", "display_name", "text", "YES"],
        &["app_user", "email", "text", "NO"],
        &["app_user", "id", "uuid", "NO"],
        &["auth_challenge", "expires_at", TZ, "NO"],
        &["auth_challenge", "id", "uuid", "NO"],
        &["auth_challenge", "kind", "text", "NO"],
        &["auth_challenge", "session_id", "uuid", "YES"],
        &["auth_challenge", "state", "jsonb", "NO"],
        &["auth_challenge", "token_hash", "bytea", "NO"],
        &["auth_identity", "created_at", TZ, "NO"],
        &["auth_identity", "id", "uuid", "NO"],
        &["auth_identity", "last_used_at", TZ, "YES"],
        &["auth_identity", "provider", "text", "NO"],
        &["auth_identity", "subject", "text", "NO"],
        &["auth_identity", "user_id", "uuid", "NO"],
        &["magic_link_token", "created_at", TZ, "NO"],
        &["magic_link_token", "email", "text", "NO"],
        &["magic_link_token", "expires_at", TZ, "NO"],
        &["magic_link_token", "id", "uuid", "NO"],
        &["magic_link_token", "token_hash", "bytea", "NO"],
        &["magic_link_token", "used_at", TZ, "YES"],
        &["passkey_credential", "identity_id", "uuid", "NO"],
        &["passkey_credential", "label", "text", "NO"],
        &["passkey_credential", "passkey", "jsonb", "NO"],
        &["role", "name", "text", "NO"],
        &["session", "created_at", TZ, "NO"],
        &["session", "expires_at", TZ, "NO"],
        &["session", "id", "uuid", "NO"],
        &["session", "token_hash", "bytea", "NO"],
        &["session", "user_id", "uuid", "NO"],
        &["user_role", "course_slug", "text", "YES"],
        &["user_role", "granted_at", TZ, "NO"],
        &["user_role", "granted_by", "uuid", "YES"],
        &["user_role", "id", "uuid", "NO"],
        &["user_role", "revoked_at", TZ, "YES"],
        &["user_role", "revoked_by", "uuid", "YES"],
        &["user_role", "role", "text", "NO"],
        &["user_role", "user_id", "uuid", "NO"],
    ]);
    assert_eq!(got, want);
}

/// Every foreign key out of the identity tables. None points at a content
/// table, so a content load can never delete, block or drop a user row;
/// `user_role` is an audit log, so deleting a user never deletes it.
#[tokio::test]
async fn identity_foreign_keys_never_reach_content_tables() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT kcu.table_name::text AS t, kcu.column_name::text AS c, \
             r.table_name::text AS ref_table, r.column_name::text AS ref_col, \
             rc.delete_rule::text AS on_delete \
             FROM information_schema.referential_constraints rc \
             JOIN information_schema.key_column_usage kcu \
               ON kcu.constraint_name = rc.constraint_name \
              AND kcu.constraint_schema = rc.constraint_schema \
             JOIN information_schema.key_column_usage r \
               ON r.constraint_name = rc.unique_constraint_name \
              AND r.constraint_schema = rc.unique_constraint_schema \
              AND r.ordinal_position = kcu.position_in_unique_constraint \
             WHERE kcu.table_schema = 'public' AND kcu.table_name IN {IDENTITY_TABLES} \
             ORDER BY 1, 2"
        ),
        &["t", "c", "ref_table", "ref_col", "on_delete"],
    )
    .await;
    assert_eq!(
        got,
        strs(&[
            &["auth_challenge", "session_id", "session", "id", "CASCADE"],
            &["auth_identity", "user_id", "app_user", "id", "CASCADE"],
            &[
                "passkey_credential",
                "identity_id",
                "auth_identity",
                "id",
                "CASCADE"
            ],
            &["session", "user_id", "app_user", "id", "CASCADE"],
            &["user_role", "granted_by", "app_user", "id", "NO ACTION"],
            &["user_role", "revoked_by", "app_user", "id", "NO ACTION"],
            &["user_role", "role", "role", "name", "NO ACTION"],
            &["user_role", "user_id", "app_user", "id", "NO ACTION"],
        ])
    );
}

#[tokio::test]
async fn the_four_roles_are_seeded() {
    let db = TestDb::migrated().await;
    let got = rows(&db.conn, "SELECT name FROM role ORDER BY name", &["name"]).await;
    assert_eq!(
        got,
        strs(&[&["admin"], &["instructor"], &["learner"], &["ta"]])
    );
}

async fn exec(db: &DatabaseConnection, sql: &str) -> Result<(), sea_orm::DbErr> {
    db.execute_unprepared(sql).await.map(|_| ())
}

const U1: &str = "00000000-0000-0000-0000-000000000001";
const U2: &str = "00000000-0000-0000-0000-000000000002";

async fn two_users(db: &DatabaseConnection) {
    exec(
        db,
        &format!(
            "INSERT INTO app_user (id, email) VALUES ('{U1}', 'a@example.com'), \
             ('{U2}', 'b@example.com')"
        ),
    )
    .await
    .unwrap();
}

#[tokio::test]
async fn an_email_belongs_to_one_user() {
    let db = TestDb::migrated().await;
    two_users(&db.conn).await;
    let dup = exec(
        &db.conn,
        "INSERT INTO app_user (id, email) VALUES (gen_random_uuid(), 'a@example.com')",
    )
    .await;
    assert!(dup.is_err(), "a second user with the same email was stored");
}

#[tokio::test]
async fn a_provider_subject_pair_signs_in_one_user_only() {
    let db = TestDb::migrated().await;
    two_users(&db.conn).await;
    let insert = |user: &str, provider: &str, subject: &str| {
        format!(
            "INSERT INTO auth_identity (id, user_id, provider, subject) \
             VALUES (gen_random_uuid(), '{user}', '{provider}', '{subject}')"
        )
    };
    exec(&db.conn, &insert(U1, "google", "sub-1"))
        .await
        .unwrap();
    // The same subject at another provider is a different identity.
    exec(&db.conn, &insert(U2, "apple", "sub-1")).await.unwrap();
    assert!(
        exec(&db.conn, &insert(U2, "google", "sub-1"))
            .await
            .is_err(),
        "one google subject was linked to two users"
    );
    assert!(
        exec(&db.conn, &insert(U2, "github", "sub-2"))
            .await
            .is_err(),
        "an unknown provider was accepted"
    );
}

#[tokio::test]
async fn token_hashes_are_unique() {
    let db = TestDb::migrated().await;
    two_users(&db.conn).await;
    let session = format!(
        "INSERT INTO session (id, user_id, token_hash, expires_at) \
         VALUES (gen_random_uuid(), '{U1}', '\\x01', now())"
    );
    exec(&db.conn, &session).await.unwrap();
    assert!(exec(&db.conn, &session).await.is_err());
    let link = "INSERT INTO magic_link_token (id, token_hash, email, expires_at) \
                VALUES (gen_random_uuid(), '\\x01', 'a@example.com', now())";
    exec(&db.conn, link).await.unwrap();
    assert!(exec(&db.conn, link).await.is_err());
}

#[tokio::test]
async fn only_one_role_grant_ever_has_no_granter() {
    let db = TestDb::migrated().await;
    two_users(&db.conn).await;
    let bootstrap = |user: &str| {
        format!(
            "INSERT INTO user_role (id, user_id, role) VALUES (gen_random_uuid(), '{user}', 'admin')"
        )
    };
    exec(&db.conn, &bootstrap(U1)).await.unwrap();
    assert!(
        exec(&db.conn, &bootstrap(U2)).await.is_err(),
        "a second grant with no granted_by was stored"
    );
    // An admin granting a role is fine, as often as needed.
    let granted = format!(
        "INSERT INTO user_role (id, user_id, role, granted_by) \
         VALUES (gen_random_uuid(), '{U2}', 'instructor', '{U1}')"
    );
    exec(&db.conn, &granted).await.unwrap();
    exec(&db.conn, &granted).await.unwrap();
}

#[tokio::test]
async fn a_revocation_names_both_who_and_when() {
    let db = TestDb::migrated().await;
    two_users(&db.conn).await;
    let half = format!(
        "INSERT INTO user_role (id, user_id, role, granted_by, revoked_by) \
         VALUES (gen_random_uuid(), '{U2}', 'ta', '{U1}', '{U1}')"
    );
    assert!(exec(&db.conn, &half).await.is_err());
    let full = format!(
        "INSERT INTO user_role (id, user_id, role, granted_by, revoked_by, revoked_at) \
         VALUES (gen_random_uuid(), '{U2}', 'ta', '{U1}', '{U1}', now())"
    );
    exec(&db.conn, &full).await.unwrap();
}
