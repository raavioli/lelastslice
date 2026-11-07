//! The knowledge graph, second step: the fields of the OKF Graph Wiki gist
//! (docs/specs/knowledge-graph-gist-gaps.md). Every table here is still an
//! index of the bundle in `concepts/`, refilled by the indexer.
//!
//! `concept` gains `description` and `tags`, both now searched (title and
//! tags weight A, description B, body C), `stale_after` (from that date the
//! concept counts as stale) and `superseded_at`. `concept_link` gains the
//! fact's `date` and the citation number it comes from, `source`.
//! `concept_predicate` holds the bundle's vocabulary of predicates, with each
//! one's inverse and its weight per question intent, so the walk can read
//! them with no file at hand.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
-- array_to_string is declared STABLE because some element types print
-- differently by setting; for text it never does, so this wrapper may be
-- IMMUTABLE, which a generated column needs.
CREATE FUNCTION concept_words(text[]) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE
    AS $$ SELECT array_to_string($1, ' ') $$;

ALTER TABLE concept
    ADD COLUMN description text,
    ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
    ADD COLUMN stale_after date,
    ADD COLUMN superseded_at date;

DROP INDEX concept_search;
ALTER TABLE concept DROP COLUMN search;
ALTER TABLE concept ADD COLUMN search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title || ' ' || concept_words(tags)), 'A')
    || setweight(to_tsvector('english', coalesce(description, '')), 'B')
    || setweight(to_tsvector('english', body), 'C')
) STORED;
CREATE INDEX concept_search ON concept USING gin (search);

ALTER TABLE concept_link
    ADD COLUMN date date,
    ADD COLUMN source integer;

CREATE TABLE concept_predicate (
    predicate text PRIMARY KEY,
    meaning text NOT NULL,
    inverse text,
    single boolean NOT NULL,
    weights jsonb NOT NULL
);
"#;

const DOWN: &str = r#"
DROP TABLE concept_predicate;
ALTER TABLE concept_link DROP COLUMN source, DROP COLUMN date;
DROP INDEX concept_search;
ALTER TABLE concept DROP COLUMN search;
ALTER TABLE concept ADD COLUMN search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A')
    || setweight(to_tsvector('english', body), 'C')
) STORED;
CREATE INDEX concept_search ON concept USING gin (search);
ALTER TABLE concept
    DROP COLUMN superseded_at,
    DROP COLUMN stale_after,
    DROP COLUMN tags,
    DROP COLUMN description;
DROP FUNCTION concept_words(text[]);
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
