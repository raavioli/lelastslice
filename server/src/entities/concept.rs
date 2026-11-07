//! The `concept` table: one concept file of the OKF bundle as indexed (docs/erd.md, Knowledge graph).

use sea_orm::entity::prelude::*;

/// One concept file of the bundle, as indexed. The generated `search`
/// tsvector is not mapped: the database fills it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, DeriveEntityModel)]
#[sea_orm(table_name = "concept")]
pub struct Model {
    /// Primary key: the bundle path without `.md`, folder included (`calculus/jacobian`).
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The frontmatter `type`.
    #[sea_orm(column_name = "type")]
    pub kind: String,
    /// The concept's title.
    pub title: String,
    /// The Markdown body without frontmatter and without the `# Citations`
    /// section; this is what gets searched.
    pub body: String,
    /// Tier name; refers to `trust_tier.tier`.
    pub trust_tier: String,
    /// Lifecycle state, for example `superseded` or `stale`.
    pub status: String,
    /// Id of the successor when `status` is `superseded`.
    pub superseded_by: Option<String>,
    /// Why the concept is stale, when it is.
    pub stale_reason: Option<String>,
    /// The commit of the bundle this row was indexed from.
    pub bundle_rev: String,
    /// Lower case hex SHA 256 of the whole concept file.
    pub content_hash: String,
    /// The frontmatter `description`; searched with weight B.
    pub description: Option<String>,
    /// The frontmatter `tags`; searched with the title, weight A.
    pub tags: Vec<String>,
    /// From this date the concept counts as stale (OKF 5.5).
    pub stale_after: Option<Date>,
    /// When a superseded concept was replaced.
    pub superseded_at: Option<Date>,
    /// The concept's vector, in the space `concept_vector_space` names.
    pub embedding: Option<Vec<f32>>,
}

impl ActiveModelBehavior for ActiveModel {}
