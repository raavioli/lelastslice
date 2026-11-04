use sea_orm::entity::prelude::*;

/// One course in an order, at the price charged.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "purchase_item")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub purchase_id: Uuid,
    #[sea_orm(primary_key, auto_increment = false)]
    pub line: i32,
    pub price_id: Uuid,
    pub course_slug: String,
    pub amount_minor: i64,
}

impl ActiveModelBehavior for ActiveModel {}
