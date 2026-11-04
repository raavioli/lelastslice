use sea_orm::entity::prelude::*;

/// A price for a product, in the currency's smallest unit. `interval` is
/// None for a one time buy, or `month` or `year`. Only `active` ever
/// changes once the row exists.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "price")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub product_id: Uuid,
    pub currency: String,
    pub amount_minor: i64,
    pub interval: Option<String>,
    pub active: bool,
    pub provider_price_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
