use sea_orm::entity::prelude::*;

#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "schools")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    pub title: String,
    /// Position in campus.json, from 0.
    pub position: i32,
    /// The school's tile block; all four set or all four null.
    pub place_column: Option<i32>,
    pub place_row: Option<i32>,
    pub place_columns: Option<i32>,
    pub place_rows: Option<i32>,
    #[sea_orm(has_many)]
    pub courses: HasMany<super::course::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
