//! The `entitlement` table: the right to use a course or the campus (docs/specs/payments.md).

use sea_orm::entity::prelude::*;

/// The right to use one course or the whole campus. Access is decided by
/// this table alone (see `payments::access`). `source` says what made it:
/// a purchase item, a subscription, or an admin's grant.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "entitlement")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The user who holds the right.
    pub user_id: Uuid,
    /// `course` for one course or `campus` for all of them.
    pub scope: String,
    /// The course, for a course scope; `None` for the campus.
    pub course_slug: Option<String>,
    /// What made it: a purchase item, a subscription or an admin grant.
    pub source: String,
    /// The purchase, when the source is a purchase item.
    pub purchase_id: Option<Uuid>,
    /// The purchase line, when the source is a purchase item.
    pub purchase_line: Option<i32>,
    /// The subscription, when the source is a subscription.
    pub subscription_id: Option<Uuid>,
    /// The admin who granted it, for an admin grant.
    pub granted_by: Option<Uuid>,
    /// First instant the right holds.
    pub valid_from: DateTimeUtc,
    /// Instant the right ends; `None` for no end.
    pub valid_until: Option<DateTimeUtc>,
    /// When the right was revoked; `None` while it stands.
    pub revoked_at: Option<DateTimeUtc>,
    /// Why it was revoked.
    pub revoke_reason: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
