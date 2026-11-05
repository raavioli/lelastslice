//! The `sync_cursor` table: how far each device has read each stream (docs/erd.md, Sync).

use sea_orm::entity::prelude::*;

/// How far one device has read one stream of the change log.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "sync_cursor")]
pub struct Model {
    /// Part of the primary key; the device.
    #[sea_orm(primary_key, auto_increment = false)]
    pub device_id: Uuid,
    /// Part of the primary key; the stream name, for example `records`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub stream: String,
    /// Highest `change_log.seq` confirmed; only moves forward.
    pub last_seq: i64,
}

impl ActiveModelBehavior for ActiveModel {}
