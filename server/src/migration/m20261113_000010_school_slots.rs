//! A school's slot on the campus lattice replaces its tile place
//! (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Data and server"). `up` adds `slot_i` and
//! `slot_j` and drops the four `place_` columns. It writes no value for
//! the schools already there (no backfill): the next import replaces
//! every school from `campus.json`. `down` adds the four `place_`
//! columns back, empty, and drops the two slot columns.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
ALTER TABLE schools
    ADD COLUMN slot_i integer,
    ADD COLUMN slot_j integer,
    DROP COLUMN place_column,
    DROP COLUMN place_row,
    DROP COLUMN place_columns,
    DROP COLUMN place_rows;
"#;

const DOWN: &str = r#"
ALTER TABLE schools
    ADD COLUMN place_column integer,
    ADD COLUMN place_row integer,
    ADD COLUMN place_columns integer,
    ADD COLUMN place_rows integer,
    DROP COLUMN slot_i,
    DROP COLUMN slot_j;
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
