use sea_orm::entity::prelude::*;

/// A typed link from one concept to another. `to_id` has no foreign key:
/// the target may not be written yet, and `resolved` says whether it is.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_link")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub from_id: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub predicate: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub to_id: String,
    pub resolved: bool,
}

impl ActiveModelBehavior for ActiveModel {}
