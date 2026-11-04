use sea_orm::entity::prelude::*;

/// The trust tiers, seeded by the migration; a lower rank is more trusted.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "trust_tier")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub tier: String,
    pub rank: i32,
    pub meaning: String,
}

impl ActiveModelBehavior for ActiveModel {}
