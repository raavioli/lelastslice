//! The admin endpoints for products, prices and grants, and the learner's
//! own entitlements (docs/specs/payments.md, Endpoints).

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;
mod payments_support;

use axum::body::Body;
use axum::http::{Method, Request, StatusCode};
use chrono::{Duration, SubsecRound as _, Utc};
use common::{Client, Harness, ORIGIN};
use lelastslice_server::auth::create_first_admin;
use lelastslice_server::entities::entitlement;
use lelastslice_server::payments::access::may_open;
use payments_support::*;
use sea_orm::EntityTrait as _;
use serde_json::{Value, json};
use uuid::Uuid;

/// The founder, signed in and made the first admin.
async fn admin(h: &Harness) -> (Client, Uuid) {
    let (c, id) = learner(h, "founder@example.com").await;
    create_first_admin(&h.db.conn, "founder@example.com")
        .await
        .unwrap();
    (c, id)
}

async fn patch_json(c: &mut Client, uri: &str, body: Value) -> common::Resp {
    let csrf = c.ensure_csrf().await;
    c.send(
        Request::builder()
            .method(Method::PATCH)
            .uri(uri)
            .header("content-type", "application/json")
            .header("origin", ORIGIN)
            .header("x-csrf-token", csrf)
            .body(Body::from(body.to_string()))
            .unwrap(),
    )
    .await
}

fn body(r: &common::Resp) -> String {
    String::from_utf8_lossy(&r.body).into_owned()
}

async fn new_product(c: &mut Client, v: Value) -> Value {
    let r = c.post_json("/api/admin/products", v).await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", body(&r));
    r.json()
}

#[tokio::test]
async fn admin_endpoints_refuse_the_signed_out_and_non_admins() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let product = json!({"kind": "course", "courseSlug": COURSE_C, "name": "C"});
    let grant = json!({"userId": Uuid::new_v4(), "scope": "campus"});
    let id = Uuid::new_v4();
    let posts = [
        ("/api/admin/products".to_owned(), product.clone()),
        (
            format!("/api/admin/products/{id}/prices"),
            json!({"currency": "USD", "amountMinor": 1}),
        ),
        ("/api/admin/grants".to_owned(), grant),
        // A malformed id is not read before the caller is authorised.
        (
            "/api/admin/products/not-an-id/prices".to_owned(),
            json!({"currency": "USD", "amountMinor": 1}),
        ),
    ];
    let patches = [
        (
            format!("/api/admin/products/{id}"),
            json!({"active": false}),
        ),
        (format!("/api/admin/prices/{id}"), json!({"active": false})),
        (
            "/api/admin/products/not-an-id".to_owned(),
            json!({"active": false}),
        ),
        (
            "/api/admin/prices/not-an-id".to_owned(),
            json!({"active": false}),
        ),
    ];

    let mut anon = h.client();
    let mut learner_c = learner(&h, "learner2@example.com").await.0;
    for (c, want, who) in [
        (&mut anon, StatusCode::UNAUTHORIZED, "signed out"),
        (&mut learner_c, StatusCode::FORBIDDEN, "learner"),
    ] {
        let r = c.get("/api/admin/products").await;
        assert_eq!(r.status, want, "{who} GET");
        for (uri, v) in &posts {
            let r = c.post_json(uri, v.clone()).await;
            assert_eq!(r.status, want, "{who} POST {uri}: {}", body(&r));
        }
        for (uri, v) in &patches {
            let r = patch_json(c, uri, v.clone()).await;
            assert_eq!(r.status, want, "{who} PATCH {uri}");
        }
    }
    assert_eq!(count(&h.db.conn, "product").await, 3, "only the shop's");
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
}

#[tokio::test]
async fn a_revoked_admin_is_refused() {
    let h = harness().await;
    let (mut c, id) = admin(&h).await;
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!("UPDATE user_role SET revoked_by = '{id}', revoked_at = now()"),
    )
    .await
    .unwrap();
    assert_eq!(
        c.get("/api/admin/products").await.status,
        StatusCode::FORBIDDEN
    );
}

#[tokio::test]
async fn admin_mutations_need_csrf_and_origin() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let (mut c, _) = admin(&h).await;
    let csrf = c.ensure_csrf().await;
    let product = json!({"kind": "course", "courseSlug": COURSE_C, "name": "C"});
    for (what, origin, token) in [
        ("no token", Some(ORIGIN), None),
        ("wrong token", Some(ORIGIN), Some("x")),
        ("no origin", None, Some(csrf.as_str())),
        (
            "foreign origin",
            Some("https://evil.example"),
            Some(csrf.as_str()),
        ),
    ] {
        for uri in ["/api/admin/products", "/api/admin/grants"] {
            let r = c.post_raw(uri, origin, token, product.clone()).await;
            assert_eq!(r.status, StatusCode::FORBIDDEN, "{what} {uri}");
            assert_eq!(r.json(), json!({"error": "csrf"}), "{what} {uri}");
        }
    }
    assert_eq!(count(&h.db.conn, "product").await, 3);
    // The control: the same request with both passes.
    new_product(&mut c, product).await;
}

#[tokio::test]
async fn the_webhook_exemption_reaches_no_other_route() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let (mut c, _) = admin(&h).await;
    let product = json!({"kind": "course", "courseSlug": COURSE_C, "name": "C"});
    // These pass the guard, since they start with the prefix; it is the
    // router, which never resolves `..`, that keeps them off the admin
    // routes. This pins that behaviour; the PUT below tests the guard.
    for uri in [
        "/api/payments/webhook/../../admin/products",
        "/api/payments/webhook/%2e%2e/%2e%2e/admin/products",
        "/api/payments/webhook/fake/../../../admin/products",
    ] {
        let r = c.post_raw(uri, None, None, product.clone()).await;
        assert_ne!(r.status, StatusCode::CREATED, "{uri}");
        assert_eq!(r.status, StatusCode::NOT_FOUND, "{uri}: {}", body(&r));
    }
    // Other methods on the webhook path are still guarded.
    let r = c
        .send(
            Request::builder()
                .method(Method::PUT)
                .uri(WEBHOOK)
                .body(Body::empty())
                .unwrap(),
        )
        .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(count(&h.db.conn, "product").await, 3);
}

#[tokio::test]
async fn an_admin_creates_lists_and_deactivates_products_and_prices() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let (mut c, _) = admin(&h).await;
    let course = new_product(
        &mut c,
        json!({"kind": "course", "courseSlug": COURSE_C, "name": "Course C", "providerProductId": "prod_c"}),
    )
    .await;
    assert_eq!(
        (&course["kind"], &course["courseSlug"], &course["active"]),
        (&json!("course"), &json!(COURSE_C), &json!(true))
    );
    let pid = course["id"].as_str().unwrap().to_owned();
    let r = c
        .post_json(
            &format!("/api/admin/products/{pid}/prices"),
            json!({"currency": "EUR", "amountMinor": 3900}),
        )
        .await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", body(&r));
    let price = r.json();
    assert_eq!(
        (
            &price["currency"],
            &price["amountMinor"],
            &price["interval"]
        ),
        (&json!("EUR"), &json!(3900), &Value::Null)
    );

    let plan = new_product(
        &mut c,
        json!({"kind": "subscription", "name": "Campus yearly"}),
    )
    .await;
    let plan_id = plan["id"].as_str().unwrap().to_owned();
    let r = c
        .post_json(
            &format!("/api/admin/products/{plan_id}/prices"),
            json!({"currency": "USD", "amountMinor": 12000, "interval": "year"}),
        )
        .await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", body(&r));

    let list = c.get("/api/admin/products").await;
    assert_eq!(list.status, StatusCode::OK);
    let listed = list.json();
    let found = listed
        .as_array()
        .unwrap()
        .iter()
        .find(|p| p["id"] == json!(pid))
        .expect("listed");
    assert_eq!(found["prices"][0]["amountMinor"], json!(3900));
    assert_eq!(listed.as_array().unwrap().len(), 5);

    let r = patch_json(
        &mut c,
        &format!("/api/admin/products/{pid}"),
        json!({"active": false, "name": "Old C"}),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", body(&r));
    assert_eq!(
        (&r.json()["active"], &r.json()["name"]),
        (&json!(false), &json!("Old C"))
    );
    // An empty change changes nothing; a price's amount cannot be changed.
    let r = patch_json(&mut c, &format!("/api/admin/products/{pid}"), json!({})).await;
    assert_eq!(r.status, StatusCode::OK, "{}", body(&r));
    assert_eq!(r.json()["name"], json!("Old C"));
    let price_id = price["id"].as_str().unwrap();
    let r = patch_json(
        &mut c,
        &format!("/api/admin/prices/{price_id}"),
        json!({"active": true, "amountMinor": 1}),
    )
    .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST, "{}", body(&r));
    let r = patch_json(
        &mut c,
        &format!("/api/admin/prices/{price_id}"),
        json!({"active": false}),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", body(&r));
    assert_eq!(r.json()["active"], json!(false));
    let r = patch_json(
        &mut c,
        &format!("/api/admin/prices/{}", Uuid::new_v4()),
        json!({"active": false}),
    )
    .await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    // A malformed id is simply not found, for an admin.
    for uri in [
        "/api/admin/products/not-an-id",
        "/api/admin/prices/not-an-id",
    ] {
        let r = patch_json(&mut c, uri, json!({"active": false})).await;
        assert_eq!(r.status, StatusCode::NOT_FOUND, "{uri}");
    }
    let r = c
        .post_json(
            "/api/admin/products/not-an-id/prices",
            json!({"currency": "USD", "amountMinor": 1}),
        )
        .await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn bad_products_and_prices_are_refused() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let (mut c, _) = admin(&h).await;
    for (what, v) in [
        ("an unknown kind", json!({"kind": "bundle", "name": "x"})),
        (
            "a course product with no course",
            json!({"kind": "course", "name": "x"}),
        ),
        (
            "a course that does not exist",
            json!({"kind": "course", "courseSlug": "nope", "name": "x"}),
        ),
        (
            "a plan naming a course",
            json!({"kind": "subscription", "courseSlug": COURSE_A, "name": "x"}),
        ),
        (
            "an empty name",
            json!({"kind": "subscription", "name": "  "}),
        ),
    ] {
        let r = c.post_json("/api/admin/products", v).await;
        assert_eq!(
            r.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{what}: {}",
            body(&r)
        );
    }
    let course_product: String = {
        let r = c.get("/api/admin/products").await.json();
        r.as_array()
            .unwrap()
            .iter()
            .find(|p| p["courseSlug"] == json!(COURSE_A))
            .unwrap()["id"]
            .as_str()
            .unwrap()
            .to_owned()
    };
    let plan_product: String = {
        let r = c.get("/api/admin/products").await.json();
        r.as_array()
            .unwrap()
            .iter()
            .find(|p| p["kind"] == json!("subscription"))
            .unwrap()["id"]
            .as_str()
            .unwrap()
            .to_owned()
    };
    for (what, product, v, want) in [
        (
            "a lower case currency",
            &course_product,
            json!({"currency": "usd", "amountMinor": 1}),
            422,
        ),
        (
            "a negative amount",
            &course_product,
            json!({"currency": "USD", "amountMinor": -1}),
            422,
        ),
        (
            "a fractional amount",
            &course_product,
            json!({"currency": "USD", "amountMinor": 49.99}),
            400,
        ),
        (
            "an amount as a string",
            &course_product,
            json!({"currency": "USD", "amountMinor": "4999"}),
            400,
        ),
        (
            "a course price with an interval",
            &course_product,
            json!({"currency": "USD", "amountMinor": 1, "interval": "month"}),
            422,
        ),
        (
            "a plan price with no interval",
            &plan_product,
            json!({"currency": "USD", "amountMinor": 1}),
            422,
        ),
        (
            "a weekly plan",
            &plan_product,
            json!({"currency": "USD", "amountMinor": 1, "interval": "week"}),
            422,
        ),
    ] {
        let r = c
            .post_json(&format!("/api/admin/products/{product}/prices"), v)
            .await;
        assert_eq!(r.status.as_u16(), want, "{what}: {}", body(&r));
    }
    let r = c
        .post_json(
            &format!("/api/admin/products/{}/prices", Uuid::new_v4()),
            json!({"currency": "USD", "amountMinor": 1}),
        )
        .await;
    assert_eq!(r.status, StatusCode::NOT_FOUND);
    assert_eq!(count(&h.db.conn, "price").await, 3, "only the shop's");
    let _ = s;
}

// Row 8: an admin grants access.

#[tokio::test]
async fn an_admin_grant_creates_a_grant_entitlement_with_granted_by() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let (mut a, admin_id) = admin(&h).await;
    let (mut l, learner_id) = learner(&h, "learner2@example.com").await;
    let until = (Utc::now() + Duration::days(7)).trunc_subsecs(0);

    let r = a
        .post_json(
            "/api/admin/grants",
            json!({"userId": learner_id, "scope": "course", "courseSlug": COURSE_A}),
        )
        .await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", body(&r));
    let r = a
        .post_json(
            "/api/admin/grants",
            json!({"userId": learner_id, "scope": "campus", "validUntil": until.to_rfc3339()}),
        )
        .await;
    assert_eq!(r.status, StatusCode::CREATED, "{}", body(&r));

    let all = entitlement::Entity::find().all(&h.db.conn).await.unwrap();
    assert_eq!(all.len(), 2);
    for e in &all {
        assert_eq!(
            (e.user_id, e.source.as_str(), e.granted_by),
            (learner_id, "grant", Some(admin_id))
        );
    }
    let campus = all.iter().find(|e| e.scope == "campus").unwrap();
    assert_eq!(campus.valid_until, Some(until));
    assert!(
        may_open(&h.db.conn, learner_id, COURSE_C, Utc::now())
            .await
            .unwrap()
    );
    assert!(
        !may_open(&h.db.conn, learner_id, COURSE_C, until)
            .await
            .unwrap()
    );
    assert!(
        may_open(&h.db.conn, learner_id, COURSE_A, until)
            .await
            .unwrap()
    );

    // The learner sees both in their own list.
    let mine = l.get("/api/me/entitlements").await;
    assert_eq!(mine.status, StatusCode::OK);
    let mine = mine.json();
    assert_eq!(mine.as_array().unwrap().len(), 2, "{mine}");
}

#[tokio::test]
async fn bad_grants_are_refused() {
    let h = harness().await;
    shop(&h.db.conn).await;
    let (mut a, _) = admin(&h).await;
    let (_, learner_id) = learner(&h, "learner2@example.com").await;
    let past = (Utc::now() - Duration::days(1)).to_rfc3339();
    for (what, v) in [
        (
            "an unknown user",
            json!({"userId": Uuid::new_v4(), "scope": "campus"}),
        ),
        (
            "an unknown scope",
            json!({"userId": learner_id, "scope": "school"}),
        ),
        (
            "a course grant with no course",
            json!({"userId": learner_id, "scope": "course"}),
        ),
        (
            "a course that does not exist",
            json!({"userId": learner_id, "scope": "course", "courseSlug": "nope"}),
        ),
        (
            "a campus grant naming a course",
            json!({"userId": learner_id, "scope": "campus", "courseSlug": COURSE_A}),
        ),
        (
            "an end in the past",
            json!({"userId": learner_id, "scope": "campus", "validUntil": past}),
        ),
    ] {
        let r = a.post_json("/api/admin/grants", v).await;
        assert_eq!(
            r.status,
            StatusCode::UNPROCESSABLE_ENTITY,
            "{what}: {}",
            body(&r)
        );
    }
    assert_eq!(count(&h.db.conn, "entitlement").await, 0);
}

#[tokio::test]
async fn my_entitlements_lists_only_live_ones_of_mine() {
    let h = harness().await;
    let s = shop(&h.db.conn).await;
    let mut anon = h.client();
    assert_eq!(
        anon.get("/api/me/entitlements").await.status,
        StatusCode::UNAUTHORIZED
    );

    let (mut c, me) = learner(&h, "learner2@example.com").await;
    let t = Utc::now();
    sea_orm::ConnectionTrait::execute_unprepared(
        &h.db.conn,
        &format!(
            "INSERT INTO entitlement (id, user_id, scope, course_slug, source, granted_by, valid_from, valid_until, revoked_at, revoke_reason) VALUES
             (gen_random_uuid(), '{me}', 'course', '{COURSE_A}', 'grant', '{u}', '{from}', NULL, NULL, NULL),
             (gen_random_uuid(), '{me}', 'course', '{COURSE_B}', 'grant', '{u}', '{from}', '{gone}', NULL, NULL),
             (gen_random_uuid(), '{me}', 'course', '{COURSE_C}', 'grant', '{u}', '{from}', NULL, '{from}', 'admin'),
             (gen_random_uuid(), '{me}', 'campus', NULL, 'grant', '{u}', '{soon}', '{later}', NULL, NULL),
             (gen_random_uuid(), '{u}', 'campus', NULL, 'grant', '{me}', '{from}', NULL, NULL, NULL)",
            u = s.user,
            from = (t - Duration::days(2)).to_rfc3339(),
            gone = (t - Duration::days(1)).to_rfc3339(),
            soon = (t + Duration::days(1)).to_rfc3339(),
            later = (t + Duration::days(9)).to_rfc3339(),
        ),
    )
    .await
    .unwrap();
    let r = c.get("/api/me/entitlements").await;
    assert_eq!(r.status, StatusCode::OK);
    let got: Vec<(Value, Value)> = r
        .json()
        .as_array()
        .unwrap()
        .iter()
        .map(|e| (e["scope"].clone(), e["courseSlug"].clone()))
        .collect();
    assert_eq!(
        got,
        vec![
            (json!("campus"), Value::Null),
            (json!("course"), json!(COURSE_A))
        ],
        "live and future ones only, mine only"
    );
}
