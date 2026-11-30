//! Synced desk notes (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, slice 1): the `note` table,
//! the `note` entity on push and pull, the merge rule pinned by the shared
//! fixture, the caps, and that one learner never touches another's notes.
//! Every endpoint goes through the real router with real cookies.

#![expect(
    clippy::indexing_slicing,
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use axum::http::StatusCode;
use common::{Client, Harness};
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};
use serde_json::{Value, json};

const DEV_A: &str = "11111111-1111-4111-8111-111111111111";
const DEV_A2: &str = "22222222-2222-4222-8222-222222222222";
const DEV_B: &str = "33333333-3333-4333-8333-333333333333";
const KEY: &str = "isogridz/math";
const T1: &str = "2026-11-12T10:00:00.000Z";
const T2: &str = "2026-11-12T10:05:00.000Z";

fn live(text: &str, at: &str, updated: &str) -> Value {
    json!({ "text": text, "at": at, "updatedAt": updated })
}

fn note(course: &str, id: &str, row: Value) -> Value {
    json!({ "entity": "note", "key": { "courseKey": course, "id": id }, "row": row })
}

fn progress(course: &str, episode: &str) -> Value {
    json!({ "entity": "episode_progress",
            "key": { "courseSlug": course, "episodeSlug": episode },
            "row": { "lectureDoneAt": T1 } })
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

/// Everything the user holds as notes, as `courseKey/id` to wire row.
async fn pulled_notes(c: &mut Client, device: &str) -> std::collections::BTreeMap<String, Value> {
    let r = pull(
        c,
        json!({ "deviceId": device, "entity": "note", "after": 0, "limit": 500 }),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    let mut out = std::collections::BTreeMap::new();
    for ch in r.json()["changes"].as_array().unwrap() {
        assert_eq!(ch["entity"], "note");
        out.insert(
            format!(
                "{}/{}",
                ch["key"]["courseKey"].as_str().unwrap(),
                ch["key"]["id"].as_str().unwrap()
            ),
            ch["row"].clone(),
        );
    }
    out
}

async fn one(db: &DatabaseConnection, sql: &str) -> i64 {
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

async fn my_id(c: &mut Client) -> String {
    c.get("/api/me").await.json()["id"]
        .as_str()
        .unwrap()
        .to_owned()
}

#[tokio::test]
async fn a_note_pushed_from_device_a_is_pulled_by_device_b() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let r = push(
        &mut c,
        DEV_A,
        vec![note(KEY, "n1", live("Two cups of flour.", T1, T2))],
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(r.json()["applied"], 1);
    let got = pull(
        &mut c,
        json!({ "deviceId": DEV_A2, "entity": "note", "after": 0 }),
    )
    .await
    .json();
    assert_eq!(got["changes"].as_array().unwrap().len(), 1, "{got}");
    assert_eq!(
        got["changes"][0]["key"],
        json!({ "courseKey": KEY, "id": "n1" })
    );
    assert_eq!(
        got["changes"][0]["row"],
        json!({ "text": "Two cups of flour.", "at": T1, "updatedAt": T2, "deletedAt": null })
    );
}

/// A harness with the catalogue rows progress may name: course `math`, episode `ep0`.
async fn harness_with_catalogue() -> Harness {
    let h = Harness::new().await;
    h.db.conn
        .execute_unprepared(
            "INSERT INTO schools (slug, title) VALUES ('s', 'S');
             INSERT INTO courses (slug, title, school_slug, format_version) VALUES ('math', 'Math', 's', 1);
             INSERT INTO seasons (course_slug, slug, title, position) VALUES ('math', 's1', 'S1', 0);
             INSERT INTO episodes (course_slug, season_slug, slug, title, lesson, position)
               VALUES ('math', 's1', 'ep0', 'E0', 'L0', 0);",
        )
        .await
        .unwrap();
    h
}

#[tokio::test]
async fn progress_and_note_runners_on_one_device_keep_separate_cursors() {
    let h = harness_with_catalogue().await;
    let mut c = h.signed_in("a@example.com").await;
    // seq 1 is progress, seq 2 is a note.
    push(&mut c, DEV_A, vec![progress("math", "ep0")]).await;
    push(&mut c, DEV_A, vec![note(KEY, "n1", live("x", T1, T1))]).await;

    // The note runner reads the notes and confirms seq 2.
    let r = pull(
        &mut c,
        json!({ "deviceId": DEV_A, "entity": "note", "after": 0 }),
    )
    .await
    .json();
    assert_eq!(r["changes"].as_array().unwrap().len(), 1, "{r}");
    assert_eq!(r["changes"][0]["entity"], "note");
    let last = r["lastSeq"].as_i64().unwrap();
    assert_eq!(last, 2);
    pull(
        &mut c,
        json!({ "deviceId": DEV_A, "entity": "note", "after": last }),
    )
    .await;

    // The progress runner, on the SAME device, has not moved: it still reads seq 1.
    let p = pull(&mut c, json!({ "deviceId": DEV_A })).await.json();
    assert_eq!(p["changes"].as_array().unwrap().len(), 1, "{p}");
    assert_eq!(p["changes"][0]["entity"], "episode_progress");
    pull(&mut c, json!({ "deviceId": DEV_A, "after": 1 })).await;

    // Each stream holds its own value.
    let n = |stream: &str, seq: i64| {
        format!(
            "SELECT count(*) AS n FROM sync_cursor WHERE device_id = '{DEV_A}' \
             AND stream = '{stream}' AND last_seq = {seq}"
        )
    };
    assert_eq!(one(&h.db.conn, &n("records", 1)).await, 1);
    assert_eq!(one(&h.db.conn, &n("note", 2)).await, 1);

    // Pulls without `after` read each runner's own cursor.
    let again = pull(&mut c, json!({ "deviceId": DEV_A, "entity": "note" }))
        .await
        .json();
    assert_eq!(again["changes"], json!([]), "{again}");
    let again = pull(&mut c, json!({ "deviceId": DEV_A })).await.json();
    assert_eq!(again["changes"], json!([]), "{again}");
}

#[tokio::test]
async fn a_pull_without_entity_returns_progress_only() {
    let h = harness_with_catalogue().await;
    let mut c = h.signed_in("a@example.com").await;
    push(&mut c, DEV_A, vec![progress("math", "ep0")]).await;
    push(&mut c, DEV_A, vec![note(KEY, "n1", live("x", T1, T1))]).await;
    let p = pull(&mut c, json!({ "deviceId": DEV_A2, "after": 0 }))
        .await
        .json();
    let entities: Vec<&str> = p["changes"]
        .as_array()
        .unwrap()
        .iter()
        .map(|x| x["entity"].as_str().unwrap())
        .collect();
    assert_eq!(entities, ["episode_progress"], "{p}");
    // An entity that is not a synced one is refused.
    let r = pull(
        &mut c,
        json!({ "deviceId": DEV_A2, "entity": "nope", "after": 0 }),
    )
    .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "invalid");
}

#[tokio::test]
async fn note_merge_matches_the_shared_fixture() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let fixture: Value = serde_json::from_str(include_str!("fixtures/notes-merge.json")).unwrap();
    let course = fixture["courseKey"].as_str().unwrap();
    let cases = fixture["cases"].as_array().unwrap();
    assert!(cases.len() >= 9);
    for (i, case) in cases.iter().enumerate() {
        // The same pair in both orders, under two ids, must give the same row.
        for (id, first, second) in [
            (format!("c{i}ab"), &case["a"], &case["b"]),
            (format!("c{i}ba"), &case["b"], &case["a"]),
        ] {
            let r = push(&mut c, DEV_A, vec![note(course, &id, first.clone())]).await;
            assert_eq!(r.status, StatusCode::OK, "{} {}", case["name"], r.json());
            let r = push(&mut c, DEV_A2, vec![note(course, &id, second.clone())]).await;
            assert_eq!(r.status, StatusCode::OK, "{} {}", case["name"], r.json());
        }
    }
    let got = pulled_notes(&mut c, DEV_B).await;
    for (i, case) in cases.iter().enumerate() {
        for id in [format!("c{i}ab"), format!("c{i}ba")] {
            assert_eq!(
                got[&format!("{course}/{id}")],
                case["expect"],
                "case {i}: {} ({id})",
                case["name"]
            );
        }
    }
    // Pushing a row again changes nothing (idempotent).
    let r = push(
        &mut c,
        DEV_A,
        vec![note(course, "c0ab", cases[0]["a"].clone())],
    )
    .await;
    assert_eq!(r.json()["applied"], 0);
}

#[tokio::test]
async fn note_table_has_the_planned_columns_key_and_cascade() {
    let h = Harness::new().await;
    let db = &h.db.conn;
    let cols = one(
        db,
        "SELECT count(*) AS n FROM information_schema.columns WHERE table_schema = 'public' \
         AND table_name = 'note' AND column_name IN \
         ('user_id','course_key','id','text','at','updated_at','deleted_at')",
    )
    .await;
    assert_eq!(cols, 7);
    let total = one(
        db,
        "SELECT count(*) AS n FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'note'",
    )
    .await;
    assert_eq!(total, 7, "no column outside the spec");
    let key = db
        .query_all_raw(Statement::from_string(
            db.get_database_backend(),
            "SELECT a.attname AS col FROM pg_index i \
             JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY (i.indkey) \
             WHERE i.indrelid = 'note'::regclass AND i.indisprimary \
             ORDER BY array_position(i.indkey::int2[], a.attnum)"
                .to_owned(),
        ))
        .await
        .unwrap();
    let key: Vec<String> = key.iter().map(|r| r.try_get("", "col").unwrap()).collect();
    assert_eq!(key, ["user_id", "course_key", "id"]);
    let nullable = one(
        db,
        "SELECT count(*) AS n FROM information_schema.columns WHERE table_schema = 'public' \
         AND table_name = 'note' AND is_nullable = 'YES'",
    )
    .await;
    assert_eq!(nullable, 1, "only deleted_at is nullable");
}

#[tokio::test]
async fn a_bare_slug_course_key_is_refused_and_school_slash_course_is_accepted() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = note(KEY, "ok", live("x", T1, T1));
    for bad in ["math", "a/b/c", "A/b", "a/", "/b", "a b/c", ""] {
        let r = push(
            &mut c,
            DEV_A,
            vec![ok.clone(), note(bad, "n", live("x", T1, T1))],
        )
        .await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad:?}");
        assert_eq!(r.json()["error"], "invalid", "{bad:?}");
        assert_eq!(r.json()["index"], 1, "{bad:?}");
    }
    let r = push(&mut c, DEV_A, vec![ok]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(r.json()["applied"], 1);
    assert_eq!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await, 1);
}

#[tokio::test]
async fn a_malformed_note_change_is_refused_whole_with_its_index() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let ok = note(KEY, "ok", live("x", T1, T1));
    let bads = [
        note(KEY, "", live("x", T1, T1)),
        note(KEY, &"i".repeat(201), live("x", T1, T1)),
        note(KEY, "n\u{7}", live("x", T1, T1)),
        note(KEY, "n", json!({})),
        note(KEY, "n", json!({ "text": "x", "updatedAt": T1 })),
        note(KEY, "n", live("x", &"a".repeat(65), T1)),
        note(KEY, "n", live("x", "bad\u{7}", T1)),
        note(KEY, "n", live("x", T1, "yesterday")),
        note(KEY, "n", live(&"x".repeat(20_001), T1, T1)),
        note(KEY, "n", live("a\u{0}b", T1, T1)),
        note(KEY, "n", json!({ "deletedAt": "yesterday" })),
        json!({ "entity": "note", "key": { "courseSlug": "math", "episodeSlug": "e" }, "row": {} }),
        json!({ "entity": "nope", "key": { "courseKey": KEY, "id": "n" }, "row": {} }),
    ];
    for bad in bads {
        let r = push(&mut c, DEV_A, vec![ok.clone(), bad.clone()]).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad}");
        assert_eq!(r.json()["error"], "invalid", "{bad}");
        assert_eq!(r.json()["index"], 1, "{bad}");
    }
    assert_eq!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await, 0);
    assert_eq!(
        one(&h.db.conn, "SELECT count(*) AS n FROM change_log").await,
        0
    );
}

#[tokio::test]
async fn note_text_is_limited_by_characters_not_bytes_or_utf16_units() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let pizza = "\u{1F355}";
    let r = push(
        &mut c,
        DEV_A,
        vec![note(KEY, "edge", live(&pizza.repeat(20_000), T1, T1))],
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    let r = push(
        &mut c,
        DEV_A,
        vec![note(KEY, "over", live(&pizza.repeat(20_001), T1, T1))],
    )
    .await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "invalid");
}

#[tokio::test]
async fn a_note_dated_more_than_a_day_ahead_is_refused_with_its_index() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let stamp = |d: chrono::Duration| {
        (chrono::Utc::now() + d).to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
    };
    let ok = note(KEY, "ok", live("x", T1, T1));
    let ahead = stamp(chrono::Duration::days(2));
    for bad in [
        note(KEY, "f1", live("x", T1, &ahead)),
        note(KEY, "f2", json!({ "deletedAt": ahead })),
    ] {
        let r = push(&mut c, DEV_A, vec![ok.clone(), bad.clone()]).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{bad}");
        assert_eq!(r.json()["error"], "invalid");
        assert_eq!(r.json()["index"], 1, "{bad}");
    }
    assert_eq!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await, 0);
    // A little ahead (clock skew) is accepted.
    let near = stamp(chrono::Duration::hours(1));
    let r = push(&mut c, DEV_A, vec![note(KEY, "near", live("x", T1, &near))]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(r.json()["applied"], 1);
}

#[tokio::test]
async fn note_2001_is_refused_with_over_cap_but_an_edit_or_delete_at_the_cap_is_not() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let uid = my_id(&mut c).await;
    h.db.conn
        .execute_unprepared(&format!(
            "INSERT INTO note (user_id, course_key, id, text, at, updated_at) \
             SELECT '{uid}', '{KEY}', 'p' || i, 't', '{T1}', '2026-11-12 10:00:00+00' \
             FROM generate_series(1, 1999) AS i"
        ))
        .await
        .unwrap();
    let live_count = format!(
        "SELECT count(*) AS n FROM note WHERE user_id = '{uid}' \
         AND (deleted_at IS NULL OR updated_at > deleted_at)"
    );
    let add = |id: &str| note(KEY, id, live("new", T1, T2));
    // The 2000th is fine.
    let r = push(&mut c, DEV_A, vec![add("n2000")]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(one(&h.db.conn, &live_count).await, 2000);
    // The 2001st is refused, naming its index, and nothing in the push is kept.
    let r = push(&mut c, DEV_A, vec![add("n2001")]).await;
    assert_eq!(r.status, StatusCode::BAD_REQUEST);
    assert_eq!(r.json()["error"], "over_cap");
    assert_eq!(r.json()["index"], 0);
    let edit = note(KEY, "p1", live("edited", T1, T2));
    let r = push(&mut c, DEV_A, vec![edit.clone(), add("n2001")]).await;
    assert_eq!(r.json()["error"], "over_cap");
    assert_eq!(r.json()["index"], 1);
    assert_eq!(
        one(
            &h.db.conn,
            "SELECT count(*) AS n FROM note WHERE text = 'edited'"
        )
        .await,
        0,
        "a refused push applies nothing"
    );
    // An edit and a delete at the cap are not refused.
    let r = push(&mut c, DEV_A, vec![edit]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(r.json()["applied"], 1);
    let del = note(KEY, "p2", json!({ "deletedAt": T2 }));
    let r = push(&mut c, DEV_A, vec![del]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(one(&h.db.conn, &live_count).await, 1999);
    // At 1999 live, two adds in a row go over; a delete first makes room.
    let del3 = note(KEY, "p3", json!({ "deletedAt": T2 }));
    let r = push(
        &mut c,
        DEV_A,
        vec![add("n2001"), add("n2002"), del3.clone()],
    )
    .await;
    assert_eq!(r.json()["error"], "over_cap", "{}", r.json());
    assert_eq!(r.json()["index"], 1);
    let r = push(&mut c, DEV_A, vec![del3, add("n2001"), add("n2002")]).await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(one(&h.db.conn, &live_count).await, 2000);
    // A tombstone does not count: the table holds more than 2000 rows.
    assert!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await > 2000);
}

#[tokio::test]
async fn a_deleted_note_leaves_no_text_in_the_change_log() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    push(
        &mut c,
        DEV_A,
        vec![note(KEY, "n1", live("my secret plan", T1, T1))],
    )
    .await;
    let logged = || {
        one(
            &h.db.conn,
            "SELECT count(*) AS n FROM change_log WHERE row_after::text LIKE '%secret%' \
             OR row_key::text LIKE '%secret%'",
        )
    };
    assert_eq!(logged().await, 0, "the log never holds note text");
    push(
        &mut c,
        DEV_A,
        vec![note(KEY, "n1", json!({ "deletedAt": T2 }))],
    )
    .await;
    assert_eq!(logged().await, 0);
    assert_eq!(
        one(
            &h.db.conn,
            "SELECT count(*) AS n FROM note WHERE text = '' AND at = ''"
        )
        .await,
        1,
        "the deleted note's text is blanked in its table"
    );
    let got = pulled_notes(&mut c, DEV_B).await;
    assert_eq!(
        got[&format!("{KEY}/n1")],
        json!({ "text": null, "at": null, "updatedAt": null, "deletedAt": T2 })
    );
    // The log entry for the delete says so.
    let ops = one(
        &h.db.conn,
        "SELECT count(*) AS n FROM change_log WHERE entity = 'note' AND op = 'delete'",
    )
    .await;
    assert_eq!(ops, 1);
}

#[tokio::test]
async fn a_second_user_cannot_see_or_change_the_first_users_notes() {
    let h = Harness::new().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    push(
        &mut a,
        DEV_A,
        vec![note(KEY, "n1", live("A's note", T1, T1))],
    )
    .await;
    // B cannot read A's notes.
    assert!(pulled_notes(&mut b, DEV_B).await.is_empty());
    // B using A's device id is refused.
    let r = pull(
        &mut b,
        json!({ "deviceId": DEV_A, "entity": "note", "after": 0 }),
    )
    .await;
    assert_eq!(r.status, StatusCode::FORBIDDEN);
    // B writing the same course key and id makes its own row, and A's is untouched.
    let r = push(
        &mut b,
        DEV_B,
        vec![note(KEY, "n1", live("B's note", T1, T2))],
    )
    .await;
    assert_eq!(r.json()["applied"], 1);
    let a_notes = pulled_notes(&mut a, DEV_A2).await;
    assert_eq!(a_notes[&format!("{KEY}/n1")]["text"], "A's note");
    let b_notes = pulled_notes(&mut b, DEV_B).await;
    assert_eq!(b_notes.len(), 1);
    assert_eq!(b_notes[&format!("{KEY}/n1")]["text"], "B's note");
    assert_eq!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await, 2);
}

#[tokio::test]
async fn deleting_a_user_deletes_their_notes() {
    let h = Harness::new().await;
    let mut a = h.signed_in("a@example.com").await;
    let mut b = h.signed_in("b@example.com").await;
    push(&mut a, DEV_A, vec![note(KEY, "n1", live("x", T1, T1))]).await;
    push(&mut b, DEV_B, vec![note(KEY, "n1", live("y", T1, T1))]).await;
    let uid = my_id(&mut a).await;
    h.db.conn
        .execute_unprepared(&format!("DELETE FROM app_user WHERE id = '{uid}'"))
        .await
        .unwrap();
    assert_eq!(one(&h.db.conn, "SELECT count(*) AS n FROM note").await, 1);
    assert_eq!(
        one(
            &h.db.conn,
            &format!("SELECT count(*) AS n FROM note WHERE user_id = '{uid}'")
        )
        .await,
        0
    );
}

#[tokio::test]
async fn a_wire_fixture_round_trips_on_server_and_client() {
    let h = Harness::new().await;
    let mut c = h.signed_in("a@example.com").await;
    let fixture: Value = serde_json::from_str(include_str!("fixtures/notes-wire.json")).unwrap();
    let r = push(
        &mut c,
        DEV_A,
        fixture["push"]["changes"].as_array().unwrap().clone(),
    )
    .await;
    assert_eq!(r.status, StatusCode::OK, "{}", r.json());
    assert_eq!(r.json()["applied"], fixture["push"]["applied"]);
    let got = pull(
        &mut c,
        json!({ "deviceId": DEV_B, "entity": "note", "after": 0 }),
    )
    .await
    .json();
    // The answer's own keys, and each change's entity, key, op and row; seq and at vary.
    for k in ["userId", "changes", "lastSeq", "more"] {
        assert!(got.get(k).is_some(), "answer lacks {k}: {got}");
    }
    let want = fixture["pull"]["changes"].as_array().unwrap();
    let have = got["changes"].as_array().unwrap();
    assert_eq!(have.len(), want.len(), "{got}");
    for (w, g) in want.iter().zip(have) {
        for k in ["entity", "key", "op", "row"] {
            assert_eq!(g[k], w[k], "change field {k}: {g}");
        }
        assert!(g["seq"].is_i64() && g["at"].is_string(), "{g}");
    }
}
