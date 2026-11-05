//! Payments and access (docs/specs/payments.md, docs/erd.md "Payments and
//! access"): what is for sale, the provider mapping and webhook log,
//! purchases, subscriptions, payments, refunds, and `entitlement`, the one
//! table access is decided by.
//!
//! Money is a `bigint` count of the currency's smallest unit, never a
//! float. Every provider column is generic text, because no provider is
//! chosen yet. Products, items and entitlements name courses by slug with
//! no foreign key, so a content load never touches them. Erasing a user
//! deletes their entitlements and provider mapping, and keeps purchases,
//! subscriptions and payments with `user_id` emptied.

use sea_orm_migration::prelude::*;

#[derive(DeriveMigrationName)]
pub(super) struct Migration;

const UP: &str = r#"
CREATE TABLE product (
    id uuid PRIMARY KEY,
    kind text NOT NULL CHECK (kind IN ('course', 'subscription')),
    course_slug text,
    name text NOT NULL,
    active boolean NOT NULL DEFAULT true,
    provider_product_id text,
    CHECK ((kind = 'course') = (course_slug IS NOT NULL))
);

CREATE TABLE price (
    id uuid PRIMARY KEY,
    product_id uuid NOT NULL REFERENCES product (id),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    "interval" text CHECK ("interval" IN ('month', 'year')),
    active boolean NOT NULL DEFAULT true,
    provider_price_id text
);
CREATE INDEX price_product_id ON price (product_id);

CREATE TABLE provider_customer (
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    provider text NOT NULL,
    customer_id text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, provider),
    UNIQUE (provider, customer_id)
);

CREATE TABLE provider_event (
    provider text NOT NULL,
    event_id text NOT NULL,
    type text NOT NULL,
    payload jsonb NOT NULL,
    received_at timestamptz NOT NULL DEFAULT now(),
    processed_at timestamptz,
    error text,
    PRIMARY KEY (provider, event_id)
);

CREATE TABLE purchase (
    id uuid PRIMARY KEY,
    user_id uuid REFERENCES app_user (id) ON DELETE SET NULL,
    status text NOT NULL
        CHECK (status IN ('pending', 'paid', 'failed', 'refunded', 'part_refunded')),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    total_minor bigint NOT NULL CHECK (total_minor >= 0),
    provider_checkout_id text,
    created_at timestamptz NOT NULL DEFAULT now(),
    paid_at timestamptz
);
CREATE INDEX purchase_user_id ON purchase (user_id);

CREATE TABLE purchase_item (
    purchase_id uuid NOT NULL REFERENCES purchase (id),
    line integer NOT NULL CHECK (line > 0),
    price_id uuid NOT NULL REFERENCES price (id),
    course_slug text NOT NULL,
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    PRIMARY KEY (purchase_id, line)
);

CREATE TABLE subscription (
    id uuid PRIMARY KEY,
    user_id uuid REFERENCES app_user (id) ON DELETE SET NULL,
    price_id uuid NOT NULL REFERENCES price (id),
    status text NOT NULL CHECK (status IN ('active', 'past_due', 'canceled', 'ended')),
    current_period_start timestamptz NOT NULL,
    current_period_end timestamptz NOT NULL,
    cancel_at_period_end boolean NOT NULL DEFAULT false,
    canceled_at timestamptz,
    provider text NOT NULL,
    provider_subscription_id text NOT NULL,
    state_at timestamptz NOT NULL,
    UNIQUE (provider, provider_subscription_id)
);
CREATE INDEX subscription_user_id ON subscription (user_id);

CREATE TABLE payment (
    id uuid PRIMARY KEY,
    user_id uuid REFERENCES app_user (id) ON DELETE SET NULL,
    purchase_id uuid REFERENCES purchase (id),
    subscription_id uuid REFERENCES subscription (id),
    status text NOT NULL
        CHECK (status IN ('succeeded', 'failed', 'refunded', 'part_refunded')),
    amount_minor bigint NOT NULL CHECK (amount_minor >= 0),
    currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
    failure_reason text,
    provider text NOT NULL,
    provider_payment_id text NOT NULL,
    at timestamptz NOT NULL,
    CHECK ((purchase_id IS NULL) <> (subscription_id IS NULL)),
    UNIQUE (provider, provider_payment_id)
);
CREATE INDEX payment_purchase_id ON payment (purchase_id);
CREATE INDEX payment_subscription_id ON payment (subscription_id);

CREATE TABLE refund (
    id uuid PRIMARY KEY,
    payment_id uuid NOT NULL REFERENCES payment (id),
    purchase_id uuid,
    purchase_line integer,
    amount_minor bigint NOT NULL CHECK (amount_minor > 0),
    reason text NOT NULL CHECK (reason IN ('requested', 'dispute', 'other')),
    provider_refund_id text NOT NULL,
    at timestamptz NOT NULL,
    FOREIGN KEY (purchase_id, purchase_line) REFERENCES purchase_item (purchase_id, line),
    CHECK ((purchase_id IS NULL) = (purchase_line IS NULL)),
    UNIQUE (payment_id, provider_refund_id)
);

CREATE TABLE entitlement (
    id uuid PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES app_user (id) ON DELETE CASCADE,
    scope text NOT NULL CHECK (scope IN ('course', 'campus')),
    course_slug text,
    source text NOT NULL CHECK (source IN ('purchase', 'subscription', 'grant')),
    purchase_id uuid,
    purchase_line integer,
    subscription_id uuid REFERENCES subscription (id),
    granted_by uuid REFERENCES app_user (id),
    valid_from timestamptz NOT NULL,
    valid_until timestamptz,
    revoked_at timestamptz,
    revoke_reason text
        CHECK (revoke_reason IN ('refund', 'dispute', 'failed_renewal', 'admin')),
    FOREIGN KEY (purchase_id, purchase_line) REFERENCES purchase_item (purchase_id, line),
    CHECK ((scope = 'course') = (course_slug IS NOT NULL)),
    CHECK ((purchase_id IS NULL) = (purchase_line IS NULL)),
    CHECK ((source = 'purchase') = (purchase_id IS NOT NULL)),
    CHECK ((source = 'subscription') = (subscription_id IS NOT NULL)),
    CHECK ((source = 'grant') = (granted_by IS NOT NULL)),
    CHECK ((revoked_at IS NULL) = (revoke_reason IS NULL))
);
CREATE INDEX entitlement_user_id ON entitlement (user_id);
CREATE UNIQUE INDEX entitlement_one_per_item ON entitlement (purchase_id, purchase_line)
    WHERE purchase_id IS NOT NULL;
CREATE UNIQUE INDEX entitlement_one_per_subscription ON entitlement (subscription_id)
    WHERE subscription_id IS NOT NULL;
"#;

const DOWN: &str = r#"
DROP TABLE entitlement;
DROP TABLE refund;
DROP TABLE payment;
DROP TABLE subscription;
DROP TABLE purchase_item;
DROP TABLE purchase;
DROP TABLE provider_event;
DROP TABLE provider_customer;
DROP TABLE price;
DROP TABLE product;
"#;

#[async_trait::async_trait]
impl MigrationTrait for Migration {
    async fn up(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(UP).await?;
        Ok(())
    }

    async fn down(&self, manager: &SchemaManager) -> Result<(), DbErr> {
        manager.get_connection().execute_unprepared(DOWN).await?;
        Ok(())
    }
}
