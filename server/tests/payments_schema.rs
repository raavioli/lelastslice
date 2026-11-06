//! The payments migration: the ten ERD tables, their columns, and the rows
//! their constraints must refuse (docs/specs/payments.md).

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use common::TestDb;
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};

async fn rows(db: &DatabaseConnection, sql: &str, cols: &[&str]) -> Vec<Vec<String>> {
    db.query_all_raw(Statement::from_string(
        db.get_database_backend(),
        sql.to_owned(),
    ))
    .await
    .unwrap()
    .iter()
    .map(|r| cols.iter().map(|c| r.try_get("", c).unwrap()).collect())
    .collect()
}

const PAYMENT_TABLES: &str = "('product','price','provider_customer','provider_event',\
'purchase','purchase_item','subscription','payment','refund','entitlement')";

const TZ: &str = "timestamp with time zone";

#[tokio::test]
async fn payments_migration_creates_the_columns() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT table_name::text AS t, column_name::text AS c, data_type::text AS d, \
             is_nullable::text AS n FROM information_schema.columns \
             WHERE table_schema = 'public' AND table_name IN {PAYMENT_TABLES} ORDER BY 1, 2"
        ),
        &["t", "c", "d", "n"],
    )
    .await;
    let want: Vec<Vec<String>> = [
        ["entitlement", "course_slug", "text", "YES"],
        ["entitlement", "granted_by", "uuid", "YES"],
        ["entitlement", "id", "uuid", "NO"],
        ["entitlement", "purchase_id", "uuid", "YES"],
        ["entitlement", "purchase_line", "integer", "YES"],
        ["entitlement", "revoke_reason", "text", "YES"],
        ["entitlement", "revoked_at", TZ, "YES"],
        ["entitlement", "scope", "text", "NO"],
        ["entitlement", "source", "text", "NO"],
        ["entitlement", "subscription_id", "uuid", "YES"],
        ["entitlement", "user_id", "uuid", "NO"],
        ["entitlement", "valid_from", TZ, "NO"],
        ["entitlement", "valid_until", TZ, "YES"],
        ["payment", "amount_minor", "bigint", "NO"],
        ["payment", "at", TZ, "NO"],
        ["payment", "currency", "text", "NO"],
        ["payment", "failure_reason", "text", "YES"],
        ["payment", "id", "uuid", "NO"],
        ["payment", "provider", "text", "NO"],
        ["payment", "provider_payment_id", "text", "NO"],
        ["payment", "purchase_id", "uuid", "YES"],
        ["payment", "status", "text", "NO"],
        ["payment", "subscription_id", "uuid", "YES"],
        ["payment", "user_id", "uuid", "YES"],
        ["price", "active", "boolean", "NO"],
        ["price", "amount_minor", "bigint", "NO"],
        ["price", "currency", "text", "NO"],
        ["price", "id", "uuid", "NO"],
        ["price", "interval", "text", "YES"],
        ["price", "product_id", "uuid", "NO"],
        ["price", "provider_price_id", "text", "YES"],
        ["product", "active", "boolean", "NO"],
        ["product", "course_slug", "text", "YES"],
        ["product", "id", "uuid", "NO"],
        ["product", "kind", "text", "NO"],
        ["product", "name", "text", "NO"],
        ["product", "provider_product_id", "text", "YES"],
        ["provider_customer", "created_at", TZ, "NO"],
        ["provider_customer", "customer_id", "text", "NO"],
        ["provider_customer", "provider", "text", "NO"],
        ["provider_customer", "user_id", "uuid", "NO"],
        ["provider_event", "error", "text", "YES"],
        ["provider_event", "event_id", "text", "NO"],
        ["provider_event", "payload", "jsonb", "NO"],
        ["provider_event", "processed_at", TZ, "YES"],
        ["provider_event", "provider", "text", "NO"],
        ["provider_event", "received_at", TZ, "NO"],
        ["provider_event", "type", "text", "NO"],
        ["purchase", "created_at", TZ, "NO"],
        ["purchase", "currency", "text", "NO"],
        ["purchase", "id", "uuid", "NO"],
        ["purchase", "paid_at", TZ, "YES"],
        ["purchase", "provider_checkout_id", "text", "YES"],
        ["purchase", "status", "text", "NO"],
        ["purchase", "total_minor", "bigint", "NO"],
        ["purchase", "user_id", "uuid", "YES"],
        ["purchase_item", "amount_minor", "bigint", "NO"],
        ["purchase_item", "course_slug", "text", "NO"],
        ["purchase_item", "line", "integer", "NO"],
        ["purchase_item", "price_id", "uuid", "NO"],
        ["purchase_item", "purchase_id", "uuid", "NO"],
        ["refund", "amount_minor", "bigint", "NO"],
        ["refund", "at", TZ, "NO"],
        ["refund", "id", "uuid", "NO"],
        ["refund", "payment_id", "uuid", "NO"],
        ["refund", "provider_refund_id", "text", "NO"],
        ["refund", "purchase_id", "uuid", "YES"],
        ["refund", "purchase_line", "integer", "YES"],
        ["refund", "reason", "text", "NO"],
        ["subscription", "cancel_at_period_end", "boolean", "NO"],
        ["subscription", "canceled_at", TZ, "YES"],
        ["subscription", "current_period_end", TZ, "NO"],
        ["subscription", "current_period_start", TZ, "NO"],
        ["subscription", "id", "uuid", "NO"],
        ["subscription", "price_id", "uuid", "NO"],
        ["subscription", "provider", "text", "NO"],
        ["subscription", "provider_subscription_id", "text", "NO"],
        ["subscription", "state_at", TZ, "NO"],
        ["subscription", "status", "text", "NO"],
        ["subscription", "user_id", "uuid", "YES"],
    ]
    .iter()
    .map(|r| r.iter().map(ToString::to_string).collect())
    .collect();
    assert_eq!(got, want);
}

const USER: &str = "00000000-0000-0000-0000-0000000000a1";
const ADMIN: &str = "00000000-0000-0000-0000-0000000000a2";
const COURSE_PRODUCT: &str = "00000000-0000-0000-0000-0000000000b1";
const COURSE_PRICE: &str = "00000000-0000-0000-0000-0000000000c1";
const PLAN_PRODUCT: &str = "00000000-0000-0000-0000-0000000000b2";
const PLAN_PRICE: &str = "00000000-0000-0000-0000-0000000000c2";
const PURCHASE: &str = "00000000-0000-0000-0000-0000000000d1";
const PAYMENT: &str = "00000000-0000-0000-0000-0000000000e1";
const SUBSCRIPTION: &str = "00000000-0000-0000-0000-0000000000f1";

/// A user, an admin, a course product and a plan with a price each, one
/// paid purchase of one item with its payment, and one subscription.
async fn seeded() -> TestDb {
    let db = TestDb::migrated().await;
    db.conn
        .execute_unprepared(&format!(
            "INSERT INTO app_user (id, email) VALUES ('{USER}', 'u@example.com'), \
               ('{ADMIN}', 'a@example.com');
             INSERT INTO product (id, kind, course_slug, name, active) VALUES \
               ('{COURSE_PRODUCT}', 'course', 'ai-engineering', 'AI Engineering', true), \
               ('{PLAN_PRODUCT}', 'subscription', NULL, 'Campus', true);
             INSERT INTO price (id, product_id, currency, amount_minor, \"interval\", active) VALUES \
               ('{COURSE_PRICE}', '{COURSE_PRODUCT}', 'USD', 4900, NULL, true), \
               ('{PLAN_PRICE}', '{PLAN_PRODUCT}', 'USD', 1500, 'month', true);
             INSERT INTO purchase (id, user_id, status, currency, total_minor) VALUES \
               ('{PURCHASE}', '{USER}', 'paid', 'USD', 4900);
             INSERT INTO purchase_item (purchase_id, line, price_id, course_slug, amount_minor) VALUES \
               ('{PURCHASE}', 1, '{COURSE_PRICE}', 'ai-engineering', 4900);
             INSERT INTO payment (id, user_id, purchase_id, status, amount_minor, currency, \
               provider, provider_payment_id, at) VALUES \
               ('{PAYMENT}', '{USER}', '{PURCHASE}', 'succeeded', 4900, 'USD', 'fake', 'pay_1', now());
             INSERT INTO subscription (id, user_id, price_id, status, current_period_start, \
               current_period_end, cancel_at_period_end, provider, provider_subscription_id, state_at) VALUES \
               ('{SUBSCRIPTION}', '{USER}', '{PLAN_PRICE}', 'active', now(), now() + interval '30 days', \
                false, 'fake', 'sub_1', now());
             INSERT INTO entitlement (id, user_id, scope, course_slug, source, purchase_id, \
               purchase_line, valid_from) VALUES \
               (gen_random_uuid(), '{USER}', 'course', 'ai-engineering', 'purchase', '{PURCHASE}', 1, now());
             INSERT INTO provider_event (provider, event_id, type, payload) VALUES \
               ('fake', 'evt_1', 'purchase.paid', '{{}}');"
        ))
        .await
        .unwrap();
    db
}

#[tokio::test]
async fn the_constraints_refuse_bad_rows() {
    let db = seeded().await;
    let bad = [
        (
            "a course product names no course",
            "INSERT INTO product (id, kind, name, active) VALUES (gen_random_uuid(), 'course', 'x', true)".to_owned(),
        ),
        (
            "a plan names a course",
            "INSERT INTO product (id, kind, course_slug, name, active) VALUES (gen_random_uuid(), 'subscription', 'c', 'x', true)".to_owned(),
        ),
        (
            "an unknown product kind",
            "INSERT INTO product (id, kind, name, active) VALUES (gen_random_uuid(), 'bundle', 'x', true)".to_owned(),
        ),
        (
            "a negative price",
            format!("INSERT INTO price (id, product_id, currency, amount_minor, active) VALUES (gen_random_uuid(), '{COURSE_PRODUCT}', 'USD', -1, true)"),
        ),
        (
            "a lower case currency",
            format!("INSERT INTO price (id, product_id, currency, amount_minor, active) VALUES (gen_random_uuid(), '{COURSE_PRODUCT}', 'usd', 1, true)"),
        ),
        (
            "a weekly interval",
            format!("INSERT INTO price (id, product_id, currency, amount_minor, \"interval\", active) VALUES (gen_random_uuid(), '{PLAN_PRODUCT}', 'USD', 1, 'week', true)"),
        ),
        (
            "the same webhook event twice",
            "INSERT INTO provider_event (provider, event_id, type, payload) VALUES ('fake', 'evt_1', 'x', '{}')".to_owned(),
        ),
        (
            "an unknown purchase status",
            format!("INSERT INTO purchase (id, user_id, status, currency, total_minor) VALUES (gen_random_uuid(), '{USER}', 'weird', 'USD', 0)"),
        ),
        (
            "a payment for nothing",
            "INSERT INTO payment (id, status, amount_minor, currency, provider, provider_payment_id, at) VALUES (gen_random_uuid(), 'succeeded', 1, 'USD', 'fake', 'pay_x', now())".to_owned(),
        ),
        (
            "a payment for a purchase and a subscription at once",
            format!("INSERT INTO payment (id, purchase_id, subscription_id, status, amount_minor, currency, provider, provider_payment_id, at) VALUES (gen_random_uuid(), '{PURCHASE}', '{SUBSCRIPTION}', 'succeeded', 1, 'USD', 'fake', 'pay_y', now())"),
        ),
        (
            "the same provider payment twice",
            format!("INSERT INTO payment (id, purchase_id, status, amount_minor, currency, provider, provider_payment_id, at) VALUES (gen_random_uuid(), '{PURCHASE}', 'succeeded', 1, 'USD', 'fake', 'pay_1', now())"),
        ),
        (
            "the same provider subscription twice",
            format!("INSERT INTO subscription (id, price_id, status, current_period_start, current_period_end, cancel_at_period_end, provider, provider_subscription_id, state_at) VALUES (gen_random_uuid(), '{PLAN_PRICE}', 'active', now(), now(), false, 'fake', 'sub_1', now())"),
        ),
        (
            "a refund of half a line",
            format!("INSERT INTO refund (id, payment_id, purchase_id, amount_minor, reason, provider_refund_id, at) VALUES (gen_random_uuid(), '{PAYMENT}', '{PURCHASE}', 1, 'requested', 're_1', now())"),
        ),
        (
            "a refund of nothing",
            format!("INSERT INTO refund (id, payment_id, amount_minor, reason, provider_refund_id, at) VALUES (gen_random_uuid(), '{PAYMENT}', 0, 'requested', 're_2', now())"),
        ),
        (
            "a course entitlement with no course",
            format!("INSERT INTO entitlement (id, user_id, scope, source, granted_by, valid_from) VALUES (gen_random_uuid(), '{USER}', 'course', 'grant', '{ADMIN}', now())"),
        ),
        (
            "a campus entitlement naming a course",
            format!("INSERT INTO entitlement (id, user_id, scope, course_slug, source, granted_by, valid_from) VALUES (gen_random_uuid(), '{USER}', 'campus', 'c', 'grant', '{ADMIN}', now())"),
        ),
        (
            "a grant with no granter",
            format!("INSERT INTO entitlement (id, user_id, scope, source, valid_from) VALUES (gen_random_uuid(), '{USER}', 'campus', 'grant', now())"),
        ),
        (
            "a purchase entitlement with no item",
            format!("INSERT INTO entitlement (id, user_id, scope, course_slug, source, valid_from) VALUES (gen_random_uuid(), '{USER}', 'course', 'c', 'purchase', now())"),
        ),
        (
            "a second entitlement for the same item",
            format!("INSERT INTO entitlement (id, user_id, scope, course_slug, source, purchase_id, purchase_line, valid_from) VALUES (gen_random_uuid(), '{USER}', 'course', 'ai-engineering', 'purchase', '{PURCHASE}', 1, now())"),
        ),
        (
            "a revocation with no reason",
            format!("INSERT INTO entitlement (id, user_id, scope, source, granted_by, valid_from, revoked_at) VALUES (gen_random_uuid(), '{USER}', 'campus', 'grant', '{ADMIN}', now(), now())"),
        ),
    ];
    for (what, sql) in bad {
        let r = db.conn.execute_unprepared(&sql).await;
        assert!(r.is_err(), "accepted {what}");
    }
    // The control: a well formed grant goes in.
    db.conn
        .execute_unprepared(&format!(
            "INSERT INTO entitlement (id, user_id, scope, source, granted_by, valid_from) \
             VALUES (gen_random_uuid(), '{USER}', 'campus', 'grant', '{ADMIN}', now())"
        ))
        .await
        .unwrap();
}

#[tokio::test]
async fn the_payments_migration_rolls_back_and_reapplies() {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let db = seeded().await;
    let tables = format!(
        "SELECT count(*)::text AS n FROM information_schema.tables \
         WHERE table_schema = 'public' AND table_name IN {PAYMENT_TABLES}"
    );
    // Roll back every migration from the payments one to the newest, counted
    // from the payments migration's own place in the list, so a later
    // migration needs no edit here.
    let names: Vec<String> = Migrator::migrations()
        .iter()
        .map(|m| m.name().to_owned())
        .collect();
    let payments = names.iter().position(|n| n.ends_with("_payments")).unwrap(); // a missing migration is the test failing
    let steps = u32::try_from(names.len() - payments).unwrap();
    Migrator::down(&db.conn, Some(steps)).await.unwrap();
    assert_eq!(rows(&db.conn, &tables, &["n"]).await, vec![vec!["0"]]);
    Migrator::up(&db.conn, None).await.unwrap();
    assert_eq!(rows(&db.conn, &tables, &["n"]).await, vec![vec!["10"]]);
}

#[tokio::test]
async fn erasing_a_user_keeps_the_money_records_without_them() {
    let db = seeded().await;
    db.conn
        .execute_unprepared(&format!("DELETE FROM app_user WHERE id = '{USER}'"))
        .await
        .unwrap();
    let left = rows(
        &db.conn,
        "SELECT (SELECT count(*) FROM entitlement)::text AS e, \
           (SELECT count(*) FROM purchase WHERE user_id IS NULL)::text AS p, \
           (SELECT count(*) FROM payment WHERE user_id IS NULL)::text AS pay, \
           (SELECT count(*) FROM subscription WHERE user_id IS NULL)::text AS s",
        &["e", "p", "pay", "s"],
    )
    .await;
    assert_eq!(left, vec![vec!["0", "1", "1", "1"]]);
}
