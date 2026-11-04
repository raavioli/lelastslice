use sea_orm::entity::prelude::*;

/// Every accepted change to a user row, in server order (`seq`).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "change_log")]
pub struct Model {
    #[sea_orm(primary_key)]
    pub seq: i64,
    pub user_id: Uuid,
    pub device_id: Option<Uuid>,
    pub entity: String,
    pub row_key: Json,
    pub op: String,
    pub row_after: Option<Json>,
    pub at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
