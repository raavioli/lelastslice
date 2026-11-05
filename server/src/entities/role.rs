//! The `role` table: the four roles (docs/erd.md, Identity and access).

use sea_orm::entity::prelude::*;

/// The four roles, seeded by the migration: learner, ta, instructor, admin.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "role")]
pub struct Model {
    /// Primary key: `learner`, `ta`, `instructor` or `admin`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub name: String,
}

impl ActiveModelBehavior for ActiveModel {}
