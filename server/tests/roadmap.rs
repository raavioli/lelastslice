//! The course roadmap, `GET /api/courses/{course}/roadmap`: every season of
//! the course plan and its stops, from the course's optional roadmap.json,
//! read once at start beside the episode content. A published stop carries
//! its course.json title, lesson and slug; a stop still to come has no slug.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap is the test failing"
)]

use std::fs;
use std::path::{Path, PathBuf};

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use http_body_util::BodyExt as _;
use lelastslice_server::LoadError;
use lelastslice_server::content::{load_content, routes};
use serde_json::{Value, json};
use tower::ServiceExt as _;

fn real_courses_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../courses")
}

async fn get(router: Router, uri: &str) -> (StatusCode, Option<String>, Value) {
    let res = router
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let kind = res
        .headers()
        .get(header::CONTENT_TYPE)
        .map(|v| v.to_str().unwrap().to_owned());
    let body = res.into_body().collect().await.unwrap().to_bytes();
    (status, kind, serde_json::from_slice(&body).unwrap())
}

/// A campus of one course, c1, with one season of one episode, e1.
fn small_campus(root: &Path) -> PathBuf {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["c1"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = json!({
        "formatVersion": 1, "slug": "c1", "title": "C1", "school": "sch", "prerequisites": [],
        "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]}]
    });
    let dir = root.join("c1");
    let ep = dir.join("episodes/e1");
    fs::create_dir_all(&ep).unwrap();
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    for name in ["lecture", "handout", "deck"] {
        fs::write(ep.join(format!("{name}.json")), "{}").unwrap();
    }
    dir
}

fn write_roadmap(course_dir: &Path, seasons: &Value) {
    let doc = json!({"formatVersion": 1, "seasons": seasons});
    fs::write(course_dir.join("roadmap.json"), doc.to_string()).unwrap();
}

#[tokio::test]
async fn the_real_course_shows_all_seven_seasons_and_every_stop() {
    let content = load_content(&real_courses_dir()).await.unwrap();
    let (status, kind, body) = get(routes(content), "/api/courses/essential-maths/roadmap").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(kind.as_deref(), Some("application/json"));
    let seasons = body["seasons"].as_array().unwrap();
    let counts: Vec<usize> = seasons
        .iter()
        .map(|s| s["stops"].as_array().unwrap().len())
        .collect();
    assert_eq!(counts, [2, 5, 3, 6, 3, 6, 7]);
    assert_eq!(
        seasons[0],
        json!({"number": 1, "title": "The Pantry Scales", "room": "the pantry", "stops": [
            {"number": 1, "title": "The Order Book That Ran Out of Zeros",
             "lesson": "Logarithms turn products into sums", "episode": "logs-turn-products-into-sums"},
            {"number": 2, "title": "The Scale That Rounded the Salt to Nothing",
             "lesson": "Floating point and quantization", "episode": "floating-point-and-quantization"},
        ]})
    );
    assert_eq!(
        seasons[1]["stops"][0],
        json!({"number": 1, "title": "Two Pizzas, One Flavour",
               "lesson": "Vectors and cosine similarity", "episode": null})
    );
}

/// The real course's roadmap, pinned in a golden file that the web app's test
/// fixture is also checked against (`apps/web/src/episode/fixture.test.ts`).
/// `UPDATE_GOLDEN=1` rewrites it.
#[tokio::test]
async fn the_real_roadmap_answer_matches_its_golden_file() {
    let content = load_content(&real_courses_dir()).await.unwrap();
    let (_, _, body) = get(routes(content), "/api/courses/essential-maths/roadmap").await;
    let golden = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures/roadmap-essential-maths.golden.json");
    if std::env::var("UPDATE_GOLDEN").as_deref() == Ok("1") {
        fs::write(&golden, serde_json::to_string_pretty(&body).unwrap() + "\n").unwrap();
    }
    let want: Value = serde_json::from_str(&fs::read_to_string(&golden).unwrap()).unwrap();
    assert_eq!(body, want);
}

#[tokio::test]
async fn a_course_without_a_roadmap_answers_with_its_published_seasons() {
    let tmp = tempfile::tempdir().unwrap();
    small_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    let (status, _, body) = get(routes(content), "/api/courses/c1/roadmap").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        body,
        json!({"seasons": [{"number": 1, "title": "S1", "room": null, "stops": [
            {"number": 1, "title": "E1", "lesson": "L1", "episode": "e1"}
        ]}]})
    );
}

#[tokio::test]
async fn a_roadmap_adds_the_seasons_still_to_come() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = small_campus(tmp.path());
    write_roadmap(
        &dir,
        &json!([
            {"title": "S1", "room": "the pantry", "stops": [{"episode": "e1"}]},
            {"title": "S2", "room": "the prep table", "stops": [{"title": "E2", "lesson": "L2"}]},
        ]),
    );
    let content = load_content(tmp.path()).await.unwrap();
    let (_, _, body) = get(routes(content), "/api/courses/c1/roadmap").await;
    assert_eq!(
        body["seasons"][1],
        json!({"number": 2, "title": "S2", "room": "the prep table", "stops": [
            {"number": 1, "title": "E2", "lesson": "L2", "episode": null}
        ]})
    );
}

#[tokio::test]
async fn a_stop_naming_an_episode_its_season_lacks_refuses_the_load() {
    for seasons in [
        json!([{"title": "S1", "room": "r", "stops": [{"episode": "e9"}]}]),
        json!([
            {"title": "S1", "room": "r", "stops": [{"title": "T", "lesson": "L"}]},
            {"title": "S2", "room": "r", "stops": [{"episode": "e1"}]},
        ]),
        // Every published episode is on the map, once, ahead of the stops still to come.
        json!([{"title": "S1", "room": "r", "stops": [{"title": "T", "lesson": "L"}]}]),
        json!([{"title": "S1", "room": "r", "stops": [{"title": "T", "lesson": "L"}, {"episode": "e1"}]}]),
        json!([{"title": "S1", "room": "r", "stops": [{"episode": "e1"}, {"episode": "e1"}]}]),
    ] {
        let tmp = tempfile::tempdir().unwrap();
        let dir = small_campus(tmp.path());
        write_roadmap(&dir, &seasons);
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(
            matches!(&err, LoadError::Invalid { path, .. } if path.ends_with("roadmap.json")),
            "{seasons}: {err}"
        );
    }
}

#[tokio::test]
async fn a_roadmap_with_fewer_seasons_than_the_course_refuses_the_load() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = small_campus(tmp.path());
    // A second published season, s2 with e2, that the map leaves out.
    let mut course: Value =
        serde_json::from_str(&fs::read_to_string(dir.join("course.json")).unwrap()).unwrap();
    course["seasons"].as_array_mut().unwrap().push(json!({"slug": "s2", "title": "S2", "episodes": [{"slug": "e2", "title": "E2", "lesson": "L2"}]}));
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    let ep = dir.join("episodes/e2");
    fs::create_dir_all(&ep).unwrap();
    for name in ["lecture", "handout", "deck"] {
        fs::write(ep.join(format!("{name}.json")), "{}").unwrap();
    }
    write_roadmap(
        &dir,
        &json!([{"title": "S1", "room": "r", "stops": [{"episode": "e1"}]}]),
    );
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, .. } if path.ends_with("roadmap.json")),
        "{err}"
    );
}

#[tokio::test]
async fn a_roadmap_that_is_not_json_refuses_the_load() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = small_campus(tmp.path());
    fs::write(dir.join("roadmap.json"), "{ not json").unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Parse { path, .. } if path.ends_with("roadmap.json")),
        "{err}"
    );
}

#[tokio::test]
async fn an_unknown_course_has_no_roadmap() {
    let tmp = tempfile::tempdir().unwrap();
    small_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    let (status, _, body) = get(routes(content), "/api/courses/nope/roadmap").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"error": "roadmap"}));
}
