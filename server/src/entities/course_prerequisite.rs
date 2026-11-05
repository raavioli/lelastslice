//! The `course_prerequisites` table: the prerequisite graph between courses (docs/erd.md, Catalogue).

use sea_orm::entity::prelude::*;

/// One edge of the prerequisite graph: `course_slug` should be taken after
/// `prerequisite_slug`. Both ends are foreign keys to courses (in the
/// migration); no relation is declared here because both point at the same
/// entity.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "course_prerequisites")]
pub struct Model {
    /// Part of the primary key; the course that has a prerequisite.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    /// Part of the primary key; the course to take first.
    #[sea_orm(primary_key, auto_increment = false)]
    pub prerequisite_slug: String,
}

impl ActiveModelBehavior for ActiveModel {}
