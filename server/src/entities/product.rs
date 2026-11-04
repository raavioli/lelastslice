use sea_orm::entity::prelude::*;

/// One thing for sale: a course (`course_slug` set) or the campus plan
/// (`kind` subscription). An admin row; a content load never touches it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "product")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub kind: String,
    pub course_slug: Option<String>,
    pub name: String,
    pub active: bool,
    pub provider_product_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
