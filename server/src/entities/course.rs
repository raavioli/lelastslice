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
    /// The course code on the course card, such as `MATH 101`; none when `course.json` has no `code`.
    pub code: Option<String>,
    /// The course card's summary; none when `course.json` has no `summary`.
    pub summary: Option<String>,
    /// File name of the course card's picture in the course's `figures/` folder; none when `course.json` has no `kitchenPicture`.
    pub kitchen_picture: Option<String>,
    /// Alt text of the course card's picture; none exactly when `kitchen_picture` is none.
    pub kitchen_picture_alt: Option<String>,
    /// The school that holds the course.
    #[sea_orm(belongs_to, from = "school_slug", to = "slug")]
    pub school: HasOne<super::school::Entity>,
    /// The course's seasons.
    #[sea_orm(has_many)]
    pub seasons: HasMany<super::season::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
