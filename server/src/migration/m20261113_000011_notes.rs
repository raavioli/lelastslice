//! Synced desk notes (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, slice 1): one row per
//! learner, course and note id. A user row with no foreign key to a content
//! table, so a content load never touches it. Deleting the account deletes
//! the notes (ON DELETE CASCADE, decision-11).

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE note (
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    course_key text NOT NULL,
    id text NOT NULL,
    text text NOT NULL DEFAULT '',
    at text NOT NULL DEFAULT '',
    updated_at timestamptz NOT NULL,
    deleted_at timestamptz,
    PRIMARY KEY (user_id, course_key, id)
);
"#;

const DOWN: &str = r#"
DROP TABLE note;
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
