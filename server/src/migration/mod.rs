//! Schema migrations, run by `Migrator::up` at startup.

#![expect(
    elided_lifetimes_in_paths,
    reason = "MigrationTrait::up and ::down take `&SchemaManager` (async_trait expands them to the elided form), and an impl must repeat the trait's signature; `&SchemaManager<'_>` does not compile"
)]

pub use sea_orm_migration::prelude::*;

mod m20261101_000001_catalogue;
mod m20261104_000002_campus;
mod m20261104_000003_identity;
mod m20261105_000004_knowledge_graph;
mod m20261105_000005_progress_sync;
mod m20261105_000006_payments;
mod m20261106_000007_episode_lesson;
mod m20261106_000008_knowledge_graph_gist;
mod m20261106_000009_concept_vectors;
mod m20261113_000010_school_slots;
mod m20261113_000011_notes;
mod m20261208_000012_course_card;
mod m20261222_000013_school_hidden;

/// The ordered list of schema migrations; run it with `Migrator::up` at start up.
#[derive(Debug)]
pub struct Migrator;

#[async_trait::async_trait]
impl MigratorTrait for Migrator {
    fn migrations() -> Vec<Box<dyn MigrationTrait>> {
        vec![
            Box::new(m20261101_000001_catalogue::Migration),
            Box::new(m20261104_000002_campus::Migration),
            Box::new(m20261104_000003_identity::Migration),
            Box::new(m20261105_000004_knowledge_graph::Migration),
            Box::new(m20261105_000005_progress_sync::Migration),
            Box::new(m20261105_000006_payments::Migration),
            Box::new(m20261106_000007_episode_lesson::Migration),
            Box::new(m20261106_000008_knowledge_graph_gist::Migration),
            Box::new(m20261106_000009_concept_vectors::Migration),
            Box::new(m20261113_000010_school_slots::Migration),
            Box::new(m20261113_000011_notes::Migration),
            Box::new(m20261208_000012_course_card::Migration),
            Box::new(m20261222_000013_school_hidden::Migration),
        ]
    }
}
