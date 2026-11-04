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
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub user_id: Uuid,
    pub role: String,
    pub course_slug: Option<String>,
    pub granted_by: Option<Uuid>,
    pub granted_at: DateTimeUtc,
    pub revoked_by: Option<Uuid>,
    pub revoked_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
