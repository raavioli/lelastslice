//! The `subscription` table: a learner's plan (docs/erd.md, Payments and access).

use sea_orm::entity::prelude::*;

/// A learner's campus plan as the provider last described it. `state_at`
/// is when the provider produced that state, so an older event never
/// overwrites a newer one.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "subscription")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The subscriber; emptied when the user is erased.
    pub user_id: Option<Uuid>,
    /// The plan price.
    pub price_id: Uuid,
    /// Our status for the plan: `active`, `past_due`, `canceled` or `ended`.
    pub status: String,
    /// Start of the paid period.
    pub current_period_start: DateTimeUtc,
    /// End of the paid period.
    pub current_period_end: DateTimeUtc,
    /// Whether it ends when the period does.
    pub cancel_at_period_end: bool,
    /// When it was canceled; `None` if not.
    pub canceled_at: Option<DateTimeUtc>,
    /// Provider name; unique with `provider_subscription_id`.
    pub provider: String,
    /// The provider's subscription id.
    pub provider_subscription_id: String,
    /// When the provider produced this state.
    pub state_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
