//! The port a payment provider plugs into, and the provider neutral events
//! it produces. An adapter checks the webhook's signature over the raw
//! body and translates the provider's event into one [`Change`]; the core
//! never sees the provider's own format.
//!
//! What an adapter must guarantee (docs/specs/payments.md, Webhooks): it
//! gives our own `user_id` and `price_id`, which a hosted checkout passes
//! to the provider as metadata and the adapter reads back; a
//! `provider_payment_id` names one charge attempt; amounts are what was
//! charged; and an `Active` subscription state means the period is paid.

use std::future::Future;
use std::pin::Pin;

use axum::http::HeaderMap;
use chrono::{DateTime, Utc};
use uuid::Uuid;

pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

pub trait PaymentProvider: Send + Sync {
    /// The name in every `provider` column and in the webhook path.
    fn name(&self) -> &str;

    /// Check the signature over the raw `body` before trusting any of it,
    /// then read the event.
    fn verify_webhook<'a>(
        &'a self,
        headers: &'a HeaderMap,
        body: &'a [u8],
    ) -> BoxFuture<'a, Result<ProviderEvent, WebhookError>>;
}

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum WebhookError {
    /// Missing, malformed, wrong or stale signature.
    #[error("bad signature")]
    Signature,
    /// Signed, but not an event this adapter can read.
    #[error("malformed event: {0}")]
    Malformed(String),
}

/// One verified webhook event.
#[derive(Clone, Debug)]
pub struct ProviderEvent {
    /// The provider's id for the event, unique per provider.
    pub event_id: String,
    /// The provider's name for the event type, stored as is.
    pub kind: String,
    /// When the provider produced the event.
    pub occurred_at: DateTime<Utc>,
    /// The event as the provider sent it, for the log.
    pub payload: serde_json::Value,
    pub change: Change,
}

/// What an event means to us.
#[derive(Clone, Debug)]
pub enum Change {
    /// A course purchase was paid.
    PurchasePaid(PurchasePaid),
    /// The provider's whole current state of a subscription, with the
    /// charge that produced it, if any.
    Subscription(SubscriptionState),
    /// Money returned on a payment.
    Refund(Refund),
    /// A dispute opened against a payment.
    Dispute(Dispute),
    /// An event type the core does not act on.
    Ignored,
}

/// A charge attempt. Amounts are in the currency's smallest unit.
#[derive(Clone, Debug)]
pub struct Charge {
    pub provider_payment_id: String,
    pub amount_minor: i64,
    /// ISO 4217, upper case.
    pub currency: String,
    /// Set when the charge failed.
    pub failure_reason: Option<String>,
}

#[derive(Clone, Debug)]
pub struct PurchasePaid {
    pub user_id: Uuid,
    pub customer_id: Option<String>,
    pub checkout_id: Option<String>,
    pub items: Vec<PaidItem>,
    pub charge: Charge,
}

#[derive(Clone, Debug)]
pub struct PaidItem {
    pub price_id: Uuid,
    pub amount_minor: i64,
}

#[derive(Clone, Debug)]
pub struct SubscriptionState {
    pub provider_subscription_id: String,
    pub user_id: Uuid,
    pub customer_id: Option<String>,
    pub price_id: Uuid,
    pub status: SubscriptionStatus,
    pub current_period_start: DateTime<Utc>,
    pub current_period_end: DateTime<Utc>,
    pub cancel_at_period_end: bool,
    pub charge: Option<Charge>,
}

/// `Active` means the current period is paid.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SubscriptionStatus {
    Active,
    PastDue,
    /// Canceled at once, before the period ran out.
    Canceled {
        at: DateTime<Utc>,
        reason: CancelReason,
    },
    /// Ran to the end of its last period.
    Ended,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CancelReason {
    Admin,
    Refund,
    FailedRenewal,
}

#[derive(Clone, Debug)]
pub struct Refund {
    pub provider_payment_id: String,
    pub provider_refund_id: String,
    pub amount_minor: i64,
    /// The purchase item refunded; None for the whole charge.
    pub purchase_line: Option<i32>,
    pub reason: RefundReason,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RefundReason {
    Requested,
    Dispute,
    Other,
}

#[derive(Clone, Debug)]
pub struct Dispute {
    pub provider_payment_id: String,
}
