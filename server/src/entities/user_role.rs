//! The `user_role` table: role grants, doubling as the audit log (docs/erd.md, Identity and access).

use sea_orm::entity::prelude::*;

/// A role granted to a user, campus wide or for one course. The table is
/// its own audit log: a row is never deleted; a revocation fills
/// `revoked_by` and `revoked_at` once. Only the first admin has no
/// `granted_by`. `course_slug` is a natural key with no foreign key, so a
/// content load never touches a grant.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "user_role")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The user who holds the role.
    pub user_id: Uuid,
    /// The role name; refers to `role.name`.
    pub role: String,
    /// The course the grant is limited to; `None` for campus wide.
    pub course_slug: Option<String>,
    /// The admin who granted it; `None` only for the first admin.
    pub granted_by: Option<Uuid>,
    /// When the role was granted.
    pub granted_at: DateTimeUtc,
    /// The admin who revoked it.
    pub revoked_by: Option<Uuid>,
    /// When it was revoked; the role holds while this is `None`.
    pub revoked_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
