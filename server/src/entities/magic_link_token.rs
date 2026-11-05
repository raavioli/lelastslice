//! The `magic_link_token` table: one time email sign in links.

use sea_orm::entity::prelude::*;

/// A one time sign in link sent by email. Only the SHA-256 of the token is
/// stored; `used_at` is set by the one request that spends it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "magic_link_token")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// SHA-256 of the token in the link; unique.
    #[sea_orm(unique)]
    pub token_hash: Vec<u8>,
    /// Normalised address the link was sent to.
    pub email: String,
    /// When the link was issued.
    pub created_at: DateTimeUtc,
    /// After this instant the link no longer works.
    pub expires_at: DateTimeUtc,
    /// When the link was spent; `None` while unused.
    pub used_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
