//! Sign in by email magic link.
//!
//! POST /api/auth/magic-link answers 202 with the same body for every valid
//! address, known or not, and creates no user. When an invite list is set
//! (`INVITE_EMAILS`), an address off it gets that same answer and no mail, and
//! `verify` reads the list again when it spends a token. The email carries a link to
//! the web app's confirm page, `/registrar/confirm#token=...`, with a random
//! 32 byte token in the fragment, which browsers never send to a server, so
//! it stays out of proxy logs and Referer headers. The page POSTs the token
//! to /api/auth/magic-link/verify. Only its SHA-256 is stored, it expires in
//! 15 minutes, and one UPDATE ... RETURNING spends it, so it works once.
//! The first verified use creates the user. There is no GET verify: a mail
//! scanner that fetches the link reaches only the static page.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};

use axum::Json;
use axum::extract::{ConnectInfo, State};
use axum::http::request::Parts;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse as _, Response};
use axum_extra::extract::cookie::CookieJar;
use chrono::{Duration, Utc};
use sea_orm::Set;
use sea_orm::sea_query::Expr;
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, EntityTrait as _, QueryFilter as _};
use serde::Deserialize;
use uuid::Uuid;

use super::{
    Auth, AuthState, MAGIC_LINK_MINUTES, error, internal, random_token, session, sha256, users,
};
use crate::entities::magic_link_token;
use crate::mail::Email;

#[derive(Deserialize)]
pub(crate) struct LinkRequest {
    email: String,
}

/// The rate limit key for a client: the socket peer, or, when the peer is
/// one of `TRUSTED_PROXIES`, the rightmost X-Forwarded-For hop that is not
/// (see `proxy`). IPv6 addresses count by their /64, which one holder usually
/// has whole; IPv4 mapped addresses count as IPv4.
pub(crate) fn client_ip(auth: &Auth, headers: &HeaderMap, peer: Option<SocketAddr>) -> IpAddr {
    match client_addr(auth, headers, peer) {
        IpAddr::V6(v6) => match v6.to_ipv4_mapped() {
            Some(v4) => IpAddr::V4(v4),
            None => IpAddr::V6(Ipv6Addr::from(u128::from(v6) & (!0u128 << 64))),
        },
        v4 => v4,
    }
}

fn client_addr(auth: &Auth, headers: &HeaderMap, peer: Option<SocketAddr>) -> IpAddr {
    let peer = peer.map_or(IpAddr::V4(Ipv4Addr::UNSPECIFIED), |p| p.ip());
    super::proxy::forwarded_client(&auth.0.trusted_proxies, headers, peer)
}

pub(crate) async fn request(
    State(s): State<AuthState>,
    parts: Parts,
    Json(body): Json<LinkRequest>,
) -> Response {
    let Some(mailer) = s.auth.0.mailer.clone() else {
        return error(StatusCode::NOT_FOUND, "email_disabled");
    };
    let Some(email) = users::normalise_email(&body.email) else {
        return error(StatusCode::BAD_REQUEST, "email");
    };
    let peer = parts
        .extensions
        .get::<ConnectInfo<SocketAddr>>()
        .map(|c| c.0);
    let ip = client_ip(&s.auth, &parts.headers, peer);
    if s.auth.0.per_ip.check_key(&ip).is_err() || s.auth.0.per_email.check_key(&email).is_err() {
        return error(StatusCode::TOO_MANY_REQUESTS, "rate_limited");
    }
    // After the rate limits, so a flood is answered the same for every
    // address. An address off the list gets the very response a listed one
    // does, and no row and no mail.
    if s.auth
        .0
        .invite_list
        .as_ref()
        .is_some_and(|list| !list.contains(&email))
    {
        return accepted();
    }

    let token = random_token();
    let now = Utc::now();
    let row = magic_link_token::ActiveModel {
        id: Set(Uuid::new_v4()),
        token_hash: Set(sha256(&token)),
        email: Set(email.clone()),
        created_at: Set(now),
        expires_at: Set(now + Duration::minutes(MAGIC_LINK_MINUTES)),
        used_at: Set(None),
    };
    if let Err(e) = row.insert(&s.db).await {
        return internal(e);
    }
    let link = s
        .auth
        .site_url(&format!("/registrar/confirm#token={token}"));
    let message = Email {
        to: email,
        subject: "Your Le Last Slice sign in link".into(),
        body: format!(
            "Open this link to sign in to Le Last Slice:\n\n{link}\n\n\
             It works once, for {MAGIC_LINK_MINUTES} minutes. If you did not ask \
             for it, ignore this email.\n"
        ),
    };
    if let Err(e) = mailer.send(message).await {
        tracing::error!(error = %e, "magic link email not sent");
        return error(StatusCode::SERVICE_UNAVAILABLE, "mail");
    }
    accepted()
}

/// The one answer to a valid request, sent or not.
fn accepted() -> Response {
    (
        StatusCode::ACCEPTED,
        Json(serde_json::json!({ "status": "sent" })),
    )
        .into_response()
}

#[derive(Deserialize)]
pub(crate) struct VerifyRequest {
    token: Option<String>,
}

/// POST /api/auth/magic-link/verify `{"token": ...}`: the confirm page sends
/// the token from the link's fragment. 200 with the /api/me body and a new
/// session, or 400 `{"error":"link"}` for an unknown, expired or spent
/// token. Being a POST, it passes the CSRF and Origin guard first.
pub(crate) async fn verify(
    State(s): State<AuthState>,
    jar: CookieJar,
    Json(body): Json<VerifyRequest>,
) -> Response {
    let refused = || error(StatusCode::BAD_REQUEST, "link");
    let Some(token) = body.token.filter(|t| !t.is_empty()) else {
        return refused();
    };
    let now = Utc::now();
    let spent = magic_link_token::Entity::update_many()
        .col_expr(magic_link_token::Column::UsedAt, Expr::value(now))
        .filter(magic_link_token::Column::TokenHash.eq(sha256(&token)))
        .filter(magic_link_token::Column::UsedAt.is_null())
        .filter(magic_link_token::Column::ExpiresAt.gt(now))
        .exec_with_returning(&s.db)
        .await;
    let link = match spent {
        Ok(mut rows) if rows.len() == 1 => rows.remove(0),
        Ok(_) => return refused(),
        Err(e) => return internal(e),
    };
    // The list is read again when the token is spent: a link issued before
    // the list was turned on, or for an address taken off it since, makes no
    // user and no session. The token is spent either way.
    if !s.auth.may_sign_in(&link.email) {
        return refused();
    }
    let user = match users::find_or_create_by_email(&s.db, &link.email).await {
        Ok(Some(u)) => u,
        Ok(None) => return refused(),
        Err(e) => return internal(e),
    };
    if let Err(e) = users::link_identity(&s.db, user.id, "email", &user.email).await {
        return internal(e);
    }
    let jar = match session::start(&s.db, &s.auth, jar, user.id).await {
        Ok(jar) => jar,
        Err(e) => return internal(e),
    };
    match users::describe(&s.db, user).await {
        Ok(me) => (jar, Json(me)).into_response(),
        Err(e) => internal(e),
    }
}
