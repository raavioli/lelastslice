//! The `episodes` table: one episode of a season (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One episode of a season, loaded from the course folder.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "episodes")]
pub struct Model {
    /// Part of the primary key; the course.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    /// Part of the primary key; the episode folder name.
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    /// The season that holds the episode.
    pub season_slug: String,
    /// Display title.
    pub title: String,
    /// The maths lesson the episode teaches, shown beside the title.
    pub lesson: String,
    /// Position in its season, from 0.
    pub position: i32,
    /// The season that holds the episode.
    #[sea_orm(
        belongs_to,
        from = "(course_slug, season_slug)",
        to = "(course_slug, slug)"
    )]
    pub season: HasOne<super::season::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
