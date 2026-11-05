//! The `session` table: signed in browsers (docs/erd.md, Identity and access).

use sea_orm::entity::prelude::*;

/// A signed in browser. Only the SHA-256 of the cookie value is stored.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "session")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The signed in user.
    pub user_id: Uuid,
    /// SHA-256 of the cookie value; unique.
    #[sea_orm(unique)]
    pub token_hash: Vec<u8>,
    /// When the session began.
    pub created_at: DateTimeUtc,
    /// After this instant the session is invalid.
    pub expires_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
