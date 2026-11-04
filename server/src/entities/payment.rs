use sea_orm::entity::prelude::*;

/// One charge attempt, for a purchase or for a subscription period.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "payment")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub purchase_id: Option<Uuid>,
    pub subscription_id: Option<Uuid>,
    pub status: String,
    pub amount_minor: i64,
    pub currency: String,
    pub failure_reason: Option<String>,
    pub provider: String,
    pub provider_payment_id: String,
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
