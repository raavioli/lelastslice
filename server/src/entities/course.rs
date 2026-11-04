use sea_orm::entity::prelude::*;

#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "courses")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    pub title: String,
    pub school_slug: String,
    pub format_version: i32,
    /// Position in its school's course list in campus.json, from 0.
    pub position: i32,
    #[sea_orm(belongs_to, from = "school_slug", to = "slug")]
    pub school: HasOne<super::school::Entity>,
    #[sea_orm(has_many)]
    pub seasons: HasMany<super::season::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
