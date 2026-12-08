//! The course card fields of `course.json` (docs/specs/course-card.md): `code`,
//! `summary` and the picture's `kitchen_picture` file name and
//! `kitchen_picture_alt` text, each optional, so each column is nullable and
//! empty until the next import. `kitchen_picture` holds the file name from
//! `course.json`, not an address. `down` drops the four.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
ALTER TABLE courses
    ADD COLUMN code text,
    ADD COLUMN summary text,
    ADD COLUMN kitchen_picture text,
    ADD COLUMN kitchen_picture_alt text;
"#;

const DOWN: &str = r#"
ALTER TABLE courses
    DROP COLUMN code,
    DROP COLUMN summary,
    DROP COLUMN kitchen_picture,
    DROP COLUMN kitchen_picture_alt;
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
