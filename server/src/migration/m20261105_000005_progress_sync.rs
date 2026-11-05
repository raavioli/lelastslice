//! Synced progress: the learner's episode progress, the devices that sync it,
//! the per user ordered log of accepted changes, and how far each device has
//! read (docs/erd.md, Learning records and Sync; docs/specs/synced-progress.md).
//!
//! All user rows. Course and episode slugs are natural keys with no foreign
//! key to a content table, so a content load never touches them.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE episode_progress (
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    course_slug text NOT NULL,
    episode_slug text NOT NULL,
    lecture_done_at timestamptz,
    handout_seen_at timestamptz,
    deck_done_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, course_slug, episode_slug)
);

CREATE TABLE device (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    platform text NOT NULL
        CHECK (platform IN ('web', 'macos', 'windows', 'linux', 'ios', 'android')),
    label text NOT NULL DEFAULT '',
    token_hash bytea,
    created_at timestamptz NOT NULL DEFAULT now(),
    last_seen_at timestamptz NOT NULL DEFAULT now(),
    revoked_at timestamptz
);
CREATE INDEX device_user_id ON device (user_id);

CREATE TABLE change_log (
    seq bigserial PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    device_id uuid REFERENCES device (id) ON DELETE SET NULL,
    entity text NOT NULL,
    row_key jsonb NOT NULL,
    op text NOT NULL CHECK (op IN ('upsert', 'delete')),
    row_after jsonb,
    at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX change_log_user_seq ON change_log (user_id, seq);

CREATE TABLE sync_cursor (
    device_id uuid NOT NULL REFERENCES device (id) ON DELETE CASCADE,
    stream text NOT NULL,
    last_seq bigint NOT NULL DEFAULT 0,
    PRIMARY KEY (device_id, stream)
);
"#;

const DOWN: &str = r#"
DROP TABLE sync_cursor;
DROP TABLE change_log;
DROP TABLE device;
DROP TABLE episode_progress;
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
