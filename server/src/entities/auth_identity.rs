//! The `auth_identity` table: one way a person signs in (docs/erd.md, Identity and access).

use sea_orm::entity::prelude::*;

/// One way a person signs in: `provider` is email, google, apple or passkey,
/// and `subject` is the provider's id for them (the normalised email, the
/// `OpenID` Connect `sub`, or the passkey credential id in base64url).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "auth_identity")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// The `app_user` this identity signs in as.
    pub user_id: Uuid,
    /// `email`, `google`, `apple` or `passkey`.
    pub provider: String,
    /// The provider's id for the person; unique together with `provider`.
    pub subject: String,
    /// When the identity was first linked.
    pub created_at: DateTimeUtc,
    /// Set when the identity is linked and on each sign in.
    pub last_used_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
