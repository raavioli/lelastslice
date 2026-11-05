//! HTTP: the provider webhook, the admin endpoints for products, prices and
//! grants, and the learner's own entitlements (docs/specs/payments.md,
//! Endpoints). Admin routes need a campus wide admin role that holds;
//! their mutations pass the CSRF and Origin guard like every other.

#![expect(
    clippy::result_large_err,
    reason = "the helpers' error is the finished HTTP response, returned once per request; boxing it would buy nothing"
)]

use axum::body::Bytes;
use axum::extract::rejection::{JsonRejection, PathRejection};
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse as _, Response};
use axum::routing::{get, patch, post};
use axum::{Json, Router};
use axum_extra::extract::cookie::CookieJar;
use chrono::{DateTime, Utc};
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{DatabaseConnection, PaginatorTrait as _, QueryOrder as _, Set};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

use super::provider::WebhookError;
use super::service::{self, Outcome};
use super::{Payments, access};
use crate::auth::session;
use crate::entities::{app_user, course, entitlement, price, product, user_role};

#[derive(Clone)]
struct PaymentsState {
    db: DatabaseConnection,
    payments: Payments,
}

pub(super) fn routes(db: DatabaseConnection, payments: Payments) -> Router {
    Router::new()
        .route("/api/payments/webhook/{provider}", post(webhook))
        .route("/api/me/entitlements", get(my_entitlements))
        .route(
            "/api/admin/products",
            get(list_products).post(create_product),
        )
        .route("/api/admin/products/{id}", patch(update_product))
        .route("/api/admin/products/{id}/prices", post(create_price))
        .route("/api/admin/prices/{id}", patch(update_price))
        .route("/api/admin/grants", post(grant))
        .with_state(PaymentsState { db, payments })
}

fn error(status: StatusCode, code: &str) -> Response {
    (status, Json(serde_json::json!({ "error": code }))).into_response()
}

/// 422 naming the field that is wrong.
fn invalid(field: &str) -> Response {
    error(StatusCode::UNPROCESSABLE_ENTITY, field)
}

fn internal(e: impl std::fmt::Display) -> Response {
    tracing::error!(error = %e, "payments request failed");
    error(StatusCode::INTERNAL_SERVER_ERROR, "internal")
}

// ---------------------------------------------------------------------------
// The webhook.

async fn webhook(
    State(s): State<PaymentsState>,
    Path(name): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Response {
    let Some(provider) = s.payments.get(&name) else {
        return error(StatusCode::NOT_FOUND, "provider");
    };
    let event = match provider.verify_webhook(&headers, &body).await {
        Ok(event) => event,
        Err(WebhookError::Signature) => return error(StatusCode::BAD_REQUEST, "signature"),
        Err(WebhookError::Malformed(why)) => {
            tracing::warn!(provider = %name, %why, "malformed webhook event");
            return error(StatusCode::BAD_REQUEST, "malformed");
        }
    };
    let status = |word: &str| Json(serde_json::json!({ "status": word })).into_response();
    match service::receive(&s.db, provider.name(), &event).await {
        Ok(Outcome::Applied) => status("applied"),
        Ok(Outcome::Ignored) => status("ignored"),
        Ok(Outcome::Duplicate) => status("duplicate"),
        Ok(Outcome::NotApplied(reason)) => {
            tracing::warn!(provider = %name, event_id = %event.event_id, %reason,
                "webhook event not applied; a redelivery retries it");
            error(StatusCode::CONFLICT, "not_applied")
        }
        Err(e) => internal(e),
    }
}

// ---------------------------------------------------------------------------
// Who is asking.

async fn signed_in(db: &DatabaseConnection, jar: &CookieJar) -> Result<app_user::Model, Response> {
    match session::current(db, jar).await {
        Ok(Some(c)) => Ok(c.user),
        Ok(None) => Err(error(StatusCode::UNAUTHORIZED, "signed_out")),
        Err(e) => Err(internal(e)),
    }
}

/// The signed in user's id if they hold a campus wide admin role.
async fn admin(db: &DatabaseConnection, jar: &CookieJar) -> Result<Uuid, Response> {
    let user = signed_in(db, jar).await?;
    let holds = user_role::Entity::find()
        .filter(user_role::Column::UserId.eq(user.id))
        .filter(user_role::Column::Role.eq("admin"))
        .filter(user_role::Column::CourseSlug.is_null())
        .filter(user_role::Column::RevokedAt.is_null())
        .count(db)
        .await
        .map_err(internal)?;
    if holds == 0 {
        return Err(error(StatusCode::FORBIDDEN, "forbidden"));
    }
    Ok(user.id)
}

/// Authorise first, so a caller who may not act learns nothing from how
/// their path or body is read; handlers take both as `Result`s.
macro_rules! admin_or_return {
    ($s:expr, $jar:expr) => {
        match admin(&$s.db, &$jar).await {
            Ok(id) => id,
            Err(r) => return r,
        }
    };
}

macro_rules! body_or_return {
    ($body:expr) => {
        match $body {
            Ok(Json(b)) => b,
            Err(_) => return error(StatusCode::BAD_REQUEST, "body"),
        }
    };
}

async fn course_exists(db: &DatabaseConnection, slug: &str) -> Result<bool, Response> {
    course::Entity::find_by_id(slug.to_owned())
        .count(db)
        .await
        .map(|n| n > 0)
        .map_err(internal)
}

// ---------------------------------------------------------------------------
// Views.

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProductView {
    id: Uuid,
    kind: String,
    course_slug: Option<String>,
    name: String,
    active: bool,
    provider_product_id: Option<String>,
    prices: Vec<PriceView>,
}

impl ProductView {
    fn new(p: product::Model, prices: Vec<price::Model>) -> Self {
        Self {
            id: p.id,
            kind: p.kind,
            course_slug: p.course_slug,
            name: p.name,
            active: p.active,
            provider_product_id: p.provider_product_id,
            prices: prices.into_iter().map(PriceView::from).collect(),
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PriceView {
    id: Uuid,
    currency: String,
    amount_minor: i64,
    interval: Option<String>,
    active: bool,
    provider_price_id: Option<String>,
}

impl From<price::Model> for PriceView {
    fn from(p: price::Model) -> Self {
        Self {
            id: p.id,
            currency: p.currency,
            amount_minor: p.amount_minor,
            interval: p.interval,
            active: p.active,
            provider_price_id: p.provider_price_id,
        }
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct EntitlementView {
    id: Uuid,
    scope: String,
    course_slug: Option<String>,
    source: String,
    valid_from: DateTime<Utc>,
    valid_until: Option<DateTime<Utc>>,
}

impl From<entitlement::Model> for EntitlementView {
    fn from(e: entitlement::Model) -> Self {
        Self {
            id: e.id,
            scope: e.scope,
            course_slug: e.course_slug,
            source: e.source,
            valid_from: e.valid_from,
            valid_until: e.valid_until,
        }
    }
}

// ---------------------------------------------------------------------------
// The learner's own.

async fn my_entitlements(State(s): State<PaymentsState>, jar: CookieJar) -> Response {
    let user = match signed_in(&s.db, &jar).await {
        Ok(u) => u,
        Err(r) => return r,
    };
    match access::current(&s.db, user.id, Utc::now()).await {
        Ok(list) => Json(
            list.into_iter()
                .map(EntitlementView::from)
                .collect::<Vec<_>>(),
        )
        .into_response(),
        Err(e) => internal(e),
    }
}

// ---------------------------------------------------------------------------
// Products and prices.

async fn product_view(db: &DatabaseConnection, p: product::Model) -> Result<ProductView, DbErr> {
    let prices = price::Entity::find()
        .filter(price::Column::ProductId.eq(p.id))
        .order_by_asc(price::Column::Currency)
        .order_by_asc(price::Column::AmountMinor)
        .order_by_asc(price::Column::Id)
        .all(db)
        .await?;
    Ok(ProductView::new(p, prices))
}

async fn list_products(State(s): State<PaymentsState>, jar: CookieJar) -> Response {
    admin_or_return!(s, jar);
    let run = async {
        let products = product::Entity::find()
            .order_by_asc(product::Column::Kind)
            .order_by_asc(product::Column::Name)
            .order_by_asc(product::Column::Id)
            .all(&s.db)
            .await?;
        let mut out = Vec::with_capacity(products.len());
        for p in products {
            out.push(product_view(&s.db, p).await?);
        }
        Ok::<_, DbErr>(out)
    };
    match run.await {
        Ok(list) => Json(list).into_response(),
        Err(e) => internal(e),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct NewProduct {
    kind: String,
    course_slug: Option<String>,
    name: String,
    provider_product_id: Option<String>,
}

async fn create_product(
    State(s): State<PaymentsState>,
    jar: CookieJar,
    body: Result<Json<NewProduct>, JsonRejection>,
) -> Response {
    admin_or_return!(s, jar);
    let b = body_or_return!(body);
    let name = b.name.trim();
    if name.is_empty() {
        return invalid("name");
    }
    match (b.kind.as_str(), b.course_slug.as_deref()) {
        ("course", Some(slug)) => match course_exists(&s.db, slug).await {
            Ok(true) => {}
            Ok(false) => return invalid("courseSlug"),
            Err(r) => return r,
        },
        ("course", None) | ("subscription", Some(_)) => return invalid("courseSlug"),
        ("subscription", None) => {}
        _ => return invalid("kind"),
    }
    let row = product::ActiveModel {
        id: Set(Uuid::new_v4()),
        kind: Set(b.kind),
        course_slug: Set(b.course_slug),
        name: Set(name.to_owned()),
        active: Set(true),
        provider_product_id: Set(b.provider_product_id),
    };
    match row.insert(&s.db).await {
        Ok(p) => (StatusCode::CREATED, Json(ProductView::new(p, vec![]))).into_response(),
        Err(e) => internal(e),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct ProductChange {
    name: Option<String>,
    active: Option<bool>,
}

async fn update_product(
    State(s): State<PaymentsState>,
    jar: CookieJar,
    id: Result<Path<Uuid>, PathRejection>,
    body: Result<Json<ProductChange>, JsonRejection>,
) -> Response {
    admin_or_return!(s, jar);
    let Ok(Path(id)) = id else {
        return error(StatusCode::NOT_FOUND, "product");
    };
    let b = body_or_return!(body);
    let p = match product::Entity::find_by_id(id).one(&s.db).await {
        Ok(Some(p)) => p,
        Ok(None) => return error(StatusCode::NOT_FOUND, "product"),
        Err(e) => return internal(e),
    };
    let mut row: product::ActiveModel = p.into();
    if let Some(name) = b.name {
        let name = name.trim();
        if name.is_empty() {
            return invalid("name");
        }
        row.name = Set(name.to_owned());
    }
    if let Some(active) = b.active {
        row.active = Set(active);
    }
    let run = async {
        let p = row.update(&s.db).await?;
        product_view(&s.db, p).await
    };
    match run.await {
        Ok(v) => Json(v).into_response(),
        Err(e) => internal(e),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct NewPrice {
    currency: String,
    /// Smallest currency unit; a JSON number with a fraction is refused.
    amount_minor: i64,
    interval: Option<String>,
    provider_price_id: Option<String>,
}

async fn create_price(
    State(s): State<PaymentsState>,
    jar: CookieJar,
    product_id: Result<Path<Uuid>, PathRejection>,
    body: Result<Json<NewPrice>, JsonRejection>,
) -> Response {
    admin_or_return!(s, jar);
    let Ok(Path(product_id)) = product_id else {
        return error(StatusCode::NOT_FOUND, "product");
    };
    let b = body_or_return!(body);
    let p = match product::Entity::find_by_id(product_id).one(&s.db).await {
        Ok(Some(p)) => p,
        Ok(None) => return error(StatusCode::NOT_FOUND, "product"),
        Err(e) => return internal(e),
    };
    if !(b.currency.len() == 3 && b.currency.bytes().all(|c| c.is_ascii_uppercase())) {
        return invalid("currency");
    }
    if b.amount_minor < 0 {
        return invalid("amountMinor");
    }
    // A course is bought once; a plan renews monthly or yearly.
    let interval_ok = matches!(
        (p.kind.as_str(), b.interval.as_deref()),
        ("course", None) | ("subscription", Some("month" | "year"))
    );
    if !interval_ok {
        return invalid("interval");
    }
    let row = price::ActiveModel {
        id: Set(Uuid::new_v4()),
        product_id: Set(p.id),
        currency: Set(b.currency),
        amount_minor: Set(b.amount_minor),
        interval: Set(b.interval),
        active: Set(true),
        provider_price_id: Set(b.provider_price_id),
    };
    match row.insert(&s.db).await {
        Ok(p) => (StatusCode::CREATED, Json(PriceView::from(p))).into_response(),
        Err(e) => internal(e),
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct PriceChange {
    active: bool,
}

async fn update_price(
    State(s): State<PaymentsState>,
    jar: CookieJar,
    id: Result<Path<Uuid>, PathRejection>,
    body: Result<Json<PriceChange>, JsonRejection>,
) -> Response {
    admin_or_return!(s, jar);
    let Ok(Path(id)) = id else {
        return error(StatusCode::NOT_FOUND, "price");
    };
    let b = body_or_return!(body);
    let p = match price::Entity::find_by_id(id).one(&s.db).await {
        Ok(Some(p)) => p,
        Ok(None) => return error(StatusCode::NOT_FOUND, "price"),
        Err(e) => return internal(e),
    };
    let mut row: price::ActiveModel = p.into();
    row.active = Set(b.active);
    match row.update(&s.db).await {
        Ok(p) => Json(PriceView::from(p)).into_response(),
        Err(e) => internal(e),
    }
}

// ---------------------------------------------------------------------------
// Grants.

#[derive(Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct NewGrant {
    user_id: Uuid,
    scope: String,
    course_slug: Option<String>,
    valid_until: Option<DateTime<Utc>>,
}

async fn grant(
    State(s): State<PaymentsState>,
    jar: CookieJar,
    body: Result<Json<NewGrant>, JsonRejection>,
) -> Response {
    let admin_id = admin_or_return!(s, jar);
    let b = body_or_return!(body);
    let now = Utc::now();
    match app_user::Entity::find_by_id(b.user_id)
        .filter(app_user::Column::DeletedAt.is_null())
        .count(&s.db)
        .await
    {
        Ok(0) => return invalid("userId"),
        Ok(_) => {}
        Err(e) => return internal(e),
    }
    match (b.scope.as_str(), b.course_slug.as_deref()) {
        ("course", Some(slug)) => match course_exists(&s.db, slug).await {
            Ok(true) => {}
            Ok(false) => return invalid("courseSlug"),
            Err(r) => return r,
        },
        ("course", None) | ("campus", Some(_)) => return invalid("courseSlug"),
        ("campus", None) => {}
        _ => return invalid("scope"),
    }
    if b.valid_until.is_some_and(|u| u <= now) {
        return invalid("validUntil");
    }
    let row = entitlement::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(b.user_id),
        scope: Set(b.scope),
        course_slug: Set(b.course_slug),
        source: Set("grant".into()),
        purchase_id: Set(None),
        purchase_line: Set(None),
        subscription_id: Set(None),
        granted_by: Set(Some(admin_id)),
        valid_from: Set(now),
        valid_until: Set(b.valid_until),
        revoked_at: Set(None),
        revoke_reason: Set(None),
    };
    match row.insert(&s.db).await {
        Ok(e) => (StatusCode::CREATED, Json(EntitlementView::from(e))).into_response(),
        Err(e) => internal(e),
    }
}
