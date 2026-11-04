use sea_orm::entity::prelude::*;

/// A learner's campus plan as the provider last described it. `state_at`
/// is when the provider produced that state, so an older event never
/// overwrites a newer one.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "subscription")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub user_id: Option<Uuid>,
    pub price_id: Uuid,
    pub status: String,
    pub current_period_start: DateTimeUtc,
    pub current_period_end: DateTimeUtc,
    pub cancel_at_period_end: bool,
    pub canceled_at: Option<DateTimeUtc>,
    pub provider: String,
    pub provider_subscription_id: String,
    pub state_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
