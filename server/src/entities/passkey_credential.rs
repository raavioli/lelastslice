//! The `passkey_credential` table: the key material of a passkey identity.

use sea_orm::entity::prelude::*;

/// The public key and counter of a passkey identity, as webauthn-rs
/// serialises its `Passkey`, and the label the person gave it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "passkey_credential")]
pub struct Model {
    /// Primary key; the `auth_identity` of provider `passkey`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub identity_id: Uuid,
    /// The serialised `webauthn-rs` passkey, as JSON.
    pub passkey: Json,
    /// Name the person gave the passkey.
    pub label: String,
}

impl ActiveModelBehavior for ActiveModel {}
