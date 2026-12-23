//! The `schools` table: a school of the campus (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One school of the campus, loaded from `campus.json`, with its slot on the campus lattice.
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
    /// Slot of the school on the campus lattice, along i; may be negative. The
    /// two `slot_` columns are both set or both null: null until the first
    /// import after the slots migration.
    pub slot_i: Option<i32>,
    /// Slot of the school on the campus lattice, along j; may be negative.
    pub slot_j: Option<i32>,
    /// Whether the campus leaves the school undrawn; its courses are still served. False until an import says otherwise.
    pub hidden: bool,
    /// The courses of the school.
    #[sea_orm(has_many)]
    pub courses: HasMany<super::course::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
