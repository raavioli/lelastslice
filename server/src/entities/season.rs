use sea_orm::entity::prelude::*;

#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "seasons")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    pub title: String,
    pub position: i32,
    #[sea_orm(belongs_to, from = "course_slug", to = "slug")]
    pub course: HasOne<super::course::Entity>,
    #[sea_orm(has_many)]
    pub episodes: HasMany<super::episode::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
