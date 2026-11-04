use sea_orm::entity::prelude::*;

/// One concept file of the bundle, as indexed. The generated `search`
/// tsvector and the empty `embedding` column are not mapped: the database
/// fills the first and nothing writes the second yet.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "concept")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The frontmatter `type`.
    #[sea_orm(column_name = "type")]
    pub kind: String,
    pub title: String,
    pub body: String,
    pub trust_tier: String,
    pub status: String,
    pub superseded_by: Option<String>,
    pub stale_reason: Option<String>,
    pub bundle_rev: String,
    pub content_hash: String,
}

impl ActiveModelBehavior for ActiveModel {}
