//! The `purchase_item` table: one course within an order.

use sea_orm::entity::prelude::*;

/// One course in an order, at the price charged.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "purchase_item")]
pub struct Model {
    /// Part of the primary key; the order.
    #[sea_orm(primary_key, auto_increment = false)]
    pub purchase_id: Uuid,
    /// Part of the primary key; line number within the order.
    #[sea_orm(primary_key, auto_increment = false)]
    pub line: i32,
    /// The price charged.
    pub price_id: Uuid,
    /// The course bought.
    pub course_slug: String,
    /// Amount charged in the currency's smallest unit.
    pub amount_minor: i64,
}

impl ActiveModelBehavior for ActiveModel {}
