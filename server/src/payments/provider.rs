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

/// A boxed, sendable future, so [`PaymentProvider`] can be used as a trait object.
pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// A payment provider adapter. It is held in an `Arc` and shared by all
/// requests, so it must be `Send + Sync`.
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

/// Why [`PaymentProvider::verify_webhook`] rejected a request.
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
    /// What the event means to us.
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
    /// The provider's id for the charge attempt.
    pub provider_payment_id: String,
    /// Amount charged, in the currency's smallest unit.
    pub amount_minor: i64,
    /// ISO 4217, upper case.
    pub currency: String,
    /// Set when the charge failed.
    pub failure_reason: Option<String>,
}

/// A one time purchase that was paid.
#[derive(Clone, Debug)]
pub struct PurchasePaid {
    /// Our id of the buyer, read back from checkout metadata.
    pub user_id: Uuid,
    /// The provider's customer id, to remember for the user.
    pub customer_id: Option<String>,
    /// The provider's checkout session id, if the provider has one.
    pub checkout_id: Option<String>,
    /// The courses bought, one per order line, in line order.
    pub items: Vec<PaidItem>,
    /// The charge that paid the order.
    pub charge: Charge,
}

/// One order line of a paid purchase.
#[derive(Clone, Debug)]
pub struct PaidItem {
    /// Our id of the price bought.
    pub price_id: Uuid,
    /// Amount charged for the line, in the currency's smallest unit.
    pub amount_minor: i64,
}

/// The provider's whole current state of one subscription.
#[derive(Clone, Debug)]
pub struct SubscriptionState {
    /// The provider's subscription id.
    pub provider_subscription_id: String,
    /// Our id of the subscriber, read back from checkout metadata.
    pub user_id: Uuid,
    /// The provider's customer id, to remember for the user.
    pub customer_id: Option<String>,
    /// Our id of the plan price.
    pub price_id: Uuid,
    /// The status, in our terms.
    pub status: SubscriptionStatus,
    /// Start of the current paid period.
    pub current_period_start: DateTime<Utc>,
    /// End of the current paid period.
    pub current_period_end: DateTime<Utc>,
    /// Whether the subscription will end when the period does.
    pub cancel_at_period_end: bool,
    /// The charge that produced this state, if any.
    pub charge: Option<Charge>,
}

/// `Active` means the current period is paid.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SubscriptionStatus {
    /// The current period is paid, unless the charge it carries failed.
    Active,
    /// A renewal payment is overdue and the provider has not canceled. The
    /// core changes no entitlement: the campus entitlement lapses at its
    /// `valid_until` unless a later `Active` state extends it.
    PastDue,
    /// Canceled at once, before the period ran out.
    Canceled {
        /// When the cancellation took effect.
        at: DateTime<Utc>,
        /// Why it was canceled.
        reason: CancelReason,
    },
    /// Ran to the end of its last period.
    Ended,
}

/// Why a subscription was canceled at once.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CancelReason {
    /// An admin canceled it.
    Admin,
    /// The latest charge was refunded.
    Refund,
    /// Renewal kept failing.
    FailedRenewal,
}

/// Money returned on a payment.
#[derive(Clone, Debug)]
pub struct Refund {
    /// The provider's id for the payment refunded.
    pub provider_payment_id: String,
    /// The provider's id for the refund.
    pub provider_refund_id: String,
    /// Amount returned, in the currency's smallest unit.
    pub amount_minor: i64,
    /// The purchase item refunded; `None` when the refund names no item. The
    /// whole charge is covered only once the refunds add up to it.
    pub purchase_line: Option<i32>,
    /// Why the money was returned.
    pub reason: RefundReason,
}

/// Why a refund was made.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum RefundReason {
    /// The learner asked for it.
    Requested,
    /// It followed a dispute.
    Dispute,
    /// Any other reason.
    Other,
}

/// A dispute opened against a payment.
#[derive(Clone, Debug)]
pub struct Dispute {
    /// The provider's id for the disputed payment.
    pub provider_payment_id: String,
}
