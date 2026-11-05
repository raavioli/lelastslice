//! Identity and access: people, the ways they sign in, server side
//! sessions, one time sign in links, `WebAuthn` and `OpenID` Connect challenges,
//! and roles with their own audit trail (docs/erd.md, Identity and access).
//!
//! All of these are user rows. None has a foreign key to a content table,
//! so a content load can never delete, block or drop them. `user_role` is
//! its own audit log: deleting a user never deletes a grant, and at most one
//! grant ever has no `granted_by`, the first admin made by
//! `lelastslice-server admin create`.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE app_user (
    id uuid PRIMARY KEY,
    email text NOT NULL UNIQUE,
    display_name text,
    created_at timestamptz NOT NULL DEFAULT now(),
    deleted_at timestamptz
);

CREATE TABLE auth_identity (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    provider text NOT NULL CHECK (provider IN ('email', 'google', 'apple', 'passkey')),
    subject text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_used_at timestamptz,
    UNIQUE (provider, subject)
);
CREATE INDEX auth_identity_user_id ON auth_identity (user_id);

CREATE TABLE passkey_credential (
    identity_id uuid PRIMARY KEY REFERENCES auth_identity (id) ON DELETE CASCADE,
    passkey jsonb NOT NULL,
    label text NOT NULL
);

CREATE TABLE session (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    token_hash bytea NOT NULL UNIQUE,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);
CREATE INDEX session_user_id ON session (user_id);

CREATE TABLE magic_link_token (
    id uuid PRIMARY KEY,
    token_hash bytea NOT NULL UNIQUE,
    email text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    used_at timestamptz
);

CREATE TABLE auth_challenge (
    id uuid PRIMARY KEY,
    token_hash bytea NOT NULL UNIQUE,
    kind text NOT NULL,
    session_id uuid REFERENCES session (id) ON DELETE CASCADE,
    state jsonb NOT NULL,
    expires_at timestamptz NOT NULL
);

CREATE TABLE role (
    name text PRIMARY KEY
);
INSERT INTO role (name) VALUES ('learner'), ('ta'), ('instructor'), ('admin');

CREATE TABLE user_role (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id),
    role text NOT NULL REFERENCES role (name),
    course_slug text,
    granted_by uuid REFERENCES app_user (id),
    granted_at timestamptz NOT NULL DEFAULT now(),
    revoked_by uuid REFERENCES app_user (id),
    revoked_at timestamptz,
    CHECK ((revoked_by IS NULL) = (revoked_at IS NULL))
);
CREATE INDEX user_role_user_id ON user_role (user_id);
CREATE UNIQUE INDEX user_role_one_bootstrap ON user_role ((granted_by IS NULL))
    WHERE granted_by IS NULL;
"#;

const DOWN: &str = r#"
DROP TABLE user_role;
DROP TABLE role;
DROP TABLE auth_challenge;
DROP TABLE magic_link_token;
DROP TABLE session;
DROP TABLE passkey_credential;
DROP TABLE auth_identity;
DROP TABLE app_user;
"#;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(UP).await?;
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(DOWN).await?;
        Ok(())
    }
}
