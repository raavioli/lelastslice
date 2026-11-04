use sea_orm::entity::prelude::*;

/// Money returned on a payment: for one purchase item when
/// `purchase_line` is set, otherwise for the whole charge.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "refund")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub payment_id: Uuid,
    pub purchase_id: Option<Uuid>,
    pub purchase_line: Option<i32>,
    pub amount_minor: i64,
    pub reason: String,
    pub provider_refund_id: String,
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
