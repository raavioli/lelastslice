//! The `product` table: something for sale (docs/erd.md, Payments and access).

use sea_orm::entity::prelude::*;

/// One thing for sale: a course (`course_slug` set) or the campus plan
/// (`kind` subscription). An admin row; a content load never touches it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "product")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// `course` or `subscription`.
    pub kind: String,
    /// The course sold; `None` for a subscription.
    pub course_slug: Option<String>,
    /// Display name.
    pub name: String,
    /// Whether it can be bought.
    pub active: bool,
    /// The provider's id for the product, when synced.
    pub provider_product_id: Option<String>,
}

impl ActiveModelBehavior for ActiveModel {}
