//! The `device` table: one signed in device that syncs (docs/erd.md, Sync).

use sea_orm::entity::prelude::*;

/// One device that syncs for a user. The id is made on the device.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "device")]
pub struct Model {
    /// Primary key, made on the device. It belongs to the account that first used it.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The owning account.
    pub user_id: Uuid,
    /// Which client this is, for example web or a desktop shell.
    pub platform: String,
    /// Human readable name for the device.
    pub label: String,
    /// Reserved for the SHA-256 of the Tauri shell's refresh token; always
    /// `None` today.
    pub token_hash: Option<Vec<u8>>,
    /// When the device first registered.
    pub created_at: DateTimeUtc,
    /// When the device last pushed or pulled.
    pub last_seen_at: DateTimeUtc,
    /// When the device was revoked; `None` while active.
    pub revoked_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
