//! Webhooks from the fake provider, through the real router, into
//! entitlements: every row of the event table in docs/specs/payments.md,
//! replays, out of order delivery, and signature checks.

#![expect(
    clippy::expect_used,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;
mod payments_support;

use chrono::{DateTime, Duration, SubsecRound as _, Utc};
use common::Harness;
use lelastslice_server::entities::{entitlement, payment, provider_event, purchase, subscription};
use lelastslice_server::payments::access::may_open;
use payments_support::*;
use sea_orm::{ColumnTrait as _, EntityTrait as _, QueryFilter as _, QueryOrder as _};
use serde_json::json;
use uuid::Uuid;

fn now() -> DateTime<Utc> {
    Utc::now().trunc_subsecs(0)
}

async fn entitlements(h: &Harness) -> Vec<entitlement::Model> {
    entitlement::Entity::find()
        .order_by_asc(entitlement::Column::CourseSlug)
        .order_by_asc(entitlement::Column::PurchaseLine)
        .all(&h.db.conn)
        .await
        .unwrap()
}

/// The two entitlements of a two course purchase, so a loop over them
/// cannot pass by being empty.
async fn both(h: &Harness) -> Vec<entitlement::Model> {
    let e = entitlements(h).await;
    assert_eq!(e.len(), 2, "{e:?}");
    e
}

async fn the_subscription(h: &Harness) -> subscription::Model {
    subscription::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .expect("no subscription")
}

async fn opens(h: &Harness, user: Uuid, course: &str, at: DateTime<Utc>) -> bool {
    may_open(&h.db.conn, user, course, at).await.unwrap()
}

// Row 1: a course purchase is paid.

#[tokio::test]
async fn a_paid_purchase_grants_one_course_entitlement_per_item() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let data = paid(s.user, &[(s.course_a, 4900), (s.course_b, 2500)], "pay_1");
    deliver_ok(&h, &event("evt_1", "purchase.paid", t, data), "applied").await;

    let e = entitlements(&h).await;
    assert_eq!(e.len(), 2);
    for (row, course, line) in [(&e[0], COURSE_A, 1), (&e[1], COURSE_B, 2)] {
        assert_eq!(row.user_id, s.user);
        assert_eq!(
            (
                row.scope.as_str(),
                row.course_slug.as_deref(),
                row.source.as_str()
            ),
            ("course", Some(course), "purchase")
        );
        assert_eq!(row.purchase_line, Some(line));
        assert_eq!((row.valid_until, row.revoked_at), (None, None));
        assert!(row.valid_from <= Utc::now());
    }
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        (p.status.as_str(), p.total_minor, p.currency.as_str()),
        ("paid", 7400, "USD")
    );
    let pay = payment::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        (pay.status.as_str(), pay.amount_minor, pay.purchase_id),
        ("succeeded", 7400, Some(p.id))
    );
    assert!(opens(&h, s.user, COURSE_A, Utc::now()).await);
    assert!(opens(&h, s.user, COURSE_B, Utc::now()).await);
    assert!(!opens(&h, s.user, COURSE_C, Utc::now()).await);
    assert_eq!(count(&h.db.conn, "provider_customer").await, 1);
}

// Row 2: a subscription starts or renews.

#[tokio::test]
async fn a_subscription_start_grants_the_campus_until_the_period_end() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let data = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, data),
        "applied",
    )
    .await;

    let e = entitlements(&h).await;
    assert_eq!(e.len(), 1);
    assert_eq!(
        (
            e[0].scope.as_str(),
            e[0].course_slug.as_deref(),
            e[0].source.as_str()
        ),
        ("campus", None, "subscription")
    );
    assert_eq!(e[0].valid_until, Some(end));
    assert!(opens(&h, s.user, COURSE_C, end - Duration::seconds(1)).await);
    assert!(!opens(&h, s.user, COURSE_C, end).await);
    assert_eq!(the_subscription(&h).await.status, "active");
}

#[tokio::test]
async fn a_renewal_extends_the_campus_entitlement_to_the_new_period_end() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let renew = sub(
        &s,
        "sub_1",
        "active",
        end1,
        end2,
        false,
        Some(("pay_2", None)),
    );
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, renew),
        "applied",
    )
    .await;

    let e = entitlements(&h).await;
    assert_eq!(e.len(), 1, "a renewal extends the one entitlement");
    assert_eq!(e[0].valid_until, Some(end2));
    assert_eq!(the_subscription(&h).await.current_period_end, end2);
    assert_eq!(count(&h.db.conn, "payment").await, 2);
}

// Row 3: a renewal payment fails.

#[tokio::test]
async fn a_failed_renewal_turns_past_due_and_leaves_the_entitlement() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let failed = sub(
        &s,
        "sub_1",
        "past_due",
        end1,
        end2,
        false,
        Some(("pay_2", Some("card_declined"))),
    );
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, failed),
        "applied",
    )
    .await;

    assert_eq!(the_subscription(&h).await.status, "past_due");
    let e = entitlements(&h).await;
    assert_eq!((e[0].valid_until, e[0].revoked_at), (Some(end1), None));
    let pay = payment::Entity::find()
        .filter(payment::Column::ProviderPaymentId.eq("pay_2"))
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        (pay.status.as_str(), pay.failure_reason.as_deref()),
        ("failed", Some("card_declined"))
    );
    assert!(
        !opens(&h, s.user, COURSE_A, end1).await,
        "lapses at valid_until"
    );
}

#[tokio::test]
async fn a_retry_that_succeeds_after_past_due_extends_access() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let steps = [
        ("evt_1", "active", t, end1, ("pay_1", None)),
        (
            "evt_2",
            "past_due",
            end1,
            end2,
            ("pay_2", Some("card_declined")),
        ),
        ("evt_3", "active", end1, end2, ("pay_3", None)),
    ];
    for (i, (id, status, start, end, pay)) in steps.into_iter().enumerate() {
        let data = sub(&s, "sub_1", status, start, end, false, Some(pay));
        let at = t + Duration::seconds(i64::try_from(i).unwrap());
        deliver_ok(&h, &event(id, "subscription.updated", at, data), "applied").await;
    }
    assert_eq!(the_subscription(&h).await.status, "active");
    assert_eq!(entitlements(&h).await[0].valid_until, Some(end2));
}

#[tokio::test]
async fn an_active_state_with_a_failed_charge_grants_nothing() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let data = sub(
        &s,
        "sub_1",
        "active",
        t,
        end,
        false,
        Some(("pay_1", Some("card_declined"))),
    );
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, data),
        "applied",
    )
    .await;
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
    assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await);
}

// Row 4: a subscription is set to cancel at period end.

#[tokio::test]
async fn cancel_at_period_end_changes_no_entitlement() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let before = entitlements(&h).await;
    let cancel = sub(&s, "sub_1", "active", t, end, true, None);
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, cancel),
        "applied",
    )
    .await;

    assert!(the_subscription(&h).await.cancel_at_period_end);
    assert_eq!(entitlements(&h).await, before);
}

// Row 5: a subscription is canceled at once.

#[tokio::test]
async fn cancel_now_revokes_the_campus_entitlement_with_its_reason() {
    for reason in ["admin", "refund", "failed_renewal"] {
        let h = harness().await;
        let s = shop(&h.db.conn).await;
        let (t, end) = (now(), now() + Duration::days(30));
        let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
        deliver_ok(
            &h,
            &event("evt_1", "subscription.updated", t, start),
            "applied",
        )
        .await;
        let mut cancel = sub(&s, "sub_1", "canceled", t, end, false, None);
        let later = t + Duration::seconds(10);
        cancel["canceledAt"] = json!(later.to_rfc3339());
        cancel["cancelReason"] = json!(reason);
        deliver_ok(
            &h,
            &event("evt_2", "subscription.updated", later, cancel),
            "applied",
        )
        .await;

        let e = entitlements(&h).await;
        assert!(e[0].revoked_at.is_some(), "{reason}");
        assert_eq!(e[0].revoke_reason.as_deref(), Some(reason));
        let sub = the_subscription(&h).await;
        assert_eq!(
            (sub.status.as_str(), sub.canceled_at),
            ("canceled", Some(later))
        );
        assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await, "{reason}");
    }
}

// Row 6: an item or a whole purchase is refunded.

async fn bought_two(h: &Harness, s: &Shop) {
    let data = paid(s.user, &[(s.course_a, 4900), (s.course_b, 2500)], "pay_1");
    deliver_ok(h, &event("evt_1", "purchase.paid", now(), data), "applied").await;
}

fn refund(id: &str, line: Option<i32>, amount: i64) -> serde_json::Value {
    json!({"paymentId": "pay_1", "refundId": id, "amountMinor": amount, "line": line, "reason": "requested"})
}

#[tokio::test]
async fn refunding_one_item_revokes_only_that_item() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let data = refund("re_1", Some(1), 4900);
    deliver_ok(
        &h,
        &event("evt_2", "refund.created", now(), data),
        "applied",
    )
    .await;

    let e = entitlements(&h).await;
    assert_eq!(e[0].revoke_reason.as_deref(), Some("refund"));
    assert!(e[0].revoked_at.is_some());
    assert_eq!((e[1].revoked_at, e[1].revoke_reason.clone()), (None, None));
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "part_refunded");
    let pay = payment::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pay.status, "part_refunded");
    assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await);
    assert!(opens(&h, s.user, COURSE_B, Utc::now()).await);

    // Refunding the other item too makes the whole purchase refunded.
    let data = refund("re_2", Some(2), 2500);
    deliver_ok(
        &h,
        &event("evt_3", "refund.created", now(), data),
        "applied",
    )
    .await;
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "refunded");
}

#[tokio::test]
async fn refunding_the_whole_purchase_revokes_every_item() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let data = refund("re_1", None, 7400);
    deliver_ok(
        &h,
        &event("evt_2", "refund.created", now(), data),
        "applied",
    )
    .await;

    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("refund"), "{e:?}");
    }
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "refunded");
    let pay = payment::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pay.status, "refunded");
    assert_eq!(count(&h.db.conn, "refund").await, 1);
}

#[tokio::test]
async fn a_partial_refund_of_no_item_revokes_nothing_until_it_covers_the_charge() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    // A goodwill refund of 100 out of 7400 names no item.
    let data = refund("re_1", None, 100);
    deliver_ok(
        &h,
        &event("evt_2", "refund.created", now(), data),
        "applied",
    )
    .await;
    for e in both(&h).await {
        assert_eq!(
            (e.revoked_at, e.revoke_reason.clone()),
            (None, None),
            "{e:?}"
        );
    }
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "part_refunded");
    let pay = payment::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pay.status, "part_refunded");

    // The rest of the charge: now the whole purchase is refunded.
    let data = refund("re_2", None, 7300);
    deliver_ok(
        &h,
        &event("evt_3", "refund.created", now(), data),
        "applied",
    )
    .await;
    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("refund"), "{e:?}");
    }
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "refunded");
}

#[tokio::test]
async fn a_refund_on_a_subscription_payment_changes_no_access() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let before = entitlements(&h).await;
    for (id, amount, status) in [("re_1", 500, "part_refunded"), ("re_2", 1000, "refunded")] {
        let data = json!({"paymentId": "pay_1", "refundId": id, "amountMinor": amount, "reason": "requested"});
        deliver_ok(&h, &event(id, "refund.created", now(), data), "applied").await;
        let pay = payment::Entity::find()
            .one(&h.db.conn)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(pay.status, status);
    }
    assert_eq!(entitlements(&h).await, before);
}

#[tokio::test]
async fn a_refund_made_for_a_dispute_revokes_with_reason_dispute() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let data =
        json!({"paymentId": "pay_1", "refundId": "re_1", "amountMinor": 7400, "reason": "dispute"});
    deliver_ok(
        &h,
        &event("evt_2", "refund.created", now(), data),
        "applied",
    )
    .await;
    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("dispute"), "{e:?}");
    }
}

// Row 7: a dispute is opened against a payment.

#[tokio::test]
async fn a_dispute_revokes_what_the_purchase_payment_bought() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let data = json!({"paymentId": "pay_1"});
    deliver_ok(
        &h,
        &event("evt_2", "dispute.opened", now(), data),
        "applied",
    )
    .await;

    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("dispute"), "{e:?}");
    }
    assert!(!opens(&h, s.user, COURSE_B, Utc::now()).await);
}

#[tokio::test]
async fn a_dispute_on_a_subscription_payment_revokes_the_campus_for_good() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let data = json!({"paymentId": "pay_1"});
    deliver_ok(&h, &event("evt_2", "dispute.opened", t, data), "applied").await;
    // A later renewal does not bring access back.
    let renew = sub(
        &s,
        "sub_1",
        "active",
        end1,
        end2,
        false,
        Some(("pay_2", None)),
    );
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_3", "subscription.updated", later, renew),
        "applied",
    )
    .await;

    let e = entitlements(&h).await;
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].revoke_reason.as_deref(), Some("dispute"));
    assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await);
}

// Replays.

#[tokio::test]
async fn a_replayed_event_changes_nothing() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    let ev = event("evt_1", "purchase.paid", now(), data);
    deliver_ok(&h, &ev, "applied").await;
    let refund_ev = event("evt_2", "refund.created", now(), refund("re_1", None, 4900));
    deliver_ok(&h, &refund_ev, "applied").await;
    let before = entitlements(&h).await;

    // The same purchase event again, after the refund: no new access.
    deliver_ok(&h, &ev, "duplicate").await;
    deliver_ok(&h, &refund_ev, "duplicate").await;
    assert_eq!(entitlements(&h).await, before);
    for (table, n) in [
        ("purchase", 1),
        ("purchase_item", 1),
        ("payment", 1),
        ("refund", 1),
        ("provider_event", 2),
    ] {
        assert_eq!(count(&h.db.conn, table).await, n, "{table}");
    }
    assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await);
}

#[tokio::test]
async fn two_deliveries_of_one_event_at_once_apply_it_once() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(s.course_a, 4900), (s.course_b, 2500)], "pay_1");
    let ev = event("evt_1", "purchase.paid", now(), data);
    let (a, b, c) = tokio::join!(deliver(&h, &ev), deliver(&h, &ev), deliver(&h, &ev));
    let mut words: Vec<String> = [a, b, c]
        .iter()
        .map(|r| {
            assert_eq!(
                r.status.as_u16(),
                200,
                "{}",
                String::from_utf8_lossy(&r.body)
            );
            r.json()["status"].as_str().unwrap().to_owned()
        })
        .collect();
    words.sort();
    assert_eq!(words, ["applied", "duplicate", "duplicate"]);
    assert_eq!(count(&h.db.conn, "purchase").await, 1);
    assert_eq!(count(&h.db.conn, "entitlement").await, 2);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn events_for_one_payment_at_once_record_it_once() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    // Eight event ids for one payment, all at once, on four threads.
    let mut set = tokio::task::JoinSet::new();
    for i in 1..=8 {
        let ev = event(&format!("evt_{i}"), "purchase.paid", now(), data.clone());
        let mut c = h.client();
        set.spawn(async move {
            let body = ev.to_string().into_bytes();
            let sig = signature(SECRET, Utc::now().timestamp(), &body);
            let req = axum::http::Request::post(WEBHOOK)
                .header("content-type", "application/json")
                .header("fake-signature", sig)
                .body(axum::body::Body::from(body))
                .unwrap();
            c.send(req).await
        });
    }
    for r in set.join_all().await {
        assert_eq!(
            r.status.as_u16(),
            200,
            "{}",
            String::from_utf8_lossy(&r.body)
        );
    }
    assert_eq!(count(&h.db.conn, "purchase").await, 1);
    assert_eq!(count(&h.db.conn, "entitlement").await, 1);
}

#[tokio::test]
async fn the_same_payment_under_a_new_event_id_is_recorded_once() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    deliver_ok(
        &h,
        &event("evt_1", "purchase.paid", now(), data.clone()),
        "applied",
    )
    .await;
    deliver_ok(&h, &event("evt_2", "purchase.paid", now(), data), "applied").await;
    assert_eq!(count(&h.db.conn, "purchase").await, 1);
    assert_eq!(count(&h.db.conn, "entitlement").await, 1);
}

// Out of order delivery.

#[tokio::test]
async fn an_older_subscription_state_never_overwrites_a_newer_one() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    // The renewal arrives first, then the start it followed.
    let renew = sub(
        &s,
        "sub_1",
        "active",
        end1,
        end2,
        false,
        Some(("pay_2", None)),
    );
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, renew),
        "applied",
    )
    .await;
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;

    let sub = the_subscription(&h).await;
    assert_eq!((sub.current_period_end, sub.state_at), (end2, later));
    assert_eq!(entitlements(&h).await[0].valid_until, Some(end2));
    assert_eq!(
        count(&h.db.conn, "payment").await,
        2,
        "both charges recorded"
    );
}

#[tokio::test]
async fn a_late_renewal_does_not_revive_a_canceled_subscription() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    // Canceled in its first period; the renewal reaching past it is older
    // by its event time but arrives last, and must not reopen access.
    let mut cancel = sub(&s, "sub_1", "canceled", t, end1, false, None);
    let later = t + Duration::seconds(20);
    cancel["canceledAt"] = json!(later.to_rfc3339());
    cancel["cancelReason"] = json!("admin");
    // The cancellation is delivered before the two events that preceded it.
    deliver_ok(
        &h,
        &event("evt_3", "subscription.updated", later, cancel),
        "applied",
    )
    .await;
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let renew = sub(
        &s,
        "sub_1",
        "active",
        end1,
        end2,
        false,
        Some(("pay_2", None)),
    );
    let mid = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", mid, renew),
        "applied",
    )
    .await;

    assert_eq!(the_subscription(&h).await.status, "canceled");
    let e = entitlements(&h).await;
    assert_eq!(e.len(), 1);
    assert_eq!(e[0].revoke_reason.as_deref(), Some("admin"));
    assert!(!opens(&h, s.user, COURSE_A, Utc::now()).await);
}

#[tokio::test]
async fn a_refund_before_its_payment_is_retried_until_it_applies() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let refund_ev = event("evt_2", "refund.created", now(), refund("re_1", None, 4900));
    let r = deliver(&h, &refund_ev).await;
    assert_eq!(
        r.status.as_u16(),
        409,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    let logged = provider_event::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(logged.processed_at, None);
    assert!(logged.error.is_some());
    assert_eq!(count(&h.db.conn, "refund").await, 0);

    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    deliver_ok(&h, &event("evt_1", "purchase.paid", now(), data), "applied").await;
    assert!(opens(&h, s.user, COURSE_A, Utc::now()).await);
    // The provider redelivers the refund: now it applies.
    deliver_ok(&h, &refund_ev, "applied").await;
    let e = entitlements(&h).await;
    assert_eq!(e[0].revoke_reason.as_deref(), Some("refund"));
    let logged = provider_event::Entity::find_by_id(("fake".to_owned(), "evt_2".to_owned()))
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert!(logged.processed_at.is_some());
    assert_eq!(logged.error, None);
}

#[tokio::test]
async fn a_purchase_of_an_unknown_price_is_kept_and_not_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(Uuid::new_v4(), 4900)], "pay_1");
    let r = deliver(&h, &event("evt_1", "purchase.paid", now(), data)).await;
    assert_eq!(r.status.as_u16(), 409);
    assert_eq!(count(&h.db.conn, "purchase").await, 0);
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
    assert_eq!(count(&h.db.conn, "provider_event").await, 1);
}

#[tokio::test]
async fn a_plan_price_cannot_be_bought_as_a_course() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let data = paid(s.user, &[(s.plan_monthly, 1500)], "pay_1");
    let r = deliver(&h, &event("evt_1", "purchase.paid", now(), data)).await;
    assert_eq!(r.status.as_u16(), 409);
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
}

#[tokio::test]
async fn an_event_type_the_core_does_not_use_is_logged_and_ignored() {
    let h = harness().await;
    shop(&h.db.conn).await;
    deliver_ok(
        &h,
        &event("evt_1", "customer.created", now(), json!({})),
        "ignored",
    )
    .await;
    let logged = provider_event::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(logged.kind, "customer.created");
    assert!(logged.processed_at.is_some());
}

// Signatures and routing.

#[tokio::test]
async fn a_bad_signature_is_refused_and_nothing_is_stored() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let ev = event(
        "evt_1",
        "purchase.paid",
        now(),
        paid(s.user, &[(s.course_a, 4900)], "pay_1"),
    );
    let body = ev.to_string().into_bytes();
    let t = Utc::now().timestamp();
    let mut tampered = body.clone();
    let n = tampered.len();
    tampered[n - 2] = b' ';
    // A true signature with one "0x" hex pair written "+x": the same bytes
    // to a lax hex parser, so it must be refused as malformed hex.
    let plus = (0..60)
        .find_map(|d| {
            let sig = signature(SECRET, t - d, &body);
            let (head, hex) = sig.split_once(",v1=").unwrap();
            (0..hex.len())
                .step_by(2)
                .find(|&i| &hex[i..i + 1] == "0")
                .map(|i| format!("{head},v1={}+{}", &hex[..i], &hex[i + 1..]))
        })
        .expect("a signature with a 0 at an even place");
    let cases: Vec<(&str, Option<String>, Vec<u8>)> = vec![
        ("hex with a plus sign", Some(plus), body.clone()),
        ("no signature", None, body.clone()),
        (
            "wrong secret",
            Some(signature(b"other", t, &body)),
            body.clone(),
        ),
        ("tampered body", Some(signature(SECRET, t, &body)), tampered),
        (
            "stale timestamp",
            Some(signature(SECRET, t - 600, &body)),
            body.clone(),
        ),
        (
            "future timestamp",
            Some(signature(SECRET, t + 600, &body)),
            body.clone(),
        ),
        ("garbage header", Some("t=x,v1=zz".into()), body.clone()),
        (
            "signature from another time",
            Some(signature(SECRET, t, &body).replacen(
                &format!("t={t}"),
                &format!("t={}", t - 1),
                1,
            )),
            body.clone(),
        ),
    ];
    for (what, sig, b) in cases {
        let r = post_raw(WEBHOOK, &h, sig, b).await;
        assert_eq!(r.status.as_u16(), 400, "{what}");
        assert_eq!(r.json(), json!({"error": "signature"}), "{what}");
    }
    assert_eq!(count(&h.db.conn, "provider_event").await, 0);
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
}

#[tokio::test]
async fn a_signed_body_that_is_not_an_event_is_refused() {
    let h = harness().await;
    let body = b"{\"not\": \"an event\"}".to_vec();
    let sig = signature(SECRET, Utc::now().timestamp(), &body);
    let r = post_raw(WEBHOOK, &h, Some(sig), body).await;
    assert_eq!(r.status.as_u16(), 400);
    assert_eq!(r.json(), json!({"error": "malformed"}));
    assert_eq!(count(&h.db.conn, "provider_event").await, 0);
}

#[tokio::test]
async fn an_unknown_provider_is_not_found() {
    let h = harness().await;
    let body = b"{}".to_vec();
    let sig = signature(SECRET, Utc::now().timestamp(), &body);
    let r = post_raw("/api/payments/webhook/stripe", &h, Some(sig), body).await;
    assert_eq!(r.status.as_u16(), 404);
    // With no provider configured at all, the fake's path is unknown too.
    let plain = Harness::new().await;
    let body = b"{}".to_vec();
    let sig = signature(SECRET, Utc::now().timestamp(), &body);
    let r = post_raw(WEBHOOK, &plain, Some(sig), body).await;
    assert_eq!(r.status.as_u16(), 404);
}

#[tokio::test]
async fn the_fake_is_on_only_when_its_secret_is_set() {
    use lelastslice_server::payments::Payments;
    let lookup = |secret: Option<&'static str>| {
        move |k: &str| {
            (k == "PAYMENTS_FAKE_SECRET")
                .then(|| secret.map(str::to_owned))
                .flatten()
        }
    };
    // A short secret is refused outright rather than switched on.
    assert!(Payments::from_lookup(lookup(Some("s3cret"))).is_err());
    // The boundary: 31 bytes refused, 32 taken.
    assert!(Payments::from_lookup(lookup(Some("0123456789012345678901234567890"))).is_err());
    assert!(Payments::from_lookup(lookup(Some("01234567890123456789012345678901"))).is_ok());
    let long = "a fake secret of thirty two bytes";
    for (secret, want) in [(None, 404), (Some("  "), 404), (Some(long), 200)] {
        let payments = Payments::from_lookup(lookup(secret)).unwrap();
        let db = common::TestDb::migrated().await;
        let router = lelastslice_server::app_with_payments(
            db.conn.clone(),
            lelastslice_server::auth::Auth::new(common::test_config(), None).unwrap(),
            payments,
        );
        let mailer = std::sync::Arc::new(common::MemoryMailer::default());
        let h = Harness { db, mailer, router };
        let body = event("evt_1", "customer.created", now(), json!({}))
            .to_string()
            .into_bytes();
        let key = secret.unwrap_or("x").as_bytes();
        let sig = signature(key, Utc::now().timestamp(), &body);
        let r = post_raw(WEBHOOK, &h, Some(sig), body).await;
        assert_eq!(r.status.as_u16(), want, "{secret:?}");
    }
}

#[tokio::test]
async fn a_webhook_needs_no_csrf_token_or_origin() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    // `deliver` sends no cookie, no Origin and no X-CSRF-Token.
    let r = deliver(
        &h,
        &event(
            "evt_1",
            "purchase.paid",
            now(),
            paid(s.user, &[(s.course_a, 4900)], "pay_1"),
        ),
    )
    .await;
    assert_eq!(
        r.status.as_u16(),
        200,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
}

// The access check reads only live entitlements.

#[tokio::test]
async fn the_access_check_reads_only_live_entitlements() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let other = Uuid::new_v4();
    let admin = Uuid::new_v4();
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!(
            "INSERT INTO app_user (id, email) VALUES ('{other}', 'o@example.com'), ('{admin}', 'a@example.com');
             INSERT INTO entitlement (id, user_id, scope, course_slug, source, granted_by, valid_from, valid_until, revoked_at, revoke_reason) VALUES
             (gen_random_uuid(), '{u}', 'course', '{COURSE_A}', 'grant', '{admin}', '{from}', NULL, NULL, NULL),
             (gen_random_uuid(), '{u}', 'course', '{COURSE_B}', 'grant', '{admin}', '{from}', '{until}', NULL, NULL),
             (gen_random_uuid(), '{u}', 'course', '{COURSE_C}', 'grant', '{admin}', '{from}', NULL, '{from}', 'admin'),
             (gen_random_uuid(), '{other}', 'campus', NULL, 'grant', '{admin}', '{later}', NULL, NULL, NULL)",
            u = s.user,
            from = (t - Duration::days(1)).to_rfc3339(),
            until = (t + Duration::days(1)).to_rfc3339(),
            later = (t + Duration::days(1)).to_rfc3339(),
        ),
    )
    .await
    .unwrap();
    assert!(
        opens(&h, s.user, COURSE_A, t).await,
        "open ended course grant"
    );
    assert!(opens(&h, s.user, COURSE_B, t).await, "before valid_until");
    assert!(
        !opens(&h, s.user, COURSE_B, t + Duration::days(1)).await,
        "at valid_until"
    );
    assert!(!opens(&h, s.user, COURSE_C, t).await, "revoked");
    assert!(!opens(&h, s.user, "unknown", t).await, "another course");
    assert!(
        !opens(&h, other, COURSE_A, t).await,
        "campus grant not yet valid"
    );
    assert!(
        opens(&h, other, COURSE_C, t + Duration::days(1)).await,
        "campus from valid_from"
    );
    assert!(
        !opens(&h, s.user, COURSE_A, t - Duration::days(2)).await,
        "before valid_from"
    );
}

// Found in review: charge ids, refunds of failed charges, plan currency,
// and refunds that mix items and amounts.

#[tokio::test]
async fn one_charge_id_reported_failed_then_succeeded_ends_succeeded() {
    for failed_first in [true, false] {
        let h = harness().await;
        let s = shop(&h.db.conn).await;
        let t = now();
        let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
        let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
        deliver_ok(
            &h,
            &event("evt_1", "subscription.updated", t, start),
            "applied",
        )
        .await;
        let failed = sub(
            &s,
            "sub_1",
            "past_due",
            end1,
            end2,
            false,
            Some(("pay_2", Some("card_declined"))),
        );
        let retried = sub(
            &s,
            "sub_1",
            "active",
            end1,
            end2,
            false,
            Some(("pay_2", None)),
        );
        let a = event(
            "evt_2",
            "subscription.updated",
            t + Duration::seconds(1),
            failed,
        );
        let b = event(
            "evt_3",
            "subscription.updated",
            t + Duration::seconds(2),
            retried,
        );
        let order = if failed_first { [&a, &b] } else { [&b, &a] };
        for ev in order {
            deliver_ok(&h, ev, "applied").await;
        }
        let pay = payment::Entity::find()
            .filter(payment::Column::ProviderPaymentId.eq("pay_2"))
            .one(&h.db.conn)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(
            (pay.status.as_str(), pay.failure_reason),
            ("succeeded", None),
            "failed first: {failed_first}"
        );
        assert_eq!(entitlements(&h).await[0].valid_until, Some(end2));
    }
}

#[tokio::test]
async fn a_charge_id_already_used_elsewhere_is_not_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    // A plan state naming the course purchase's charge as its own.
    let (t, end) = (now(), now() + Duration::days(30));
    let data = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    let r = deliver(&h, &event("evt_2", "subscription.updated", t, data)).await;
    assert_eq!(
        r.status.as_u16(),
        409,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(count(&h.db.conn, "subscription").await, 0);
    assert_eq!(count(&h.db.conn, "entitlement").await, 2);
}

#[tokio::test]
async fn a_refund_of_a_failed_charge_is_not_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    let failed = sub(
        &s,
        "sub_1",
        "past_due",
        end1,
        end2,
        false,
        Some(("pay_2", Some("card_declined"))),
    );
    let later = t + Duration::seconds(1);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, failed),
        "applied",
    )
    .await;
    let data = json!({"paymentId": "pay_2", "refundId": "re_1", "amountMinor": 1500, "reason": "requested"});
    let r = deliver(&h, &event("evt_3", "refund.created", now(), data)).await;
    assert_eq!(r.status.as_u16(), 409);
    assert_eq!(count(&h.db.conn, "refund").await, 0);
}

#[tokio::test]
async fn a_plan_charge_in_another_currency_is_not_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let mut data = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    data["payment"]["currency"] = json!("EUR");
    let r = deliver(&h, &event("evt_1", "subscription.updated", t, data)).await;
    assert_eq!(r.status.as_u16(), 409);
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
}

#[tokio::test]
async fn refunds_mixing_items_and_amounts_revoke_what_they_cover() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    // Course A at 4900 and course B at 2500: 7400 in all.
    bought_two(&h, &s).await;
    // (refund id, line, amount, purchase status after, lines revoked after)
    let steps = [
        ("re_1", None, 100, "part_refunded", &[][..]),
        ("re_2", Some(2), 2500, "part_refunded", &[2][..]),
        ("re_3", None, 4800, "refunded", &[1, 2][..]),
    ];
    for (i, (id, line, amount, status, revoked)) in steps.into_iter().enumerate() {
        let ev = event(
            &format!("evt_r{i}"),
            "refund.created",
            now(),
            refund(id, line, amount),
        );
        deliver_ok(&h, &ev, "applied").await;
        let p = purchase::Entity::find()
            .one(&h.db.conn)
            .await
            .unwrap()
            .unwrap();
        assert_eq!(p.status, status, "after {id}");
        let got: Vec<i32> = both(&h)
            .await
            .iter()
            .filter(|e| e.revoked_at.is_some())
            .map(|e| e.purchase_line.unwrap())
            .collect();
        assert_eq!(got, revoked, "after {id}");
    }
}

// Found in the closing review.

#[tokio::test]
async fn a_purchase_naming_a_charge_id_already_used_elsewhere_is_not_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    // A course purchase that names the plan's charge as its own.
    let data = paid(s.user, &[(s.course_a, 1500)], "pay_1");
    let r = deliver(&h, &event("evt_2", "purchase.paid", now(), data)).await;
    assert_eq!(
        r.status.as_u16(),
        409,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    // And a second purchase, by another user, under a purchase's charge id.
    let other = Uuid::new_v4();
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!("INSERT INTO app_user (id, email) VALUES ('{other}', 'o@example.com')"),
    )
    .await
    .unwrap();
    let mine = paid(s.user, &[(s.course_b, 2500)], "pay_2");
    deliver_ok(&h, &event("evt_3", "purchase.paid", now(), mine), "applied").await;
    let theirs = paid(other, &[(s.course_b, 2500)], "pay_2");
    let r = deliver(&h, &event("evt_4", "purchase.paid", now(), theirs)).await;
    assert_eq!(
        r.status.as_u16(),
        409,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert!(!opens(&h, other, COURSE_B, Utc::now()).await);
}

#[tokio::test]
async fn an_event_whose_payload_holds_a_nul_character_is_logged_and_applied() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let mut ev = event(
        "evt_2",
        "dispute.opened",
        now(),
        json!({"paymentId": "pay_1"}),
    );
    ev["data"]["note"] = json!("customer typed \u{0} here");
    deliver_ok(&h, &ev, "applied").await;
    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("dispute"), "{e:?}");
    }
}

#[tokio::test]
async fn a_cancellation_applies_to_a_deleted_account() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!(
            "UPDATE app_user SET deleted_at = now() WHERE id = '{}'",
            s.user
        ),
    )
    .await
    .unwrap();
    let mut cancel = sub(&s, "sub_1", "canceled", t, end, false, None);
    let later = t + Duration::seconds(10);
    cancel["canceledAt"] = json!(later.to_rfc3339());
    cancel["cancelReason"] = json!("refund");
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, cancel),
        "applied",
    )
    .await;
    assert_eq!(
        entitlements(&h).await[0].revoke_reason.as_deref(),
        Some("refund")
    );
}

async fn delete_account(h: &Harness, user: Uuid) {
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!("UPDATE app_user SET deleted_at = now() WHERE id = '{user}'"),
    )
    .await
    .unwrap();
}

#[tokio::test]
async fn a_deleted_account_gains_nothing_but_its_charges_are_recorded() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    delete_account(&h, s.user).await;
    let (t, end) = (now(), now() + Duration::days(30));
    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    deliver_ok(&h, &event("evt_1", "purchase.paid", now(), data), "applied").await;
    let start = sub(&s, "sub_1", "active", t, end, false, Some(("pay_2", None)));
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", t, start),
        "applied",
    )
    .await;
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
    assert_eq!(count(&h.db.conn, "payment").await, 2);
    // So the money can still be returned against those charges.
    for (id, pay, amount) in [("re_1", "pay_1", 4900), ("re_2", "pay_2", 1500)] {
        let data =
            json!({"paymentId": pay, "refundId": id, "amountMinor": amount, "reason": "requested"});
        deliver_ok(&h, &event(id, "refund.created", now(), data), "applied").await;
    }
    assert_eq!(count(&h.db.conn, "refund").await, 2);
}

#[tokio::test]
async fn a_declined_charge_on_a_deleted_account_is_still_recorded() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let t = now();
    let (end1, end2) = (t + Duration::days(30), t + Duration::days(60));
    let start = sub(&s, "sub_1", "active", t, end1, false, Some(("pay_1", None)));
    deliver_ok(
        &h,
        &event("evt_1", "subscription.updated", t, start),
        "applied",
    )
    .await;
    delete_account(&h, s.user).await;
    // Active, but its charge was declined: it grants nothing, so it applies.
    let declined = sub(
        &s,
        "sub_1",
        "active",
        end1,
        end2,
        false,
        Some(("pay_2", Some("card_declined"))),
    );
    let later = t + Duration::seconds(10);
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", later, declined),
        "applied",
    )
    .await;
    let pay = payment::Entity::find()
        .filter(payment::Column::ProviderPaymentId.eq("pay_2"))
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pay.status, "failed");
    assert_eq!(entitlements(&h).await[0].valid_until, Some(end1));
}

#[tokio::test]
async fn nul_characters_in_the_type_and_a_failure_reason_are_replaced() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    deliver_ok(
        &h,
        &event("evt_1", "customer.\u{0}note", now(), json!({})),
        "ignored",
    )
    .await;
    let logged = provider_event::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(logged.kind, "customer.\u{FFFD}note");
    let t = now();
    let data = sub(
        &s,
        "sub_1",
        "past_due",
        t,
        t + Duration::days(30),
        false,
        Some(("pay_1", Some("bank said \u{0}no"))),
    );
    deliver_ok(
        &h,
        &event("evt_2", "subscription.updated", t, data),
        "applied",
    )
    .await;
    let pay = payment::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(pay.failure_reason.as_deref(), Some("bank said \u{FFFD}no"));
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn redeliveries_of_an_unapplied_event_at_once_apply_it_once() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    // The refund arrives first and is logged, not applied.
    let refund_ev = event("evt_2", "refund.created", now(), refund("re_1", None, 4900));
    assert_eq!(deliver(&h, &refund_ev).await.status.as_u16(), 409);
    let data = paid(s.user, &[(s.course_a, 4900)], "pay_1");
    deliver_ok(&h, &event("evt_1", "purchase.paid", now(), data), "applied").await;
    // Now three redeliveries of the refund at once.
    let mut set = tokio::task::JoinSet::new();
    for _ in 0..3 {
        let ev = refund_ev.clone();
        let mut c = h.client();
        set.spawn(async move {
            let body = ev.to_string().into_bytes();
            let sig = signature(SECRET, Utc::now().timestamp(), &body);
            let req = axum::http::Request::post(WEBHOOK)
                .header("content-type", "application/json")
                .header("fake-signature", sig)
                .body(axum::body::Body::from(body))
                .unwrap();
            c.send(req).await
        });
    }
    let mut words: Vec<String> = set
        .join_all()
        .await
        .iter()
        .map(|r| r.json()["status"].as_str().unwrap_or("error").to_owned())
        .collect();
    words.sort();
    assert_eq!(words, ["applied", "duplicate", "duplicate"]);
    assert_eq!(count(&h.db.conn, "refund").await, 1);
}

#[tokio::test]
async fn an_item_refund_of_the_whole_charge_revokes_every_item() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    bought_two(&h, &s).await;
    let data = refund("re_1", Some(1), 7400);
    deliver_ok(
        &h,
        &event("evt_2", "refund.created", now(), data),
        "applied",
    )
    .await;
    for e in both(&h).await {
        assert_eq!(e.revoke_reason.as_deref(), Some("refund"), "{e:?}");
    }
    let p = purchase::Entity::find()
        .one(&h.db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(p.status, "refunded");
}
