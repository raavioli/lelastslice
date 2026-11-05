//! The `purchase` table: an order for courses (docs/erd.md, Payments and access).

use sea_orm::entity::prelude::*;

/// One order for one or more courses. `user_id` is emptied when the user
/// row is erased; the money record stays.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "purchase")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The buyer; emptied when the user is erased.
    pub user_id: Option<Uuid>,
    /// Order state, for example pending or paid.
    pub status: String,
    /// ISO 4217 code, three upper case letters (a `CHECK` enforces it).
    pub currency: String,
    /// Order total in the currency's smallest unit.
    pub total_minor: i64,
    /// The provider's checkout session id, when there is one.
    pub provider_checkout_id: Option<String>,
    /// When the order was created.
    pub created_at: DateTimeUtc,
    /// When payment was confirmed; `None` until then.
    pub paid_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
