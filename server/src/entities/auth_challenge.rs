use sea_orm::entity::prelude::*;

/// A pending `WebAuthn` ceremony or `OpenID` Connect sign in, found by the
/// SHA-256 of a cookie value and deleted by the request that finishes it.
/// `session_id` binds a passkey registration to the session that began it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "auth_challenge")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    #[sea_orm(unique)]
    pub token_hash: Vec<u8>,
    pub kind: String,
    pub session_id: Option<Uuid>,
    pub state: Json,
    pub expires_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
