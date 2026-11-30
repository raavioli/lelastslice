//! A planned course: a course.json whose seasons list no episode yet, with a
//! roadmap.json of coming stops and no test.json. The server loads it at
//! start, lists it in `/api/catalogue` with its seasons and no episodes, and
//! answers `/api/courses/{course}/roadmap` with every stop still to come. A
//! mixed course keeps each published episode in its own season next to the
//! empty ones, and a planned course has no episode to serve (404).

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::fs;
use std::path::Path;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::{TestDb, app};
use http_body_util::BodyExt as _;
use lelastslice_server::content::{load_content, routes};
use lelastslice_server::load_courses;
use serde_json::{Value, json};
use tower::ServiceExt as _;

/// A campus of one school with one planned course, `plan`, of two seasons
/// and no episode, with a roadmap of three coming stops and no test.json.
fn planned_campus(root: &Path) {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["plan"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = json!({
        "formatVersion": 1, "slug": "plan", "title": "Plan", "school": "sch", "prerequisites": [],
        "seasons": [
            {"slug": "s1", "title": "S1", "episodes": []},
            {"slug": "s2", "title": "S2", "episodes": []}
        ]
    });
    let dir = root.join("plan");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    let roadmap = json!({"formatVersion": 1, "seasons": [
        {"title": "S1", "room": "the first room", "stops": [
            {"title": "T1", "lesson": "L1"}, {"title": "T2", "lesson": "L2"}]},
        {"title": "S2", "room": "the second room", "stops": [{"title": "T3", "lesson": "L3"}]}
    ]});
    fs::write(dir.join("roadmap.json"), roadmap.to_string()).unwrap();
}

/// A campus of one course, `mix`, of four seasons in plan order: `s1` with
/// episodes `e1` and `e2`, `s2` with `e3`, then `s3` and `s4` planned. Its
/// roadmap has the published stops first, then a coming stop in `s1` and one
/// in each planned season.
fn mixed_campus(root: &Path) {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["mix"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let ep = |n: u8| json!({"slug": format!("e{n}"), "title": format!("E{n}"), "lesson": format!("L{n}")});
    let course = json!({
        "formatVersion": 1, "slug": "mix", "title": "Mix", "school": "sch", "prerequisites": [],
        "seasons": [
            {"slug": "s1", "title": "S1", "episodes": [ep(1), ep(2)]},
            {"slug": "s2", "title": "S2", "episodes": [ep(3)]},
            {"slug": "s3", "title": "S3", "episodes": []},
            {"slug": "s4", "title": "S4", "episodes": []}
        ]
    });
    let dir = root.join("mix");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    for n in 1..=3 {
        let epdir = dir.join(format!("episodes/e{n}"));
        fs::create_dir_all(&epdir).unwrap();
        for name in ["lecture", "handout", "deck"] {
            fs::write(epdir.join(format!("{name}.json")), "{}").unwrap();
        }
    }
    let roadmap = json!({"formatVersion": 1, "seasons": [
        {"title": "S1", "room": "r1", "stops": [{"episode": "e1"}, {"episode": "e2"}, {"title": "T4", "lesson": "P4"}]},
        {"title": "S2", "room": "r2", "stops": [{"episode": "e3"}]},
        {"title": "S3", "room": "r3", "stops": [{"title": "T5", "lesson": "P5"}]},
        {"title": "S4", "room": "r4", "stops": [{"title": "T6", "lesson": "P6"}]}
    ]});
    fs::write(dir.join("roadmap.json"), roadmap.to_string()).unwrap();
}

/// The status and the raw body of one GET, whatever the status.
async fn get_raw(router: Router, uri: &str) -> (StatusCode, Vec<u8>) {
    let res = router
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let body = res.into_body().collect().await.unwrap().to_bytes();
    (status, body.to_vec())
}

async fn get_json(router: Router, uri: &str) -> Value {
    let res = router
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    let body = res.into_body().collect().await.unwrap().to_bytes();
    serde_json::from_slice(&body).unwrap()
}

#[tokio::test]
async fn the_catalogue_lists_a_planned_course_with_its_seasons_and_no_episodes() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    planned_campus(tmp.path());
    assert_eq!(load_courses(&db.conn, tmp.path()).await.unwrap(), 1);
    let cat = get_json(app(db.conn.clone()), "/api/catalogue").await;
    assert_eq!(
        cat["schools"][0]["courses"],
        json!([{"slug": "plan", "title": "Plan", "prerequisites": [], "seasons": [
            {"slug": "s1", "title": "S1", "episodes": []},
            {"slug": "s2", "title": "S2", "episodes": []},
        ]}])
    );
}

#[tokio::test]
async fn the_roadmap_of_a_planned_course_has_every_stop_still_to_come() {
    let tmp = tempfile::tempdir().unwrap();
    planned_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    let body = get_json(routes(content), "/api/courses/plan/roadmap").await;
    assert_eq!(
        body,
        json!({"seasons": [
            {"number": 1, "title": "S1", "room": "the first room", "stops": [
                {"number": 1, "title": "T1", "lesson": "L1", "episode": null},
                {"number": 2, "title": "T2", "lesson": "L2", "episode": null}]},
            {"number": 2, "title": "S2", "room": "the second room", "stops": [
                {"number": 1, "title": "T3", "lesson": "L3", "episode": null}]},
        ]})
    );
}

#[tokio::test]
async fn a_mixed_course_keeps_each_episode_in_its_own_season_in_the_catalogue() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    mixed_campus(tmp.path());
    assert_eq!(load_courses(&db.conn, tmp.path()).await.unwrap(), 1);
    let cat = get_json(app(db.conn.clone()), "/api/catalogue").await;
    let e = |n: u8| json!({"slug": format!("e{n}"), "title": format!("E{n}"), "lesson": format!("L{n}")});
    assert_eq!(
        cat["schools"][0]["courses"][0]["seasons"],
        json!([
            {"slug": "s1", "title": "S1", "episodes": [e(1), e(2)]},
            {"slug": "s2", "title": "S2", "episodes": [e(3)]},
            {"slug": "s3", "title": "S3", "episodes": []},
            {"slug": "s4", "title": "S4", "episodes": []},
        ])
    );
}

#[tokio::test]
async fn a_mixed_course_roadmap_keeps_each_episode_in_its_own_season() {
    let tmp = tempfile::tempdir().unwrap();
    mixed_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    let body = get_json(routes(content), "/api/courses/mix/roadmap").await;
    assert_eq!(
        body,
        json!({"seasons": [
            {"number": 1, "title": "S1", "room": "r1", "stops": [
                {"number": 1, "title": "E1", "lesson": "L1", "episode": "e1"},
                {"number": 2, "title": "E2", "lesson": "L2", "episode": "e2"},
                {"number": 3, "title": "T4", "lesson": "P4", "episode": null}]},
            {"number": 2, "title": "S2", "room": "r2", "stops": [
                {"number": 1, "title": "E3", "lesson": "L3", "episode": "e3"}]},
            {"number": 3, "title": "S3", "room": "r3", "stops": [
                {"number": 1, "title": "T5", "lesson": "P5", "episode": null}]},
            {"number": 4, "title": "S4", "room": "r4", "stops": [
                {"number": 1, "title": "T6", "lesson": "P6", "episode": null}]},
        ]})
    );
}

#[tokio::test]
async fn a_planned_course_without_a_roadmap_file_answers_each_season_with_no_stops() {
    let tmp = tempfile::tempdir().unwrap();
    planned_campus(tmp.path());
    fs::remove_file(tmp.path().join("plan/roadmap.json")).unwrap();
    let content = load_content(tmp.path()).await.unwrap();
    let body = get_json(routes(content), "/api/courses/plan/roadmap").await;
    assert_eq!(
        body,
        json!({"seasons": [
            {"number": 1, "title": "S1", "room": null, "stops": []},
            {"number": 2, "title": "S2", "room": null, "stops": []},
        ]})
    );
}

#[tokio::test]
async fn a_planned_course_has_no_episode_to_answer() {
    let tmp = tempfile::tempdir().unwrap();
    planned_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    let (status, body) = get_raw(routes(content), "/api/courses/plan/episodes/t1").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    // The handler's own 404, not an unmatched route's empty one.
    assert_eq!(
        serde_json::from_slice::<Value>(&body).unwrap(),
        json!({"error": "episode"})
    );
}
