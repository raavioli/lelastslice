use sea_orm::entity::prelude::*;

/// The right to use one course or the whole campus. Access is decided by
/// this table alone (see `payments::access`). `source` says what made it:
/// a purchase item, a subscription, or an admin's grant.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "entitlement")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub user_id: Uuid,
    pub scope: String,
    pub course_slug: Option<String>,
    pub source: String,
    pub purchase_id: Option<Uuid>,
    pub purchase_line: Option<i32>,
    pub subscription_id: Option<Uuid>,
    pub granted_by: Option<Uuid>,
    pub valid_from: DateTimeUtc,
    pub valid_until: Option<DateTimeUtc>,
    pub revoked_at: Option<DateTimeUtc>,
    pub revoke_reason: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
