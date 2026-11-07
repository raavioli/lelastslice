//! The knowledge graph, third step: embeddings (founder decision,
//! 2026-11-06). `concept.embedding` (a `real[]` since the first knowledge
//! graph migration) now holds each concept's vector, and
//! `concept_vector_space` records the one space they live in: the provider,
//! model, task prefixes and dimensions that made them. A question is only
//! ever compared with vectors of the same space. Like the other tables, it
//! is an index, rebuilt by `concepts index`.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE concept_vector_space (
    -- One row at most: the index holds one space or none.
    one_row boolean PRIMARY KEY DEFAULT true CHECK (one_row),
    provider text NOT NULL,
    model text NOT NULL,
    document_prefix text NOT NULL,
    query_prefix text NOT NULL,
    dimensions integer NOT NULL CHECK (dimensions > 0),
    embedded integer NOT NULL
);
"#;

const DOWN: &str = r#"
DROP TABLE concept_vector_space;
UPDATE concept SET embedding = NULL;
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
