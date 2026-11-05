//! Pending ceremonies: a `WebAuthn` registration or login, or an `OpenID`
//! Connect sign in. The state stays on the server; the browser holds only a
//! random token in an `HttpOnly` cookie, stored as its SHA-256. Taking a
//! challenge deletes it, whatever happens next, so each works once.

use chrono::{Duration, Utc};
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{ConnectionTrait, Set};
use uuid::Uuid;

use super::{random_token, sha256};
use crate::entities::auth_challenge;

/// Store a challenge and return the token for the browser's cookie.
pub(crate) async fn put(
    db: &impl ConnectionTrait,
    kind: &str,
    session_id: Option<Uuid>,
    state: serde_json::Value,
    ttl: Duration,
) -> Result<String, DbErr> {
    let token = random_token();
    auth_challenge::ActiveModel {
        id: Set(Uuid::new_v4()),
        token_hash: Set(sha256(&token)),
        kind: Set(kind.to_owned()),
        session_id: Set(session_id),
        state: Set(state),
        expires_at: Set(Utc::now() + ttl),
    }
    .insert(db)
    .await?;
    Ok(token)
}

/// Delete the challenge of this kind the token names and return it, unless
/// it had expired.
pub(crate) async fn take(
    db: &impl ConnectionTrait,
    token: &str,
    kind: &str,
) -> Result<Option<auth_challenge::Model>, DbErr> {
    let taken = auth_challenge::Entity::delete_many()
        .filter(auth_challenge::Column::TokenHash.eq(sha256(token)))
        .filter(auth_challenge::Column::Kind.eq(kind))
        .exec_with_returning(db)
        .await?;
    Ok(taken.into_iter().find(|c| c.expires_at > Utc::now()))
}
