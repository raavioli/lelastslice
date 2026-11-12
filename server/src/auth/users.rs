//! Users, their identities, and GET /api/me.

use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse as _, Response};
use axum_extra::extract::cookie::CookieJar;
use chrono::Utc;
use sea_orm::sea_query::OnConflict;
use sea_orm::{ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{ConnectionTrait, QueryOrder as _, Set};
use serde::Serialize;
use uuid::Uuid;

use super::{AuthState, error, internal, session};
use crate::entities::{app_user, auth_identity, passkey_credential, user_role};

/// Trim and lower case an email address, and check it is one. None if it
/// is not an address. Only ASCII letters are lower cased: full Unicode
/// lower casing folds look alikes (the Kelvin sign becomes `k`) onto other
/// people's addresses.
pub fn normalise_email(raw: &str) -> Option<String> {
    let email = raw.trim().to_ascii_lowercase();
    if email.len() > 254 || email.chars().any(char::is_whitespace) {
        return None;
    }
    email.parse::<lettre::Address>().ok()?;
    Some(email)
}

/// The user with this (normalised) email, created if there is none. None if
/// the account was deleted.
pub(crate) async fn find_or_create_by_email(
    db: &impl ConnectionTrait,
    email: &str,
) -> Result<Option<app_user::Model>, DbErr> {
    app_user::Entity::insert(app_user::ActiveModel {
        id: Set(Uuid::new_v4()),
        email: Set(email.to_owned()),
        display_name: Set(None),
        created_at: Set(Utc::now()),
        deleted_at: Set(None),
    })
    .on_conflict(
        OnConflict::column(app_user::Column::Email)
            .do_nothing()
            .to_owned(),
    )
    .exec_without_returning(db)
    .await?;
    let user = app_user::Entity::find()
        .filter(app_user::Column::Email.eq(email))
        .one(db)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound("user just upserted".into()))?;
    Ok(user.deleted_at.is_none().then_some(user))
}

/// The user an identity belongs to, if the identity exists and the user is
/// not deleted.
pub(crate) async fn user_by_identity(
    db: &impl ConnectionTrait,
    provider: &str,
    subject: &str,
) -> Result<Option<(auth_identity::Model, app_user::Model)>, DbErr> {
    let Some(identity) = auth_identity::Entity::find()
        .filter(auth_identity::Column::Provider.eq(provider))
        .filter(auth_identity::Column::Subject.eq(subject))
        .one(db)
        .await?
    else {
        return Ok(None);
    };
    let user = app_user::Entity::find_by_id(identity.user_id)
        .filter(app_user::Column::DeletedAt.is_null())
        .one(db)
        .await?;
    Ok(user.map(|u| (identity, u)))
}

/// The user, unless they are deleted or unknown.
pub(crate) async fn active_user(
    db: &impl ConnectionTrait,
    id: Uuid,
) -> Result<Option<app_user::Model>, DbErr> {
    app_user::Entity::find_by_id(id)
        .filter(app_user::Column::DeletedAt.is_null())
        .one(db)
        .await
}

/// Record that `user_id` signs in with (`provider`, `subject`), now. An
/// existing identity of the same user is just marked used; one that belongs
/// to another user is left alone and reported as None.
pub(crate) async fn link_identity(
    db: &impl ConnectionTrait,
    user_id: Uuid,
    provider: &str,
    subject: &str,
) -> Result<Option<auth_identity::Model>, DbErr> {
    let now = Utc::now();
    auth_identity::Entity::insert(auth_identity::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(user_id),
        provider: Set(provider.to_owned()),
        subject: Set(subject.to_owned()),
        created_at: Set(now),
        last_used_at: Set(Some(now)),
    })
    .on_conflict(
        OnConflict::columns([
            auth_identity::Column::Provider,
            auth_identity::Column::Subject,
        ])
        .update_column(auth_identity::Column::LastUsedAt)
        .action_and_where(auth_identity::Column::UserId.eq(user_id))
        .to_owned(),
    )
    .exec_without_returning(db)
    .await?;
    let identity = auth_identity::Entity::find()
        .filter(auth_identity::Column::Provider.eq(provider))
        .filter(auth_identity::Column::Subject.eq(subject))
        .one(db)
        .await?;
    Ok(identity.filter(|i| i.user_id == user_id))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct Me {
    id: Uuid,
    email: String,
    display_name: Option<String>,
    roles: Vec<String>,
    identities: Vec<IdentityView>,
}

#[derive(Serialize)]
struct IdentityView {
    kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    label: Option<String>,
}

/// Every signed in user is a learner; campus wide grants that hold add
/// their roles, in a fixed order.
const ROLE_ORDER: [&str; 4] = ["learner", "ta", "instructor", "admin"];

pub(crate) async fn describe(
    db: &impl ConnectionTrait,
    user: app_user::Model,
) -> Result<Me, DbErr> {
    let granted: Vec<String> = user_role::Entity::find()
        .filter(user_role::Column::UserId.eq(user.id))
        .filter(user_role::Column::RevokedAt.is_null())
        .filter(user_role::Column::CourseSlug.is_null())
        .all(db)
        .await?
        .into_iter()
        .map(|r| r.role)
        .collect();
    let roles = ROLE_ORDER
        .iter()
        .filter(|r| **r == "learner" || granted.iter().any(|g| g == *r))
        .map(|r| String::from(*r))
        .collect();
    let identities = auth_identity::Entity::find()
        .filter(auth_identity::Column::UserId.eq(user.id))
        .order_by_asc(auth_identity::Column::CreatedAt)
        .order_by_asc(auth_identity::Column::Id)
        .all(db)
        .await?;
    let ids: Vec<Uuid> = identities.iter().map(|i| i.id).collect();
    let labels = passkey_credential::Entity::find()
        .filter(passkey_credential::Column::IdentityId.is_in(ids))
        .all(db)
        .await?;
    let identities = identities
        .into_iter()
        .map(|i| IdentityView {
            label: labels
                .iter()
                .find(|p| p.identity_id == i.id)
                .map(|p| p.label.clone()),
            kind: i.provider,
        })
        .collect();
    Ok(Me {
        id: user.id,
        email: user.email,
        display_name: user.display_name,
        roles,
        identities,
    })
}

/// GET /api/me: the signed in user, or 401.
pub(crate) async fn me(State(s): State<AuthState>, jar: CookieJar) -> Response {
    let current = match session::current(&s.db, &jar).await {
        Ok(Some(c)) => c,
        Ok(None) => return error(StatusCode::UNAUTHORIZED, "signed_out"),
        Err(e) => return internal(e),
    };
    match describe(&s.db, current.user).await {
        Ok(me) => Json(me).into_response(),
        Err(e) => internal(e),
    }
}
