use sea_orm::entity::prelude::*;

/// One way a person signs in: `provider` is email, google, apple or passkey,
/// and `subject` is the provider's id for them (the normalised email, the
/// `OpenID` Connect `sub`, or the passkey credential id in base64url).
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "auth_identity")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: Uuid,
    pub user_id: Uuid,
    pub provider: String,
    pub subject: String,
    pub created_at: DateTimeUtc,
    pub last_used_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
