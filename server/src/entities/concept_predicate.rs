//! The `concept_predicate` table: the bundle's predicate vocabulary as indexed.

use sea_orm::entity::prelude::*;

/// One declared predicate of `concepts/vocabulary.yaml`.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_predicate")]
pub struct Model {
    /// Primary key: the predicate, for example `needs`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub predicate: String,
    /// What a relation with it says.
    pub meaning: String,
    /// The predicate the object asserts back, if any.
    pub inverse: Option<String>,
    /// Whether a subject holds one object at most.
    pub single: bool,
    /// Weight per intent name, `general` always present.
    pub weights: Json,
}

impl ActiveModelBehavior for ActiveModel {}
