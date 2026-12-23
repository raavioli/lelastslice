//! A school can be hidden (LLS-163, `hidden` in `campus.json`): not drawn on
//! the campus, its courses still served at their addresses. `up` adds a
//! boolean `hidden`, not null, default false, so every school already there
//! stays drawn until the next import writes the file's value. `down` drops it.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
ALTER TABLE schools
    ADD COLUMN hidden boolean NOT NULL DEFAULT false;
"#;

const DOWN: &str = r#"
ALTER TABLE schools
    DROP COLUMN hidden;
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
