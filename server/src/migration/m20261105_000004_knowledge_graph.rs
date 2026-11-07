//! The knowledge graph (docs/erd.md, Knowledge graph; docs/specs/knowledge-graph.md).
//!
//! Every table but `trust_tier` is an index of the OKF concept bundle in
//! `concepts/`: the indexer deletes and refills them, and nothing edits them
//! in the database. Links, episodes and citations carry no foreign key to
//! content tables, so an index run can never touch a user row. `to_id` of a
//! link has no foreign key either: OKF tolerates links to concepts not yet
//! written, and `resolved` says whether one exists. `embedding` is `real[]`
//! because the stock postgres image has no pgvector; `concepts index` fills
//! it since `m20261106_000009_concept_vectors`.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE trust_tier (
    tier text PRIMARY KEY,
    rank integer NOT NULL UNIQUE,
    meaning text NOT NULL
);
INSERT INTO trust_tier (tier, rank, meaning) VALUES
    ('human-reviewed', 0, 'A person has read and approved the concept.'),
    ('machine-confirmed', 1, 'A model has checked the concept; no person has.'),
    ('unverified', 2, 'Written but not checked, or only a placeholder.');

CREATE TABLE concept (
    id text PRIMARY KEY,
    -- The file name alone. Unique across every folder, so a course can name
    -- a concept by slug and mean one concept.
    slug text GENERATED ALWAYS AS (regexp_replace(id, '^.*/', '')) STORED NOT NULL UNIQUE,
    type text NOT NULL CHECK (type <> ''),
    title text NOT NULL,
    body text NOT NULL,
    trust_tier text NOT NULL REFERENCES trust_tier (tier),
    status text NOT NULL CHECK (status IN ('current', 'stale', 'superseded')),
    superseded_by text REFERENCES concept (id) DEFERRABLE INITIALLY DEFERRED,
    stale_reason text,
    bundle_rev text NOT NULL,
    content_hash text NOT NULL,
    search tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', title), 'A')
        || setweight(to_tsvector('english', body), 'C')
    ) STORED,
    embedding real[]
);
CREATE INDEX concept_search ON concept USING gin (search);

CREATE TABLE concept_link (
    from_id text NOT NULL REFERENCES concept (id) ON DELETE CASCADE,
    predicate text NOT NULL,
    to_id text NOT NULL,
    resolved boolean NOT NULL,
    PRIMARY KEY (from_id, predicate, to_id)
);
CREATE INDEX concept_link_to_id ON concept_link (to_id);

CREATE TABLE concept_episode (
    concept_id text NOT NULL REFERENCES concept (id) ON DELETE CASCADE,
    course_slug text NOT NULL,
    episode_slug text NOT NULL,
    relation text NOT NULL,
    PRIMARY KEY (concept_id, course_slug, episode_slug)
);

CREATE TABLE concept_citation (
    concept_id text NOT NULL REFERENCES concept (id) ON DELETE CASCADE,
    n integer NOT NULL,
    title text NOT NULL,
    url text NOT NULL,
    course_slug text,
    episode_slug text,
    fact_id text,
    source_id text,
    PRIMARY KEY (concept_id, n)
);
"#;

const DOWN: &str = r#"
DROP TABLE concept_citation;
DROP TABLE concept_episode;
DROP TABLE concept_link;
DROP TABLE concept;
DROP TABLE trust_tier;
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
