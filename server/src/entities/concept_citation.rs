use sea_orm::entity::prelude::*;

/// One entry of a concept's `# Citations` section. The course, episode,
/// fact and source columns are for a citation that names a ticket fact or a
/// course source; the indexer leaves them empty until those tables exist.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_citation")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub concept_id: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub n: i32,
    pub title: String,
    pub url: String,
    pub course_slug: Option<String>,
    pub episode_slug: Option<String>,
    pub fact_id: Option<String>,
    pub source_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
