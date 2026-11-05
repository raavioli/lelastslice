//! The fake payment provider, for tests and local runs. It goes through
//! the same port, signature check included, that a real adapter will.
//!
//! Header `Fake-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256>`, where
//! the MAC is over `"<t>." + raw body` with the shared secret, and `t` must
//! be within [`TOLERANCE_SECONDS`] of now, so a captured request cannot be
//! replayed later. The body is JSON: `{"id", "type", "occurredAt",
//! "data"}`; the types it understands are `purchase.paid`,
//! `subscription.updated`, `refund.created` and `dispute.opened`, and any
//! other type is passed on as [`Change::Ignored`].

use axum::http::HeaderMap;
use chrono::{DateTime, Utc};
use hmac::{Hmac, KeyInit as _, Mac as _};
use serde::Deserialize;
use serde::de::DeserializeOwned;
use sha2::Sha256;
use uuid::Uuid;

use super::provider::{
    BoxFuture, CancelReason, Change, Charge, Dispute, PaidItem, PaymentProvider, ProviderEvent,
    PurchasePaid, Refund, RefundReason, SubscriptionState, SubscriptionStatus, WebhookError,
};

/// The fake provider's name, used in the `provider` columns and the webhook path.
pub const NAME: &str = "fake";
/// Header that carries the fake signature.
pub const SIGNATURE_HEADER: &str = "fake-signature";
/// How far the signed timestamp may differ from now, in seconds, before the event is stale.
pub const TOLERANCE_SECONDS: i64 = 300;

/// The fake provider. Its `Debug` output redacts the signing secret.
pub struct FakeProvider {
    secret: Vec<u8>,
}

impl std::fmt::Debug for FakeProvider {
    /// Never prints the secret.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("FakeProvider")
            .field("secret", &"<redacted>")
            .finish()
    }
}

impl FakeProvider {
    /// Make a provider that signs and verifies with `secret`, of any length.
    /// `Payments::from_lookup` enforces the [`super::FAKE_SECRET_MIN_BYTES`] minimum.
    pub fn new(secret: Vec<u8>) -> Self {
        Self { secret }
    }

    /// Check the signature header against `body` at time `now`.
    fn check(&self, headers: &HeaderMap, body: &[u8], now: i64) -> Result<(), WebhookError> {
        let header = headers
            .get(SIGNATURE_HEADER)
            .and_then(|v| v.to_str().ok())
            .ok_or(WebhookError::Signature)?;
        let (mut t, mut v1) = (None, None);
        for part in header.split(',') {
            match part.trim().split_once('=') {
                Some(("t", v)) => t = v.parse::<i64>().ok(),
                Some(("v1", v)) => v1 = from_hex(v),
                _ => {}
            }
        }
        let (Some(t), Some(v1)) = (t, v1) else {
            return Err(WebhookError::Signature);
        };
        if now.abs_diff(t) > TOLERANCE_SECONDS.unsigned_abs() {
            return Err(WebhookError::Signature);
        }
        let mut mac =
            Hmac::<Sha256>::new_from_slice(&self.secret).map_err(|_| WebhookError::Signature)?;
        mac.update(format!("{t}.").as_bytes());
        mac.update(body);
        // verify_slice compares in constant time.
        mac.verify_slice(&v1).map_err(|_| WebhookError::Signature)
    }
}

/// Strict hex: digits and letters only (`from_str_radix` alone takes a `+`).
fn from_hex(s: &str) -> Option<Vec<u8>> {
    if !s.len().is_multiple_of(2) || !s.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    (0..s.len())
        .step_by(2)
        .map(|i| u8::from_str_radix(s.get(i..i + 2)?, 16).ok())
        .collect()
}

impl PaymentProvider for FakeProvider {
    fn name(&self) -> &str {
        NAME
    }

    fn verify_webhook<'a>(
        &'a self,
        headers: &'a HeaderMap,
        body: &'a [u8],
    ) -> BoxFuture<'a, Result<ProviderEvent, WebhookError>> {
        Box::pin(async move {
            self.check(headers, body, Utc::now().timestamp())?;
            parse(body)
        })
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Envelope {
    id: String,
    #[serde(rename = "type")]
    kind: String,
    occurred_at: DateTime<Utc>,
    data: serde_json::Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireCharge {
    id: String,
    amount_minor: i64,
    currency: String,
    failure_reason: Option<String>,
}

impl From<WireCharge> for Charge {
    fn from(c: WireCharge) -> Self {
        Self {
            provider_payment_id: c.id,
            amount_minor: c.amount_minor,
            currency: c.currency,
            failure_reason: c.failure_reason,
        }
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireItem {
    price_id: Uuid,
    amount_minor: i64,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WirePurchase {
    user_id: Uuid,
    customer_id: Option<String>,
    checkout_id: Option<String>,
    items: Vec<WireItem>,
    payment: WireCharge,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireSubscription {
    id: String,
    user_id: Uuid,
    customer_id: Option<String>,
    price_id: Uuid,
    status: String,
    current_period_start: DateTime<Utc>,
    current_period_end: DateTime<Utc>,
    cancel_at_period_end: bool,
    canceled_at: Option<DateTime<Utc>>,
    cancel_reason: Option<String>,
    payment: Option<WireCharge>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireRefund {
    payment_id: String,
    refund_id: String,
    amount_minor: i64,
    line: Option<i32>,
    reason: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct WireDispute {
    payment_id: String,
}

fn malformed(e: impl std::fmt::Display) -> WebhookError {
    WebhookError::Malformed(e.to_string())
}

fn data<T: DeserializeOwned>(v: serde_json::Value) -> Result<T, WebhookError> {
    serde_json::from_value(v).map_err(malformed)
}

fn parse(body: &[u8]) -> Result<ProviderEvent, WebhookError> {
    let payload: serde_json::Value = serde_json::from_slice(body).map_err(malformed)?;
    let env: Envelope = serde_json::from_value(payload.clone()).map_err(malformed)?;
    if env.id.trim().is_empty() {
        return Err(malformed("empty event id"));
    }
    let change = match env.kind.as_str() {
        "purchase.paid" => {
            let p: WirePurchase = data(env.data)?;
            Change::PurchasePaid(PurchasePaid {
                user_id: p.user_id,
                customer_id: p.customer_id,
                checkout_id: p.checkout_id,
                items: p
                    .items
                    .into_iter()
                    .map(|i| PaidItem {
                        price_id: i.price_id,
                        amount_minor: i.amount_minor,
                    })
                    .collect(),
                charge: p.payment.into(),
            })
        }
        "subscription.updated" => {
            let s: WireSubscription = data(env.data)?;
            let status = match (s.status.as_str(), s.canceled_at, s.cancel_reason.as_deref()) {
                ("active", ..) => SubscriptionStatus::Active,
                ("past_due", ..) => SubscriptionStatus::PastDue,
                ("ended", ..) => SubscriptionStatus::Ended,
                ("canceled", Some(at), Some(reason)) => SubscriptionStatus::Canceled {
                    at,
                    reason: match reason {
                        "admin" => CancelReason::Admin,
                        "refund" => CancelReason::Refund,
                        "failed_renewal" => CancelReason::FailedRenewal,
                        other => return Err(malformed(format!("cancel reason {other:?}"))),
                    },
                },
                (other, ..) => {
                    return Err(malformed(format!(
                        "status {other:?} (canceled needs canceledAt and cancelReason)"
                    )));
                }
            };
            Change::Subscription(SubscriptionState {
                provider_subscription_id: s.id,
                user_id: s.user_id,
                customer_id: s.customer_id,
                price_id: s.price_id,
                status,
                current_period_start: s.current_period_start,
                current_period_end: s.current_period_end,
                cancel_at_period_end: s.cancel_at_period_end,
                charge: s.payment.map(Into::into),
            })
        }
        "refund.created" => {
            let r: WireRefund = data(env.data)?;
            Change::Refund(Refund {
                provider_payment_id: r.payment_id,
                provider_refund_id: r.refund_id,
                amount_minor: r.amount_minor,
                purchase_line: r.line,
                reason: match r.reason.as_str() {
                    "requested" => RefundReason::Requested,
                    "dispute" => RefundReason::Dispute,
                    "other" => RefundReason::Other,
                    other => return Err(malformed(format!("refund reason {other:?}"))),
                },
            })
        }
        "dispute.opened" => {
            let d: WireDispute = data(env.data)?;
            Change::Dispute(Dispute {
                provider_payment_id: d.payment_id,
            })
        }
        _ => Change::Ignored,
    };
    Ok(ProviderEvent {
        event_id: env.id,
        kind: env.kind,
        occurred_at: env.occurred_at,
        payload,
        change,
    })
}
