//! The `concept_citation` table: the numbered Citations of a concept (docs/erd.md, Knowledge graph).

use sea_orm::entity::prelude::*;

/// One entry of a concept's `# Citations` section. The course, episode,
/// fact and source columns are for a citation that names a ticket fact or a
/// course source; the indexer leaves them empty until those tables exist.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept_citation")]
pub struct Model {
    /// Part of the primary key; the citing concept.
    #[sea_orm(primary_key, auto_increment = false)]
    pub concept_id: String,
    /// Part of the primary key; the citation number as written, unique within
    /// the concept and not required to start at 1.
    #[sea_orm(primary_key, auto_increment = false)]
    pub n: i32,
    /// Citation text as written in the file.
    pub title: String,
    /// Address of the cited source.
    pub url: String,
    /// Course of the matching ticket fact or source, when there is one.
    pub course_slug: Option<String>,
    /// Episode of the matching ticket fact or source, when there is one.
    pub episode_slug: Option<String>,
    /// Matching ticket fact id, when there is one.
    pub fact_id: Option<String>,
    /// Matching course source id, when there is one.
    pub source_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
