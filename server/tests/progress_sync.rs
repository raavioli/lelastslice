//! Synced progress: the schema, the push and pull endpoints, the merge rule,
//! server order, idempotency, and that one learner never touches another's
//! rows. Every endpoint goes through the real router with real cookies.

#![expect(
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use axum::http::StatusCode;
use common::{Client, Harness, ORIGIN};
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};
use serde_json::{Value, json};

const DEV_A: &str = "11111111-1111-4111-8111-111111111111";
const DEV_A2: &str = "22222222-2222-4222-8222-222222222222";
const DEV_B: &str = "33333333-3333-4333-8333-333333333333";

fn change(course: &str, episode: &str, row: Value) -> Value {
    json!({ "entity": "episode_progress",
            "key": { "courseSlug": course, "episodeSlug": episode },
            "row": row })
}

async fn push(c: &mut Client, device: &str, changes: Vec<Value>) -> common::Resp {
    c.post_json(
        "/api/sync/push",
        json!({ "deviceId": device, "platform": "web", "label": "test", "changes": changes }),
    )
    .await
}

async fn pull(c: &mut Client, body: Value) -> common::Resp {
    c.post_json("/api/sync/pull", body).await
}

/// A migrated database with the catalogue rows progress may name: course
/// `math` with episodes `ep0` to `ep599`.
async fn harness() -> Harness {
    let h = Harness::new().await;
    h.db.conn
        .execute_unprepared(
            "INSERT INTO schools (slug, title) VALUES ('s', 'S');
             INSERT INTO courses (slug, title, school_slug, format_version) VALUES ('math', 'Math', 's', 1);
             INSERT INTO seasons (course_slug, slug, title, position) VALUES ('math', 's1', 'S1', 0);
             INSERT INTO episodes (course_slug, season_slug, slug, title, lesson, position)
               SELECT 'math', 's1', 'ep' || i, 'E' || i, 'L' || i, i FROM generate_series(0, 599) AS i;",
        )
        .await
        .unwrap();
    h
}

async fn count(db: &DatabaseConnection, sql: &str) -> i64 {
    db.query_one_raw(Statement::from_string(
        db.get_database_backend(),
        sql.to_owned(),
    ))
    .await
    .unwrap()
    .unwrap()
    .try_get("", "n")
    .unwrap()
}

#[tokio::test]
async fn migration_creates_the_four_tables() {
    let h = harness().await;
    let n = count(
        &h.db.conn,
        "SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = 'public' \
         AND table_name IN ('episode_progress','device','change_log','sync_cursor')",
    )
    .await;
    assert_eq!(n, 4);
    let cols = count(
        &h.db.conn,
        "SELECT count(*) AS n FROM information_schema.columns WHERE table_schema = 'public' \
         AND ((table_name = 'episode_progress' AND column_name IN \
           ('user_id','course_slug','episode_slug','lecture_done_at','handout_seen_at','deck_done_at','updated_at')) \
          OR (table_name = 'change_log' AND column_name IN \
           ('seq','user_id','device_id','entity','row_key','op','row_after','at')) \
          OR (table_name = 'device' AND column_name IN \
           ('id','user_id','platform','label','token_hash','created_at','last_seen_at','revoked_at')) \
          OR (table_name = 'sync_cursor' AND column_name IN ('device_id','stream','last_seq')))",
    )
    .await;
    assert_eq!(cols, 7 + 8 + 8 + 3);
}

#[tokio::test]
async fn sync_needs_a_session() {
    let h = harness().await;
    let mut c = h.client();
    let r = push(&mut c, DEV_A, vec![]).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
    let r = pull(&mut c, json!({ "deviceId": DEV_A })).await;
    assert_eq!(r.status, StatusCode::UNAUTHORIZED);
}

#[tokio::test]
async fn sync_posts_need_csrf() {
    let h = harness().await;
    let mut c = h.signed_in("csrf@example.com").await;
    let csrf = c.ensure_csrf().await;
    let body = json!({ "deviceId": DEV_A, "changes": [
        change("c", "ep1", json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }))] });
    for uri in ["/api/sync/push", "/api/sync/pull"] {
        let r = c.post_raw(uri, Some(ORIGIN), None, body.clone()).await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{uri} without the token");
        let r = c
            .post_raw(uri, Some("http://evil.example"), Some(&csrf), body.clone())
            .await;
        assert_eq!(r.status, StatusCode::FORBIDDEN, "{uri} from another origin");
    }
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        0
    );
}

#[tokio::test]
async fn push_then_pull_returns_the_merged_row() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let r = push(
        &mut c,
        DEV_A,
        vec![change(
            "math",
            "ep1",
            json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
        )],
    )
    .await;
    assert_eq!(
        r.status,
        StatusCode::OK,
        "{}",
        String::from_utf8_lossy(&r.body)
    );
    assert_eq!(r.json()["applied"], 1);
    let r = pull(&mut c, json!({ "deviceId": DEV_A2, "after": 0 })).await;
    assert_eq!(r.status, StatusCode::OK);
    let j = r.json();
    let changes = j["changes"].as_array().unwrap();
    assert_eq!(changes.len(), 1);
    assert_eq!(changes[0]["entity"], "episode_progress");
    assert_eq!(changes[0]["op"], "upsert");
    assert_eq!(
        changes[0]["key"],
        json!({ "courseSlug": "math", "episodeSlug": "ep1" })
    );
    assert_eq!(
        changes[0]["row"],
        json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z",
                "handoutSeenAt": null, "deckDoneAt": null })
    );
    assert_eq!(j["more"], false);
    assert_eq!(j["lastSeq"], changes[0]["seq"]);
}

#[tokio::test]
async fn pushing_the_same_batch_twice_changes_nothing() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let batch = vec![
        change(
            "math",
            "ep1",
            json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
        ),
        change(
            "math",
            "ep2",
            json!({ "deckDoneAt": "2026-11-05T11:00:00.000Z" }),
        ),
    ];
    assert_eq!(
        push(&mut c, DEV_A, batch.clone()).await.json()["applied"],
        2
    );
    let again = push(&mut c, DEV_A, batch).await;
    assert_eq!(again.status, StatusCode::OK);
    assert_eq!(again.json()["applied"], 0);
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        2
    );
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM episode_progress").await,
        2
    );
}

#[tokio::test]
async fn the_log_is_in_server_order_and_pages() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    // Two devices push in turn; the later push always has the higher seq.
    for (i, dev) in [DEV_A, DEV_A2, DEV_A, DEV_A2, DEV_A].iter().enumerate() {
        let r = push(
            &mut c,
            dev,
            vec![change(
                "math",
                &format!("ep{i}"),
                json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
            )],
        )
        .await;
        assert_eq!(r.status, StatusCode::OK);
    }
    let r = pull(&mut c, json!({ "deviceId": DEV_A, "after": 0 }))
        .await
        .json();
    let seqs: Vec<i64> = r["changes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|x| x["seq"].as_i64().unwrap())
        .collect();
    assert_eq!(seqs.len(), 5);
    assert!(seqs.windows(2).all(|w| w[0] < w[1]), "{seqs:?}");
    let eps: Vec<String> = r["changes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|x| x["key"]["episodeSlug"].as_str().unwrap().to_owned())
        .collect();
    assert_eq!(eps, ["ep0", "ep1", "ep2", "ep3", "ep4"]);

    // Paging: two at a time.
    let p1 = pull(&mut c, json!({ "deviceId": DEV_A, "after": 0, "limit": 2 }))
        .await
        .json();
    assert_eq!(p1["changes"].as_array().unwrap().len(), 2);
    assert_eq!(p1["more"], true);
    let p2 = pull(
        &mut c,
        json!({ "deviceId": DEV_A, "after": p1["lastSeq"], "limit": 10 }),
    )
    .await
    .json();
    assert_eq!(p2["changes"].as_array().unwrap().len(), 3);
    assert_eq!(p2["more"], false);
    assert_eq!(p2["changes"][0]["seq"].as_i64().unwrap(), seqs[2]);
}

#[tokio::test]
async fn the_cursor_is_recorded_and_used_when_after_is_left_out() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    for i in 0..3 {
        push(
            &mut c,
            DEV_A,
            vec![change(
                "math",
                &format!("ep{i}"),
                json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
            )],
        )
        .await;
    }
    let first = pull(
        &mut c,
        json!({ "deviceId": DEV_A2, "after": 0, "limit": 2 }),
    )
    .await
    .json();
    let last = first["lastSeq"].as_i64().unwrap();
    // The cursor is what the device confirms with `after`, so it is still 0.
    assert_eq!(
        count(
            &h.db.conn,
            &format!(
                "SELECT count(*) AS n FROM sync_cursor WHERE stream = 'records' AND last_seq = 0 \
             AND device_id = '{DEV_A2}'"
            )
        )
        .await,
        1
    );
    pull(&mut c, json!({ "deviceId": DEV_A2, "after": last })).await;
    assert_eq!(
        count(&h.db.conn, &format!(
            "SELECT count(*) AS n FROM sync_cursor WHERE stream = 'records' AND last_seq = {last} \
             AND device_id = '{DEV_A2}'")).await,
        1
    );
    let rest = pull(&mut c, json!({ "deviceId": DEV_A2 })).await.json();
    assert_eq!(rest["changes"].as_array().unwrap().len(), 1);
    assert_eq!(rest["changes"][0]["key"]["episodeSlug"], "ep2");
    // A smaller `after` never moves the cursor back.
    pull(&mut c, json!({ "deviceId": DEV_A2, "after": 0 })).await;
    assert_eq!(
        count(&h.db.conn, &format!(
            "SELECT count(*) AS n FROM sync_cursor WHERE device_id = '{DEV_A2}' AND last_seq >= {last}")).await,
        1
    );
}

#[tokio::test]
async fn merge_keeps_the_earliest_value_and_never_unsets() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let first = "2026-11-05T10:00:00.000Z";
    let later = "2026-11-06T10:00:00.000Z";
    let earlier = "2026-11-04T10:00:00.000Z";
    push(
        &mut c,
        DEV_A,
        vec![change("math", "ep1", json!({ "lectureDoneAt": first }))],
    )
    .await;
    // A later time changes nothing; null changes nothing.
    let r = push(
        &mut c,
        DEV_A2,
        vec![change("math", "ep1", json!({ "lectureDoneAt": later }))],
    )
    .await;
    assert_eq!(r.json()["applied"], 0);
    let r = push(
        &mut c,
        DEV_A2,
        vec![change("math", "ep1", json!({ "lectureDoneAt": null }))],
    )
    .await;
    assert_eq!(r.json()["applied"], 0);
    // A new field is added; an earlier time wins.
    let r = push(
        &mut c,
        DEV_A2,
        vec![change(
            "math",
            "ep1",
            json!({ "handoutSeenAt": later, "lectureDoneAt": earlier }),
        )],
    )
    .await;
    assert_eq!(r.json()["applied"], 1);
    let row = pull(&mut c, json!({ "deviceId": DEV_A, "after": 0 }))
        .await
        .json();
    let last = row["changes"].as_array().unwrap().last().unwrap().clone();
    assert_eq!(
        last["row"],
        json!({ "lectureDoneAt": earlier, "handoutSeenAt": later, "deckDoneAt": null })
    );
}

#[tokio::test]
async fn a_bad_push_is_refused_whole() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = change(
        "math",
        "ep1",
        json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
    );
    let bads = [
        json!({ "entity": "nope", "key": { "courseSlug": "math", "episodeSlug": "ep1" }, "row": {} }),
        change("", "ep1", json!({})),
        change("math", &"x".repeat(201), json!({})),
        change("math", "ep1", json!({ "lectureDoneAt": "yesterday" })),
    ];
    for bad in bads {
        let r = push(&mut c, DEV_A, vec![ok.clone(), bad.clone()]).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad}");
        assert_eq!(r.json()["error"], "invalid");
        // The answer names the failing change, so a client can drop just that row.
        assert_eq!(r.json()["index"], 1, "{bad}");
    }
    let many: Vec<Value> = (0..501)
        .map(|i| change("math", &format!("ep{i}"), json!({})))
        .collect();
    let r = push(&mut c, DEV_A, many).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    // A fault of the whole request names no row.
    assert!(r.json().get("index").is_none(), "{}", r.json());
    let r = c
        .post_json(
            "/api/sync/push",
            json!({ "deviceId": DEV_A, "platform": "palm", "changes": [ok.clone()] }),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert!(r.json().get("index").is_none(), "{}", r.json());
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM episode_progress").await,
        0
    );
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        0
    );
}

#[tokio::test]
async fn a_second_user_cannot_see_or_change_the_first_users_rows() {
    let h = harness().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    let ta = "2026-11-05T10:00:00.000Z";
    push(
        &mut a,
        DEV_A,
        vec![change("math", "ep1", json!({ "lectureDoneAt": ta }))],
    )
    .await;

    // B cannot read A's log, with B's own device or with A's.
    let r = pull(&mut b, json!({ "deviceId": DEV_B, "after": 0 })).await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["changes"], json!([]));
    assert_eq!(r.json()["lastSeq"], 0);
    let r = pull(&mut b, json!({ "deviceId": DEV_A, "after": 0 })).await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    assert_eq!(r.json()["error"], "device");

    // B cannot push through A's device.
    let r = push(
        &mut b,
        DEV_A,
        vec![change("math", "ep1", json!({ "deckDoneAt": ta }))],
    )
    .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);

    // B writing the same key makes B's own row; A's row is untouched.
    let tb = "2026-11-01T00:00:00.000Z";
    let r = push(
        &mut b,
        DEV_B,
        vec![change("math", "ep1", json!({ "lectureDoneAt": tb }))],
    )
    .await;
    assert_eq!(r.json()["applied"], 1);
    let a_rows = pull(&mut a, json!({ "deviceId": DEV_A, "after": 0 }))
        .await
        .json();
    assert_eq!(a_rows["changes"].as_array().unwrap().len(), 1);
    assert_eq!(a_rows["changes"][0]["row"]["lectureDoneAt"], ta);
    let b_rows = pull(&mut b, json!({ "deviceId": DEV_B, "after": 0 }))
        .await
        .json();
    assert_eq!(b_rows["changes"].as_array().unwrap().len(), 1);
    assert_eq!(b_rows["changes"][0]["row"]["lectureDoneAt"], tb);
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM episode_progress").await,
        2
    );
    assert_eq!(
        count(
            &h.db.conn,
            &format!(
                "SELECT count(*) AS n FROM device WHERE id = '{DEV_A}' \
            AND user_id = (SELECT id FROM app_user WHERE email = 'a@example.com')"
            )
        )
        .await,
        1
    );
}

#[tokio::test]
async fn a_revoked_device_is_refused() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    push(&mut c, DEV_A, vec![]).await;
    h.db.conn
        .execute_unprepared(&format!(
            "UPDATE device SET revoked_at = now() WHERE id = '{DEV_A}'"
        ))
        .await
        .unwrap();
    assert_eq!(
        push(&mut c, DEV_A, vec![]).await.status,
        StatusCode::FORBIDDEN
    );
    assert_eq!(
        pull(&mut c, json!({ "deviceId": DEV_A })).await.status,
        StatusCode::FORBIDDEN
    );
}

async fn my_id(c: &mut Client) -> String {
    c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned()
}

#[tokio::test]
async fn answers_say_whose_session_they_served_and_a_wrong_expected_user_is_refused() {
    let h = harness().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    let (ida, idb) = (my_id(&mut a).await, my_id(&mut b).await);
    let ch = change(
        "math",
        "ep1",
        json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
    );

    let r = a
        .post_json(
            "/api/sync/push",
            json!({ "deviceId": DEV_A, "expectUser": ida, "changes": [ch] }),
        )
        .await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["userId"], ida);
    let r = a
        .post_json(
            "/api/sync/pull",
            json!({ "deviceId": DEV_A, "expectUser": ida }),
        )
        .await;
    assert_eq!(r.json()["userId"], ida);

    // A tab that still believes it is B, sending A's cookie: refused, nothing written.
    let before = count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await;
    let r = a
        .post_json(
            "/api/sync/push",
            json!({ "deviceId": DEV_B, "expectUser": idb, "changes": [
            change("math", "ep2", json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }))] }),
        )
        .await;
    assert_eq!(r.status, StatusCode::CONFLICT);
    assert_eq!(r.json()["error"], "wrong_user");
    let r = a
        .post_json(
            "/api/sync/pull",
            json!({ "deviceId": DEV_B, "expectUser": idb }),
        )
        .await;
    assert_eq!(r.status, StatusCode::CONFLICT);
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        before
    );
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM device").await,
        1
    );
}

#[tokio::test]
async fn an_episode_the_catalogue_does_not_have_is_skipped_not_stored() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = "2026-11-05T10:00:00.000Z";
    let r = push(
        &mut c,
        DEV_A,
        vec![
            change("math", "ep1", json!({ "lectureDoneAt": ok })),
            change("math", "gone-episode", json!({ "lectureDoneAt": ok })),
            change("no-course", "ep1", json!({ "lectureDoneAt": ok })),
        ],
    )
    .await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["applied"], 1);
    assert_eq!(r.json()["skipped"], 2);
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM episode_progress").await,
        1
    );
}

#[tokio::test]
async fn control_characters_and_odd_slugs_are_a_400_not_a_500() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" });
    for bad in ["ep\u{0}", "ep\n1", "EP1", "ep 1", "-ep1", "ep--1", "ep1-"] {
        let r = push(&mut c, DEV_A, vec![change("math", bad, ok.clone())]).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "episode {bad:?}");
        let r = push(&mut c, DEV_A, vec![change(bad, "ep1", ok.clone())]).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "course {bad:?}");
    }
    for label in ["bad\u{0}label", "line\nbreak", &"x".repeat(101)] {
        let r = c
            .post_json(
                "/api/sync/push",
                json!({ "deviceId": DEV_A, "label": label, "changes": [] }),
            )
            .await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "label {label:?}");
    }
    let r = c
        .post_json(
            "/api/sync/push",
            json!({ "deviceId": DEV_A, "platform": "palm", "changes": [] }),
        )
        .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
}

#[tokio::test]
async fn pull_limits_are_checked_and_capped() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" });
    let first: Vec<Value> = (0..500)
        .map(|i| change("math", &format!("ep{i}"), ok.clone()))
        .collect();
    assert_eq!(push(&mut c, DEV_A, first).await.status, StatusCode::OK);
    assert_eq!(
        push(&mut c, DEV_A, vec![change("math", "ep500", ok)])
            .await
            .status,
        StatusCode::OK
    );

    for body in [
        json!({ "deviceId": DEV_A, "limit": 0 }),
        json!({ "deviceId": DEV_A, "after": -1 }),
    ] {
        let r = pull(&mut c, body.clone()).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{body}");
    }
    let r = pull(
        &mut c,
        json!({ "deviceId": DEV_A, "after": 0, "limit": 100000 }),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["changes"].as_array().unwrap().len(), 500);
    assert_eq!(r.json()["more"], true);
}

#[tokio::test]
async fn a_user_is_rate_limited_on_sync_and_another_user_is_not() {
    let h = harness().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    let mut limited = 0;
    for _ in 0..320 {
        let r = pull(&mut a, json!({ "deviceId": DEV_A, "after": 0 })).await;
        if r.status == StatusCode::TOO_MANY_REQUESTS {
            assert_eq!(r.json()["error"], "rate");
            limited += 1;
        }
    }
    assert!(limited > 0, "320 pulls in a burst were never limited");
    assert_eq!(
        pull(&mut b, json!({ "deviceId": DEV_B, "after": 0 }))
            .await
            .status,
        StatusCode::OK
    );
}

#[tokio::test]
async fn the_cursor_never_moves_back() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    push(&mut c, DEV_A, vec![]).await; // registers the device
    let dev: sea_orm::prelude::Uuid = DEV_A.parse().unwrap();
    lelastslice_server::sync::record_cursor(&h.db.conn, dev, 10)
        .await
        .unwrap();
    lelastslice_server::sync::record_cursor(&h.db.conn, dev, 5)
        .await
        .unwrap();
    assert_eq!(
        count(
            &h.db.conn,
            &format!("SELECT last_seq AS n FROM sync_cursor WHERE device_id = '{DEV_A}'")
        )
        .await,
        10
    );
}

#[tokio::test]
async fn deleting_a_device_keeps_the_history_of_changes() {
    let h = harness().await;
    let mut c = h.signed_in("a@example.com").await;
    push(
        &mut c,
        DEV_A,
        vec![change(
            "math",
            "ep1",
            json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
        )],
    )
    .await;
    h.db.conn
        .execute_unprepared(&format!("DELETE FROM device WHERE id = '{DEV_A}'"))
        .await
        .unwrap();
    assert_eq!(
        count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        1
    );
    assert_eq!(
        count(
            &h.db.conn,
            "SELECT count(*) AS n FROM change_log WHERE device_id IS NULL"
        )
        .await,
        1
    );
    let r = pull(&mut c, json!({ "deviceId": DEV_A2, "after": 0 }))
        .await
        .json();
    assert_eq!(r["changes"].as_array().unwrap().len(), 1);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 4)]
async fn concurrent_pushes_never_hide_an_entry_from_a_puller() {
    use std::sync::Arc;
    use std::sync::atomic::{AtomicBool, Ordering};
    let h = harness().await;
    let devices: [&'static str; 3] = [DEV_A, DEV_A2, "44444444-4444-4444-8444-444444444444"];
    let done = Arc::new(AtomicBool::new(false));
    let mut puller = h.signed_in("a@example.com").await;
    let mut tasks = Vec::new();
    for (p, dev) in devices.into_iter().enumerate() {
        let mut c = h.signed_in("a@example.com").await;
        tasks.push(tokio::spawn(async move {
            for k in 0..4 {
                let base = (p * 4 + k) * 40;
                let ch: Vec<Value> = (base..base + 40)
                    .map(|i| {
                        change(
                            "math",
                            &format!("ep{i}"),
                            json!({ "lectureDoneAt": "2026-11-05T10:00:00.000Z" }),
                        )
                    })
                    .collect();
                assert_eq!(push(&mut c, dev, ch).await.status, StatusCode::OK);
            }
        }));
    }
    let flag = done.clone();
    let reader = tokio::spawn(async move {
        let (mut after, mut seen) = (0i64, 0usize);
        loop {
            let finished = flag.load(Ordering::SeqCst);
            let r = pull(
                &mut puller,
                json!({ "deviceId": DEV_B, "after": after, "limit": 500 }),
            )
            .await
            .json();
            let got = r["changes"].as_array().unwrap();
            seen += got.len();
            after = r["lastSeq"].as_i64().unwrap();
            if finished && got.is_empty() {
                return seen;
            }
            tokio::time::sleep(std::time::Duration::from_millis(50)).await;
        }
    });
    for t in tasks {
        t.await.unwrap();
    }
    done.store(true, Ordering::SeqCst);
    let seen = reader.await.unwrap();
    let logged = count(&h.db.conn, "SELECT count(*) AS n FROM change_log").await;
    assert_eq!(logged, 480);
    assert_eq!(
        i64::try_from(seen).unwrap(),
        logged,
        "the puller missed entries that committed late"
    );
}
