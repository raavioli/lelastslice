//! Server side sessions. The browser holds a random 32 byte token in the
//! `HttpOnly` `lls_session` cookie; the database holds its SHA-256, the user
//! and the expiry. A sign in always replaces the session the browser came
//! with (rotation), and logout deletes the row.

use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse as _, Response};
use axum_extra::extract::cookie::{Cookie, CookieJar};
use chrono::{Duration, Utc};
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{ConnectionTrait, Set};
use uuid::Uuid;

use super::{Auth, AuthState, SESSION_COOKIE, SESSION_DAYS, internal, random_token, sha256};
use crate::entities::{app_user, session};

/// The signed in user of a request, and which session says so.
pub(crate) struct Current {
    pub session_id: Uuid,
    pub user: app_user::Model,
}

/// The live session the browser's cookie names, if any: not expired, and
/// its user not deleted.
pub(crate) async fn current(
    db: &impl ConnectionTrait,
    jar: &CookieJar,
) -> Result<Option<Current>, DbErr> {
    let Some(cookie) = jar.get(SESSION_COOKIE) else {
        return Ok(None);
    };
    let Some(s) = session::Entity::find()
        .filter(session::Column::TokenHash.eq(sha256(cookie.value())))
        .filter(session::Column::ExpiresAt.gt(Utc::now()))
        .one(db)
        .await?
    else {
        return Ok(None);
    };
    let user = app_user::Entity::find_by_id(s.user_id)
        .filter(app_user::Column::DeletedAt.is_null())
        .one(db)
        .await?;
    Ok(user.map(|user| Current {
        session_id: s.id,
        user,
    }))
}

/// Sign `user_id` in: delete the session the browser came with, if any,
/// store a new one and set its cookie.
pub(crate) async fn start(
    db: &impl ConnectionTrait,
    auth: &Auth,
    jar: CookieJar,
    user_id: Uuid,
) -> Result<CookieJar, DbErr> {
    if let Some(old) = jar.get(SESSION_COOKIE) {
        session::Entity::delete_many()
            .filter(session::Column::TokenHash.eq(sha256(old.value())))
            .exec(db)
            .await?;
    }
    let token = random_token();
    let now = Utc::now();
    session::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(user_id),
        token_hash: Set(sha256(&token)),
        created_at: Set(now),
        expires_at: Set(now + Duration::days(SESSION_DAYS)),
    }
    .insert(db)
    .await?;
    let mut cookie = auth.cookie(SESSION_COOKIE, token);
    cookie.set_http_only(true);
    cookie.set_max_age(cookie::time::Duration::days(SESSION_DAYS));
    Ok(jar.add(cookie))
}

/// POST /api/auth/logout: delete the server side session and clear the
/// cookie. 204 whether or not there was a session.
pub(crate) async fn logout(State(s): State<AuthState>, jar: CookieJar) -> Response {
    if let Some(c) = jar.get(SESSION_COOKIE)
        && let Err(e) = session::Entity::delete_many()
            .filter(session::Column::TokenHash.eq(sha256(c.value())))
            .exec(&s.db)
            .await
    {
        return internal(e);
    }
    let jar = jar.remove(Cookie::build(SESSION_COOKIE).path("/"));
    (jar, StatusCode::NO_CONTENT).into_response()
}
