//! The `provider_customer` table: a user's identity at a payment provider.

use sea_orm::entity::prelude::*;

/// A payment provider's customer id for a user.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "provider_customer")]
pub struct Model {
    /// Part of the primary key; the user.
    #[sea_orm(primary_key, auto_increment = false)]
    pub user_id: Uuid,
    /// Part of the primary key; the provider name.
    #[sea_orm(primary_key, auto_increment = false)]
    pub provider: String,
    /// The provider's customer id; unique with `provider`.
    pub customer_id: String,
    /// When the mapping was stored.
    pub created_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
