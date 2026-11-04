use sea_orm::entity::prelude::*;

#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "episodes")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub slug: String,
    pub season_slug: String,
    pub title: String,
    pub position: i32,
    #[sea_orm(
        belongs_to,
        from = "(course_slug, season_slug)",
        to = "(course_slug, slug)"
    )]
    pub season: HasOne<super::season::Entity>,
}

impl ActiveModelBehavior for ActiveModel {}
