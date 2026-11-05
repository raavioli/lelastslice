//! Shared by the payments tests: the app with the fake provider, signed
//! webhook requests, and a shop of two courses and a campus plan.
//!
//! The signature is computed here with the hmac crate directly, not with
//! the server's own code, so a fault in the server's check cannot hide in
//! a matching fault in the test.

#![expect(
    dead_code,
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "shared test helpers: each test crate uses a subset of them, and a failed unwrap or index is the test failing"
)]

use std::sync::Arc;

use axum::body::Body;
use axum::http::{Method, Request};
use chrono::{DateTime, Utc};
use hmac::{Hmac, KeyInit as _, Mac as _};
use lelastslice_server::auth::Auth;
use lelastslice_server::mail::Mailer;
use lelastslice_server::payments::Payments;
use lelastslice_server::payments::fake::FakeProvider;
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};
use serde_json::{Value, json};
use sha2::Sha256;
use uuid::Uuid;

use crate::common::{Client, Harness, MemoryMailer, Resp, TestDb, test_config};

pub(crate) const SECRET: &[u8] = b"whsec_fake_test_secret";
pub(crate) const WEBHOOK: &str = "/api/payments/webhook/fake";

/// The app with the fake provider on, keyed by [`SECRET`].
pub(crate) async fn harness() -> Harness {
    let db = TestDb::migrated().await;
    let mailer = Arc::new(MemoryMailer::default());
    let dyn_mailer: Arc<dyn Mailer> = mailer.clone();
    let payments = Payments::default().with(Arc::new(FakeProvider::new(SECRET.to_vec())));
    let router = lelastslice_server::app_with_payments(
        db.conn.clone(),
        Auth::new(test_config(), Some(dyn_mailer)).unwrap(),
        payments,
    );
    Harness { db, mailer, router }
}

fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}

/// The fake's signature header for `body` signed at unix time `t`.
pub(crate) fn signature(secret: &[u8], t: i64, body: &[u8]) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret).unwrap();
    mac.update(format!("{t}.").as_bytes());
    mac.update(body);
    format!("t={t},v1={}", hex(&mac.finalize().into_bytes()))
}

/// POST raw bytes to a webhook path with the given signature header, as a
/// provider's server would: no cookies, no Origin, no CSRF header.
pub(crate) async fn post_raw(path: &str, h: &Harness, sig: Option<String>, body: Vec<u8>) -> Resp {
    let mut c = h.client();
    let mut b = Request::builder()
        .method(Method::POST)
        .uri(path)
        .header("content-type", "application/json");
    if let Some(s) = sig {
        b = b.header("fake-signature", s);
    }
    c.send(b.body(Body::from(body)).unwrap()).await
}

/// POST `event`, correctly signed now.
pub(crate) async fn deliver(h: &Harness, event: &Value) -> Resp {
    let body = event.to_string().into_bytes();
    let sig = signature(SECRET, Utc::now().timestamp(), &body);
    post_raw(WEBHOOK, h, Some(sig), body).await
}

/// Deliver and require 200 with the given status word.
pub(crate) async fn deliver_ok(h: &Harness, event: &Value, want: &str) {
    let r = deliver(h, event).await;
    assert_eq!(
        (r.status.as_u16(), r.json()["status"].clone()),
        (200, json!(want)),
        "{}",
        String::from_utf8_lossy(&r.body)
    );
}

pub(crate) fn event(id: &str, kind: &str, at: DateTime<Utc>, data: Value) -> Value {
    json!({ "id": id, "type": kind, "occurredAt": at.to_rfc3339(), "data": data })
}

pub(crate) struct Shop {
    pub user: Uuid,
    pub course_a: Uuid,
    pub course_b: Uuid,
    pub plan_monthly: Uuid,
}

pub(crate) const COURSE_A: &str = "course-a";
pub(crate) const COURSE_B: &str = "course-b";
pub(crate) const COURSE_C: &str = "course-c";

/// Three courses in one school, a product and USD price for courses A and
/// B, a monthly campus plan, and one learner.
pub(crate) async fn shop(db: &DatabaseConnection) -> Shop {
    let s = Shop {
        user: Uuid::new_v4(),
        course_a: Uuid::new_v4(),
        course_b: Uuid::new_v4(),
        plan_monthly: Uuid::new_v4(),
    };
    let (pa, pb, pp) = (Uuid::new_v4(), Uuid::new_v4(), Uuid::new_v4());
    db.execute_unprepared(&format!(
        "INSERT INTO schools (slug, title, position) VALUES ('s', 'S', 0);
         INSERT INTO courses (slug, title, school_slug, format_version, position) VALUES
           ('{COURSE_A}', 'A', 's', 1, 0), ('{COURSE_B}', 'B', 's', 1, 1), ('{COURSE_C}', 'C', 's', 1, 2);
         INSERT INTO app_user (id, email) VALUES ('{}', 'learner@example.com');
         INSERT INTO product (id, kind, course_slug, name, active) VALUES
           ('{pa}', 'course', '{COURSE_A}', 'A', true), ('{pb}', 'course', '{COURSE_B}', 'B', true),
           ('{pp}', 'subscription', NULL, 'Campus', true);
         INSERT INTO price (id, product_id, currency, amount_minor, \"interval\", active) VALUES
           ('{}', '{pa}', 'USD', 4900, NULL, true), ('{}', '{pb}', 'USD', 2500, NULL, true),
           ('{}', '{pp}', 'USD', 1500, 'month', true);",
        s.user, s.course_a, s.course_b, s.plan_monthly
    ))
    .await
    .unwrap();
    s
}

/// `purchase.paid` data for `items` (price, amount), paid by `payment`.
pub(crate) fn paid(user: Uuid, items: &[(Uuid, i64)], payment: &str) -> Value {
    let total: i64 = items.iter().map(|(_, a)| a).sum();
    json!({
        "userId": user,
        "customerId": "cus_1",
        "checkoutId": format!("cs_{payment}"),
        "items": items.iter().map(|(p, a)| json!({"priceId": p, "amountMinor": a})).collect::<Vec<_>>(),
        "payment": {"id": payment, "amountMinor": total, "currency": "USD"},
    })
}

/// `subscription.updated` data. `payment` is (id, failure reason).
pub(crate) fn sub(
    shop: &Shop,
    id: &str,
    status: &str,
    start: DateTime<Utc>,
    end: DateTime<Utc>,
    cancel_at_period_end: bool,
    payment: Option<(&str, Option<&str>)>,
) -> Value {
    let mut v = json!({
        "id": id,
        "userId": shop.user,
        "customerId": "cus_1",
        "priceId": shop.plan_monthly,
        "status": status,
        "currentPeriodStart": start.to_rfc3339(),
        "currentPeriodEnd": end.to_rfc3339(),
        "cancelAtPeriodEnd": cancel_at_period_end,
    });
    if let Some((pid, failure)) = payment {
        v["payment"] =
            json!({"id": pid, "amountMinor": 1500, "currency": "USD", "failureReason": failure});
    }
    v
}

/// How many rows `table` holds.
pub(crate) async fn count(db: &DatabaseConnection, table: &str) -> i64 {
    db.query_one_raw(Statement::from_string(
        db.get_database_backend(),
        format!("SELECT count(*)::bigint AS n FROM {table}"),
    ))
    .await
    .unwrap()
    .unwrap()
    .try_get("", "n")
    .unwrap()
}

/// A signed in browser for a new learner, and their user id.
pub(crate) async fn learner(h: &Harness, email: &str) -> (Client, Uuid) {
    let mut c = h.signed_in(email).await;
    let id = c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .parse()
        .unwrap();
    (c, id)
}
