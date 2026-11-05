//! The `concept_episode` table: which episodes teach or use a concept (docs/erd.md, Knowledge graph).

use sea_orm::entity::prelude::*;

/// An episode that teaches or uses a concept. The episode is named by key,
/// with no foreign key, so a content load never meets an index row.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_episode")]
pub struct Model {
    /// Part of the primary key; the concept.
    #[sea_orm(primary_key, auto_increment = false)]
    pub concept_id: String,
    /// Part of the primary key; the episode's course.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    /// Part of the primary key; the episode.
    #[sea_orm(primary_key, auto_increment = false)]
    pub episode_slug: String,
    /// How the episode relates to the concept, for example teaches or uses.
    pub relation: String,
}

impl ActiveModelBehavior for ActiveModel {}
