//! The `provider_event` table: the webhook event ledger (docs/erd.md, Payments and access).

use sea_orm::entity::prelude::*;

/// Every verified webhook event, keyed by the provider's own event id, so a
/// repeat is recognised. `processed_at` is set by the transaction that
/// applied it; `error` says why it could not be applied yet.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "provider_event")]
pub struct Model {
    /// Part of the primary key; the provider name.
    #[sea_orm(primary_key, auto_increment = false)]
    pub provider: String,
    /// Part of the primary key; the provider's event id.
    #[sea_orm(primary_key, auto_increment = false)]
    pub event_id: String,
    /// The provider's event type.
    #[sea_orm(column_name = "type")]
    pub kind: String,
    /// The verified event body, as JSON.
    pub payload: Json,
    /// When the webhook arrived.
    pub received_at: DateTimeUtc,
    /// When the event was applied; `None` until then.
    pub processed_at: Option<DateTimeUtc>,
    /// Why the event could not be applied yet; `None` when there is no problem.
    pub error: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
