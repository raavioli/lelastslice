//! The `change_log` table: the server ordered history that devices pull (docs/erd.md, Sync).

use sea_orm::entity::prelude::*;

/// Every accepted change to a user row, in server order (`seq`).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "change_log")]
pub struct Model {
    /// Primary key and server order; entries for one user commit in `seq` order.
    #[sea_orm(primary_key)]
    pub seq: i64,
    /// The account whose row changed.
    pub user_id: Uuid,
    /// The device that pushed the change; `None` once that device is removed, so history survives.
    pub device_id: Option<Uuid>,
    /// Name of the changed record type, for example `episode_progress`.
    pub entity: String,
    /// Natural key of the changed row, as JSON.
    pub row_key: Json,
    /// The kind of change applied to the row.
    pub op: String,
    /// The merged row after the change, as JSON.
    pub row_after: Option<Json>,
    /// When the server accepted the change.
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
