//! CSRF: double submit plus Origin, on every state changing request.
//!
//! Any request that is not GET, HEAD or OPTIONS must carry an `Origin`
//! header equal to the site origin AND an `X-CSRF-Token` header equal to the
//! readable `lls_csrf` cookie; otherwise it is refused with 403 before any
//! handler runs. Two exceptions carry neither header because another
//! server sends them: Apple's sign in callback, a cross site form POST
//! from appleid.apple.com, protected by the `OpenID` Connect state, nonce and
//! PKCE checks instead; and POSTs to payment provider webhooks under
//! [`WEBHOOK_PREFIX`], protected by the provider's signature, which
//! `crate::payments` checks before reading the body.
//!
//! A response to a request that brought no `lls_csrf` cookie sets one.

use axum::extract::{Request, State};
use axum::http::{HeaderValue, Method, StatusCode, header};
use axum::middleware::Next;
use axum::response::Response;
use axum_extra::extract::cookie::CookieJar;

use super::{Auth, CSRF_COOKIE, error, random_token, same_secret};

use crate::payments::WEBHOOK_PREFIX;

const EXEMPT: &[(Method, &str)] = &[(Method::POST, "/api/auth/oauth/apple/callback")];

pub(crate) async fn guard(State(auth): State<Auth>, req: Request, next: Next) -> Response {
    let jar = CookieJar::from_headers(req.headers());
    let cookie = jar
        .get(CSRF_COOKIE)
        .map(|c| c.value().to_owned())
        .filter(|v| !v.is_empty());
    let safe = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    let exempt = EXEMPT
        .iter()
        .any(|(m, p)| m == req.method() && *p == req.uri().path())
        || (req.method() == Method::POST && req.uri().path().starts_with(WEBHOOK_PREFIX));
    if !safe && !exempt {
        let origin_ok = req
            .headers()
            .get(header::ORIGIN)
            .is_some_and(|o| o.as_bytes() == auth.0.origin.as_bytes());
        let token_ok = match (&cookie, req.headers().get("x-csrf-token")) {
            (Some(c), Some(h)) => h.to_str().is_ok_and(|h| same_secret(c, h)),
            _ => false,
        };
        if !(origin_ok && token_ok) {
            return error(StatusCode::FORBIDDEN, "csrf");
        }
    }
    let mut res = next.run(req).await;
    if cookie.is_none() {
        let set = auth.cookie(CSRF_COOKIE, random_token()).to_string();
        if let Ok(v) = HeaderValue::from_str(&set) {
            res.headers_mut().append(header::SET_COOKIE, v);
        }
    }
    res
}
