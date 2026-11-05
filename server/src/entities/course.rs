//! The `courses` table: one course of the catalogue (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One course. Rows are loaded from `courses/<slug>/course.json`; a content load replaces them.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "courses")]
pub struct Model {
    /// Primary key; the course folder name under `courses/`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    /// Display title.
    pub title: String,
    /// The school that holds the course.
    pub school_slug: String,
    /// Course format version the course was written in.
    pub format_version: i32,
    /// Position in its school's course list in campus.json, from 0.
    pub position: i32,
    /// The school that holds the course.
    #[sea_orm(belongs_to, from = "school_slug", to = "slug")]
    pub school: HasOne<super::school::Entity>,
    /// The course's seasons.
    #[sea_orm(has_many)]
    pub seasons: HasMany<super::season::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
