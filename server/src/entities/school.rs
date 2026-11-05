//! The `schools` table: a school of the campus (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One school of the campus, loaded from `campus.json`, with its optional tile block.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "schools")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    /// Display title.
    pub title: String,
    /// Position in campus.json, from 0.
    pub position: i32,
    /// Grid column of the block's top left tile, which may be negative. The
    /// four `place_` columns are all set or all null.
    pub place_column: Option<i32>,
    /// Grid row of the block's top left tile; may be negative.
    pub place_row: Option<i32>,
    /// Width of the tile block in columns.
    pub place_columns: Option<i32>,
    /// Height of the tile block in rows.
    pub place_rows: Option<i32>,
    /// The courses of the school.
    #[sea_orm(has_many)]
    pub courses: HasMany<super::course::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
