//! Payments and access (docs/specs/payments.md).
//!
//! No payment provider is chosen. Providers plug in through the
//! [`PaymentProvider`] port; [`fake::FakeProvider`] drives the tests. The
//! webhook endpoint stores every verified event once, keyed by
//! (`provider`, `event_id`), and [`service`] turns it into entitlements.
//! [`access::may_open`] is the one access check; nothing calls it yet.

pub mod access;
pub mod fake;
mod http;
pub mod provider;
pub mod service;

use std::collections::HashMap;
use std::sync::Arc;

use axum::Router;
use sea_orm::DatabaseConnection;

pub use provider::PaymentProvider;

/// Where provider webhooks arrive: this prefix plus the provider's name.
/// The CSRF and Origin guard lets POSTs under it through; the provider's
/// signature protects them instead.
pub const WEBHOOK_PREFIX: &str = "/api/payments/webhook/";

/// The shortest `PAYMENTS_FAKE_SECRET` the server accepts.
pub const FAKE_SECRET_MIN_BYTES: usize = 32;

/// A payments setting is invalid; today that is `PAYMENTS_FAKE_SECRET` under
/// [`FAKE_SECRET_MIN_BYTES`]. An unset setting means no provider, not an error.
#[derive(Debug, thiserror::Error)]
#[error("payments configuration: {0}")]
pub struct PaymentsConfigError(pub String);

/// The providers this server takes webhooks from, by name.
#[derive(Clone, Default)]
pub struct Payments {
    providers: Arc<HashMap<String, Arc<dyn PaymentProvider>>>,
}

impl std::fmt::Debug for Payments {
    /// Lists the provider names only.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        let mut names: Vec<&String> = self.providers.keys().collect();
        names.sort();
        f.debug_struct("Payments")
            .field("providers", &names)
            .finish()
    }
}

impl Payments {
    /// Add a provider, replacing any of the same name.
    pub fn with(self, provider: Arc<dyn PaymentProvider>) -> Self {
        let mut providers = (*self.providers).clone();
        providers.insert(provider.name().to_owned(), provider);
        Self {
            providers: Arc::new(providers),
        }
    }

    /// Read the providers from the environment. Only the fake exists: it
    /// is on when `PAYMENTS_FAKE_SECRET` is set, for local runs.
    ///
    /// # Errors
    ///
    /// Returns [`PaymentsConfigError`] when `PAYMENTS_FAKE_SECRET` is set but
    /// shorter than the minimum.
    pub fn from_lookup(get: impl Fn(&str) -> Option<String>) -> Result<Self, PaymentsConfigError> {
        let mut payments = Self::default();
        if let Some(secret) = get("PAYMENTS_FAKE_SECRET").filter(|s| !s.trim().is_empty()) {
            // Whoever holds this secret can sign entitlements into being.
            if secret.len() < FAKE_SECRET_MIN_BYTES {
                return Err(PaymentsConfigError(format!(
                    "PAYMENTS_FAKE_SECRET must be at least {FAKE_SECRET_MIN_BYTES} bytes"
                )));
            }
            tracing::warn!("PAYMENTS_FAKE_SECRET is set: the fake payment provider is on");
            payments = payments.with(Arc::new(fake::FakeProvider::new(secret.into_bytes())));
        }
        Ok(payments)
    }

    fn get(&self, name: &str) -> Option<Arc<dyn PaymentProvider>> {
        self.providers.get(name).cloned()
    }
}

/// The webhook, admin and "my entitlements" routes.
pub fn routes(db: DatabaseConnection, payments: Payments) -> Router {
    http::routes(db, payments)
}
