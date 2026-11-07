//! The maths lesson name of each episode, shown beside its story title
//! (docs/erd.md, Catalogue). The default only fills rows an older load left
//! behind; it is dropped at once, so every new row must name its lesson.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
ALTER TABLE episodes ADD COLUMN lesson text NOT NULL DEFAULT '';
ALTER TABLE episodes ALTER COLUMN lesson DROP DEFAULT;
"#;

const DOWN: &str = r#"
ALTER TABLE episodes DROP COLUMN lesson;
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
