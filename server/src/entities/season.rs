//! The `seasons` table: a season of a course (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One season of a course, grouping its episodes in order.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "seasons")]
pub struct Model {
    /// Part of the primary key; the course.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    /// Part of the primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    /// Display title.
    pub title: String,
    /// Position in its course, from 0.
    pub position: i32,
    /// The course that holds the season.
    #[sea_orm(belongs_to, from = "course_slug", to = "slug")]
    pub course: HasOne<super::course::Entity>,
    /// The season's episodes.
    #[sea_orm(has_many)]
    pub episodes: HasMany<super::episode::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
