//! The `auth_challenge` table: short lived state for a `WebAuthn` or `OpenID`
//! Connect ceremony in flight.

use sea_orm::entity::prelude::*;

/// A pending `WebAuthn` ceremony or `OpenID` Connect sign in, found by the
/// SHA-256 of a cookie value and deleted by the request that finishes it.
/// `session_id` binds a passkey registration to the session that began it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "auth_challenge")]
pub struct Model {
    /// Primary key.
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    /// SHA-256 of the cookie value that finds this row; unique.
    #[sea_orm(unique)]
    pub token_hash: Vec<u8>,
    /// Which ceremony this is, for example a passkey registration or an OIDC sign in.
    pub kind: String,
    /// The session that began a passkey registration; `None` for a sign in.
    pub session_id: Option<Uuid>,
    /// Ceremony state as JSON, opaque outside the code that wrote it.
    pub state: Json,
    /// After this instant the challenge is dead and may be purged.
    pub expires_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
