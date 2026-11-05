//! The `app_user` table: one person who can sign in (docs/erd.md, Identity and access).

use sea_orm::entity::prelude::*;

/// One person. The email is stored normalised (trimmed, lower case).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "app_user")]
pub struct Model {
    /// Primary key: a random (v4) UUID made by the server when the person
    /// first signs in.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// Normalised address (trimmed, lower case); unique across all users.
    #[sea_orm(unique)]
    pub email: String,
    /// Reserved for a name shown in the app; always `None` today, nothing sets
    /// it yet.
    pub display_name: Option<String>,
    /// When the row was created.
    pub created_at: DateTimeUtc,
    /// Soft delete time; `None` while the account is live.
    pub deleted_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
