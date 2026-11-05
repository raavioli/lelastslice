//! The `trust_tier` table: the tiers of trust (docs/erd.md, Knowledge graph).

use sea_orm::entity::prelude::*;

/// The trust tiers, seeded by the migration; a lower rank is more trusted.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "trust_tier")]
pub struct Model {
    /// Primary key; the tier name.
    #[sea_orm(primary_key, auto_increment = false)]
    pub tier: String,
    /// Order of trust; lower is more trusted.
    pub rank: i32,
    /// What the tier signifies.
    pub meaning: String,
}

impl ActiveModelBehavior for ActiveModel {}
