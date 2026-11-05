//! The `price` table: what a product costs (docs/erd.md, Payments and access).

use sea_orm::entity::prelude::*;

/// A price for a product, in the currency's smallest unit. `interval` is
/// None for a one time buy, or `month` or `year`. Only `active` ever
/// changes once the row exists.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "price")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The product this prices.
    pub product_id: Uuid,
    /// ISO 4217 code, three upper case letters (a `CHECK` enforces it).
    pub currency: String,
    /// Amount in the currency's smallest unit.
    pub amount_minor: i64,
    /// `month` or `year` for a plan; `None` for a one time buy.
    pub interval: Option<String>,
    /// Whether it can be bought; the only column that changes.
    pub active: bool,
    /// The provider's id for this price, when synced.
    pub provider_price_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
