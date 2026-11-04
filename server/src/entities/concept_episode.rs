use sea_orm::entity::prelude::*;

/// An episode that teaches or uses a concept. The episode is named by key,
/// with no foreign key, so a content load never meets an index row.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_episode")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub concept_id: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub episode_slug: String,
    pub relation: String,
}

impl ActiveModelBehavior for ActiveModel {}
