//! Schema migrations, run by `Migrator::up` at startup.

pub use sea_orm_migration::prelude::*;

mod m20261101_000001_catalogue;
mod m20261104_000002_campus;
mod m20261104_000003_identity;
mod m20261105_000004_knowledge_graph;
mod m20261105_000005_progress_sync;
mod m20261105_000006_payments;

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
        ]
    }
}
