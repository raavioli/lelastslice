//! The `payment` table: one charge attempt (docs/specs/payments.md).

use sea_orm::entity::prelude::*;

/// One charge attempt, for a purchase or for a subscription period.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "payment")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The payer; emptied when the user is erased.
    pub user_id: Option<Uuid>,
    /// The purchase charged, for a one time buy.
    pub purchase_id: Option<Uuid>,
    /// The subscription charged, for a plan period.
    pub subscription_id: Option<Uuid>,
    /// Outcome of the attempt, for example succeeded or failed.
    pub status: String,
    /// Amount in the currency's smallest unit.
    pub amount_minor: i64,
    /// ISO 4217 code, three upper case letters (a `CHECK` enforces it).
    pub currency: String,
    /// Why the charge failed, when it did.
    pub failure_reason: Option<String>,
    /// Payment provider name; unique with `provider_payment_id`.
    pub provider: String,
    /// The provider's id for the charge.
    pub provider_payment_id: String,
    /// When the attempt happened.
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
