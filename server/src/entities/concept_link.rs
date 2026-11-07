//! The `concept_link` table: typed links between concepts (docs/erd.md, Knowledge graph).

use sea_orm::entity::prelude::*;

/// A typed link from one concept to another. `to_id` has no foreign key:
/// the target may not be written yet, and `resolved` says whether it is.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_link")]
pub struct Model {
    /// Part of the primary key; the concept the link starts from.
    #[sea_orm(primary_key, auto_increment = false)]
    pub from_id: String,
    /// Part of the primary key; the link type, for example `needs`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub predicate: String,
    /// Part of the primary key; the target concept id, which may not exist yet.
    #[sea_orm(primary_key, auto_increment = false)]
    pub to_id: String,
    /// Whether `to_id` names a concept that exists.
    pub resolved: bool,
    /// The date the fact holds from, when the file gives one.
    pub date: Option<Date>,
    /// The number of the subject's citation the fact comes from.
    pub source: Option<i32>,
}

impl ActiveModelBehavior for ActiveModel {}
