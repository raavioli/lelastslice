//! The `refund` table: money returned on a payment.

use sea_orm::entity::prelude::*;

/// Money returned on a payment: for one purchase item when `purchase_line`
/// is set, otherwise for the charge as a whole (the refunds together add up
/// to it).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "refund")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The payment refunded.
    pub payment_id: Uuid,
    /// The purchase refunded, when the refund is for one.
    pub purchase_id: Option<Uuid>,
    /// The purchase item refunded; `None` when the refund names no item, and
    /// the charge is covered only once the refunds add up to it.
    pub purchase_line: Option<i32>,
    /// Amount returned in the currency's smallest unit.
    pub amount_minor: i64,
    /// Why the refund was made.
    pub reason: String,
    /// The provider's refund id.
    pub provider_refund_id: String,
    /// When the refund happened.
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
