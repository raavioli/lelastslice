//! Passkeys (`WebAuthn`), through webauthn-rs.
//!
//! Registration needs a signed in session, and its challenge is bound to
//! that session. Login uses discoverable credentials: the authenticator
//! names the user, so the browser sends `{}` to start. Every challenge is
//! stored server side, named by an `HttpOnly` cookie, and deleted by the
//! finish request that takes it, so it works once.
//!
//! The start routes answer with the inner options object (what `WebAuthn`
//! calls `publicKey`), as @simplewebauthn/browser takes it. The finish
//! routes take the browser's response JSON as that library returns it
//! (`RegistrationResponseJSON`, `AuthenticationResponseJSON`), bare or wrapped
//! as `{"credential": ...}`, with an optional top level `label`.

use axum::Json;
use axum::extract::State;
use axum::http::StatusCode;
use axum::http::request::Parts;
use axum::response::{IntoResponse as _, Response};
use axum_extra::extract::cookie::{Cookie, CookieJar};
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use chrono::Duration;
use sea_orm::{ActiveModelTrait as _, Set, TransactionTrait as _};
use sea_orm::{ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use serde::de::DeserializeOwned;
use serde_json::Value;
use webauthn_rs::prelude::{
    DiscoverableAuthentication, Passkey, PasskeyRegistration, PublicKeyCredential,
    RegisterPublicKeyCredential,
};

use super::{AuthState, CHALLENGE_COOKIE, challenge, error, internal, session, users};
use crate::entities::{auth_identity, passkey_credential};

const REGISTER: &str = "passkey_register";
const LOGIN: &str = "passkey_login";
const CHALLENGE_MINUTES: i64 = 5;
const LABEL_MAX: usize = 64;

fn challenge_cookie(s: &AuthState, token: String) -> Cookie<'static> {
    let mut c = s.auth.cookie(CHALLENGE_COOKIE, token);
    c.set_http_only(true);
    c.set_path("/api/auth/passkey");
    c.set_max_age(cookie::time::Duration::minutes(CHALLENGE_MINUTES));
    c
}

fn clear_challenge(jar: CookieJar) -> CookieJar {
    jar.remove(Cookie::build(CHALLENGE_COOKIE).path("/api/auth/passkey"))
}

fn subject(cred_id: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(cred_id)
}

/// POST /api/auth/passkey/register/start (signed in): creation options.
pub(crate) async fn register_start(State(s): State<AuthState>, jar: CookieJar) -> Response {
    let current = match session::current(&s.db, &jar).await {
        Ok(Some(c)) => c,
        Ok(None) => return error(StatusCode::UNAUTHORIZED, "signed_out"),
        Err(e) => return internal(e),
    };
    let existing = match auth_identity::Entity::find()
        .filter(auth_identity::Column::UserId.eq(current.user.id))
        .filter(auth_identity::Column::Provider.eq("passkey"))
        .all(&s.db)
        .await
    {
        Ok(rows) => rows,
        Err(e) => return internal(e),
    };
    let exclude = existing
        .iter()
        .filter_map(|i| URL_SAFE_NO_PAD.decode(&i.subject).ok())
        .collect();
    let user = &current.user;
    let display = user.display_name.as_deref().unwrap_or(&user.email);
    let (options, state) = match s.auth.0.webauthn.start_passkey_registration(
        user.id,
        &user.email,
        display,
        Some(exclude),
    ) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    // Ask for a discoverable credential, so login needs no username.
    let mut options = match serde_json::to_value(&options) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    if let Some(sel) = options.pointer_mut("/publicKey/authenticatorSelection") {
        sel["residentKey"] = "required".into();
        sel["requireResidentKey"] = true.into();
    }
    let options = options
        .get_mut("publicKey")
        .map_or(Value::Null, Value::take);
    let state = match serde_json::to_value(&state) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    let token = match challenge::put(
        &s.db,
        REGISTER,
        Some(current.session_id),
        state,
        Duration::minutes(CHALLENGE_MINUTES),
    )
    .await
    {
        Ok(t) => t,
        Err(e) => return internal(e),
    };
    (jar.add(challenge_cookie(&s, token)), Json(options)).into_response()
}

/// A finish body: the browser's response JSON, bare or wrapped as
/// `{"credential": ...}`, and the optional top level `label`. None if the
/// credential does not parse.
fn finish_body<T: DeserializeOwned>(body: Value) -> Option<(T, Option<String>)> {
    let label = body.get("label").and_then(Value::as_str).map(str::to_owned);
    let credential = match body.get("credential") {
        Some(c) if c.is_object() => c.clone(),
        _ => body,
    };
    serde_json::from_value(credential).ok().map(|c| (c, label))
}

/// POST /api/auth/passkey/register/finish (signed in, same session as the
/// start): `RegistrationResponseJSON` plus an optional `label`; 201 with the
/// identity.
pub(crate) async fn register_finish(
    State(s): State<AuthState>,
    jar: CookieJar,
    Json(body): Json<Value>,
) -> Response {
    let Some((credential, label)) = finish_body::<RegisterPublicKeyCredential>(body) else {
        return error(StatusCode::BAD_REQUEST, "credential");
    };
    let current = match session::current(&s.db, &jar).await {
        Ok(Some(c)) => c,
        Ok(None) => return error(StatusCode::UNAUTHORIZED, "signed_out"),
        Err(e) => return internal(e),
    };
    let Some(token) = jar.get(CHALLENGE_COOKIE).map(|c| c.value().to_owned()) else {
        return error(StatusCode::BAD_REQUEST, "challenge");
    };
    let jar = clear_challenge(jar);
    let taken = match challenge::take(&s.db, &token, REGISTER).await {
        Ok(Some(c)) if c.session_id == Some(current.session_id) => c,
        Ok(_) => return (jar, error(StatusCode::BAD_REQUEST, "challenge")).into_response(),
        Err(e) => return internal(e),
    };
    let Ok(state) = serde_json::from_value::<PasskeyRegistration>(taken.state) else {
        return (jar, error(StatusCode::BAD_REQUEST, "challenge")).into_response();
    };
    let passkey = match s
        .auth
        .0
        .webauthn
        .finish_passkey_registration(&credential, &state)
    {
        Ok(p) => p,
        Err(e) => {
            tracing::info!(error = %e, "passkey registration refused");
            return (jar, error(StatusCode::BAD_REQUEST, "passkey")).into_response();
        }
    };
    let label: String = label
        .as_deref()
        .map(str::trim)
        .filter(|l| !l.is_empty())
        .unwrap_or("Passkey")
        .chars()
        .take(LABEL_MAX)
        .collect();
    let subject = subject(passkey.cred_id().as_ref());
    let stored = match serde_json::to_value(&passkey) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    let user_id = current.user.id;
    let label_out = label.clone();
    let saved =
        s.db.transaction::<_, bool, DbErr>(|tx| {
            Box::pin(async move {
                if auth_identity::Entity::find()
                    .filter(auth_identity::Column::Provider.eq("passkey"))
                    .filter(auth_identity::Column::Subject.eq(&subject))
                    .one(tx)
                    .await?
                    .is_some()
                {
                    return Ok(false);
                }
                let Some(identity) = users::link_identity(tx, user_id, "passkey", &subject).await?
                else {
                    return Ok(false);
                };
                passkey_credential::ActiveModel {
                    identity_id: Set(identity.id),
                    passkey: Set(stored),
                    label: Set(label),
                }
                .insert(tx)
                .await?;
                Ok(true)
            })
        })
        .await;
    match saved {
        Ok(true) => (
            StatusCode::CREATED,
            jar,
            Json(serde_json::json!({ "kind": "passkey", "label": label_out })),
        )
            .into_response(),
        Ok(false) => (jar, error(StatusCode::CONFLICT, "exists")).into_response(),
        Err(e) => internal(e),
    }
}

/// POST /api/auth/passkey/login/start: request options for a discoverable
/// credential.
pub(crate) async fn login_start(
    State(s): State<AuthState>,
    parts: Parts,
    jar: CookieJar,
) -> Response {
    if !s.auth.allow_passkey_start(&parts) {
        return error(StatusCode::TOO_MANY_REQUESTS, "rate_limited");
    }
    let (options, state) = match s.auth.0.webauthn.start_discoverable_authentication() {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    let state = match serde_json::to_value(&state) {
        Ok(v) => v,
        Err(e) => return internal(e),
    };
    let token = match challenge::put(
        &s.db,
        LOGIN,
        None,
        state,
        Duration::minutes(CHALLENGE_MINUTES),
    )
    .await
    {
        Ok(t) => t,
        Err(e) => return internal(e),
    };
    (
        jar.add(challenge_cookie(&s, token)),
        Json(options.public_key),
    )
        .into_response()
}

/// POST /api/auth/passkey/login/finish: `AuthenticationResponseJSON`; 200
/// with the user (as /api/me) and the session cookie.
pub(crate) async fn login_finish(
    State(s): State<AuthState>,
    jar: CookieJar,
    Json(body): Json<Value>,
) -> Response {
    let Some((credential, _)) = finish_body::<PublicKeyCredential>(body) else {
        return error(StatusCode::BAD_REQUEST, "credential");
    };
    let Some(token) = jar.get(CHALLENGE_COOKIE).map(|c| c.value().to_owned()) else {
        return error(StatusCode::BAD_REQUEST, "challenge");
    };
    let jar = clear_challenge(jar);
    let refused =
        |jar: CookieJar, code| (jar, error(StatusCode::BAD_REQUEST, code)).into_response();
    let taken = match challenge::take(&s.db, &token, LOGIN).await {
        Ok(Some(c)) => c,
        Ok(None) => return refused(jar, "challenge"),
        Err(e) => return internal(e),
    };
    let Ok(state) = serde_json::from_value::<DiscoverableAuthentication>(taken.state) else {
        return refused(jar, "challenge");
    };
    let webauthn = &s.auth.0.webauthn;
    let Ok((user_id, cred_id)) = webauthn.identify_discoverable_authentication(&credential) else {
        return refused(jar, "passkey");
    };
    let found = match users::user_by_identity(&s.db, "passkey", &subject(cred_id)).await {
        Ok(Some((identity, user))) if user.id == user_id => (identity, user),
        Ok(_) => return refused(jar, "passkey"),
        Err(e) => return internal(e),
    };
    let (identity, user) = found;
    let stored = match passkey_credential::Entity::find_by_id(identity.id)
        .one(&s.db)
        .await
    {
        Ok(Some(p)) => p,
        Ok(None) => return refused(jar, "passkey"),
        Err(e) => return internal(e),
    };
    let Ok(mut passkey) = serde_json::from_value::<Passkey>(stored.passkey.clone()) else {
        return internal("stored passkey does not parse");
    };
    let result = match webauthn.finish_discoverable_authentication_v2(&credential, state, &passkey)
    {
        Ok(r) => r,
        Err(e) => {
            tracing::info!(error = %e, "passkey login refused");
            return refused(jar, "passkey");
        }
    };
    // Read only now that the signature has checked out, so a forged
    // assertion is refused by the signature and says nothing about who is
    // invited. A user off the invite list gets no session, though the passkey
    // is theirs.
    if !s.auth.may_sign_in(&user.email) {
        tracing::info!("passkey login refused: not invited");
        return refused(jar, "passkey");
    }
    if passkey.update_credential(&result) == Some(true) {
        let updated = match serde_json::to_value(&passkey) {
            Ok(v) => v,
            Err(e) => return internal(e),
        };
        let mut row: passkey_credential::ActiveModel = stored.into();
        row.passkey = Set(updated);
        if let Err(e) = row.update(&s.db).await {
            return internal(e);
        }
    }
    if let Err(e) = users::link_identity(&s.db, user.id, "passkey", &identity.subject).await {
        return internal(e);
    }
    let jar = match session::start(&s.db, &s.auth, jar, user.id).await {
        Ok(j) => j,
        Err(e) => return internal(e),
    };
    match users::describe(&s.db, user).await {
        Ok(me) => (jar, Json(me)).into_response(),
        Err(e) => internal(e),
    }
}
