//! The episode content API, `GET /api/courses/{course}/episodes/{episode}`:
//! the lecture, handout and deck of every listed episode, read once from the
//! course folder (docs/specs/episode-pages.md, "Content: one endpoint").

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use common::{MemoryMailer, TestDb, test_config};
use http_body_util::BodyExt as _;
use lelastslice_server::auth::Auth;
use lelastslice_server::content::{Content, load_content, routes};
use lelastslice_server::mail::Mailer;
use lelastslice_server::payments::Payments;
use lelastslice_server::{LoadError, app_with_content, entities, load_courses_and_content};
use sea_orm::EntityTrait as _;
use serde_json::{Value, json};
use tower::ServiceExt as _;

fn real_courses_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../courses")
}

fn read_json(path: &Path) -> Value {
    serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap()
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
    let value = if body.is_empty() {
        Value::Null
    } else {
        serde_json::from_slice(&body).unwrap()
    };
    (status, kind, value)
}

const EP_1_2: &str = "/api/courses/essential-maths/episodes/floating-point-and-quantization";
const FIGURE: &str = "/api/courses/sample/episodes/episode-2/figures/two-arrows.svg";

#[tokio::test]
async fn a_real_episode_is_served_whole_with_its_place_in_the_course() {
    let content = load_content(&real_courses_dir()).await.unwrap();
    let (status, kind, body) = get(routes(content), EP_1_2).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(kind.as_deref(), Some("application/json"));
    let ep = real_courses_dir().join("essential-maths/episodes/floating-point-and-quantization");
    assert_eq!(
        body,
        json!({
            "school": {"slug": "mathematics", "title": "Mathematics"},
            "course": {"slug": "essential-maths", "title": "Essential Maths and Stats"},
            "season": {"slug": "season-1", "title": "The Pantry Scales", "number": 1},
            "episode": {
                "slug": "floating-point-and-quantization",
                "title": "The Scale That Rounded the Salt to Nothing",
                "lesson": "Floating point and quantization",
                "number": 2
            },
            "lecture": read_json(&ep.join("lecture.json")),
            "handout": read_json(&ep.join("handout.json")),
            "deck": read_json(&ep.join("deck.json")),
            "needs": [],
        })
    );
}

/// Every episode the real `course.json` files list, as (course, episode,
/// season number, episode number), read from the files so a new episode
/// needs no change here.
fn listed_episodes() -> Vec<(String, String, usize, usize)> {
    let mut out = Vec::new();
    let mut dirs: Vec<_> = fs::read_dir(real_courses_dir())
        .unwrap()
        .map(|e| e.unwrap().path())
        .filter(|p| p.join("course.json").is_file())
        .collect();
    dirs.sort();
    for dir in dirs {
        let course = read_json(&dir.join("course.json"));
        for (si, s) in course["seasons"].as_array().unwrap().iter().enumerate() {
            for (ei, e) in s["episodes"].as_array().unwrap().iter().enumerate() {
                out.push((
                    course["slug"].as_str().unwrap().to_owned(),
                    e["slug"].as_str().unwrap().to_owned(),
                    si + 1,
                    ei + 1,
                ));
            }
        }
    }
    out
}

#[tokio::test]
async fn every_listed_episode_is_served_and_numbered_within_its_season() {
    let content = load_content(&real_courses_dir()).await.unwrap();
    let listed = listed_episodes();
    // Both real courses, so the count below is not vacuous.
    assert!(listed.len() >= 5, "{listed:?}");
    assert_eq!(content.episode_count(), listed.len());
    let router = routes(content);
    for (course, episode, season, number) in listed {
        let uri = format!("/api/courses/{course}/episodes/{episode}");
        let (status, _, body) = get(router.clone(), &uri).await;
        assert_eq!(status, StatusCode::OK, "{uri}");
        assert_eq!(body["season"]["number"], season, "{uri}");
        assert_eq!(body["episode"]["number"], number, "{uri}");
    }
}

/// The answer for the sample course's episode 2, pinned in a golden file
/// that the web app's test fixture is also checked against
/// (`apps/web/src/episode/fixture.test.ts`). `UPDATE_GOLDEN=1` rewrites it.
#[tokio::test]
async fn the_sample_episode_2_answer_matches_its_golden_file() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (_, _, body) = get(router, "/api/courses/sample/episodes/episode-2").await;
    let golden =
        Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/episode-sample-2.golden.json");
    if std::env::var("UPDATE_GOLDEN").as_deref() == Ok("1") {
        fs::write(&golden, serde_json::to_string_pretty(&body).unwrap() + "\n").unwrap();
    }
    assert_eq!(body, read_json(&golden));
}

#[tokio::test]
async fn a_slug_that_is_not_a_plain_slug_is_refused_and_named() {
    for bad in ["../x", "E1", "a/b", "a--b", ""] {
        let tmp = tempfile::tempdir().unwrap();
        small_campus(tmp.path());
        let file = tmp.path().join("c1/course.json");
        let mut course = read_json(&file);
        course["seasons"][0]["episodes"][0]["slug"] = json!(bad);
        fs::write(&file, course.to_string()).unwrap();
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(
            matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("c1/course.json") && reason.contains(&format!("{bad:?}"))),
            "{bad}: {err}"
        );
    }
}

#[tokio::test]
async fn a_course_in_a_folder_not_named_for_its_slug_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    small_campus(tmp.path());
    fs::rename(tmp.path().join("c1"), tmp.path().join("other")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("other/course.json") && reason.contains("folder")),
        "{err}"
    );
}

#[tokio::test]
async fn needs_links_carry_the_titles_and_school_of_the_episode_they_name() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (_, _, body) = get(router.clone(), "/api/courses/sample/episodes/episode-2").await;
    assert_eq!(
        body["needs"],
        json!([{
            "school": "sample-school",
            "course": {"slug": "sample", "title": "Sample Course"},
            "episode": {"slug": "episode-1", "title": "Episode 1"}
        }])
    );
    let (_, _, body) = get(router, EP_1_2).await;
    assert_eq!(body["needs"], json!([]));
}

#[tokio::test]
async fn a_need_that_names_no_listed_episode_is_left_out() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    fs::write(
        ep.join("lecture.json"),
        json!({"needs": [
            {"course": "c1", "episode": "e1"},
            {"course": "c1", "episode": "gone"},
            {"course": "nope", "episode": "e1"}
        ]})
        .to_string(),
    )
    .unwrap();
    let (_, _, body) = get(
        routes(load_content(tmp.path()).await.unwrap()),
        "/api/courses/c1/episodes/e1",
    )
    .await;
    assert_eq!(
        body["needs"],
        json!([{
            "school": "sch",
            "course": {"slug": "c1", "title": "C1"},
            "episode": {"slug": "e1", "title": "E1"}
        }])
    );
}

#[tokio::test]
async fn an_unknown_course_or_episode_is_not_found() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    for uri in [
        "/api/courses/nope/episodes/episode-1",
        "/api/courses/essential-maths/episodes/nope",
        // An episode of another course.
        "/api/courses/sample/episodes/logs-turn-products-into-sums",
    ] {
        let (status, _, body) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert_eq!(body, json!({"error": "episode"}), "{uri}");
    }
}

/// A campus of one school and one course `c1` whose season lists `e1`, with
/// all three episode files written.
fn small_campus(root: &Path) -> PathBuf {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["c1"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = json!({
        "formatVersion": 1, "slug": "c1", "title": "C1", "school": "sch", "prerequisites": [],
        "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]}]
    });
    fs::create_dir_all(root.join("c1")).unwrap();
    fs::write(root.join("c1/course.json"), course.to_string()).unwrap();
    let ep = root.join("c1/episodes/e1");
    fs::create_dir_all(&ep).unwrap();
    for name in ["lecture", "handout", "deck"] {
        fs::write(
            ep.join(format!("{name}.json")),
            json!({"name": name}).to_string(),
        )
        .unwrap();
    }
    ep
}

#[tokio::test]
async fn a_small_campus_loads_and_serves_its_one_episode() {
    let tmp = tempfile::tempdir().unwrap();
    small_campus(tmp.path());
    let content = load_content(tmp.path()).await.unwrap();
    assert_eq!(content.episode_count(), 1);
    let (status, _, body) = get(routes(content), "/api/courses/c1/episodes/e1").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["deck"], json!({"name": "deck"}));
}

#[tokio::test]
async fn a_missing_episode_file_refuses_the_load_and_names_it() {
    for name in ["lecture.json", "handout.json", "deck.json"] {
        let tmp = tempfile::tempdir().unwrap();
        let ep = small_campus(tmp.path());
        fs::remove_file(ep.join(name)).unwrap();
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(
            matches!(&err, LoadError::Io { path, .. } if path.ends_with(name)),
            "{name}: {err}"
        );
        assert!(err.to_string().contains(name), "{err}");
    }
}

#[tokio::test]
async fn an_episode_file_that_is_not_a_json_object_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    fs::write(ep.join("handout.json"), "{ not json").unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Parse { path, .. } if path.ends_with("handout.json")),
        "{err}"
    );

    fs::write(ep.join("handout.json"), "[1, 2]").unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, .. } if path.ends_with("handout.json")),
        "{err}"
    );
}

#[tokio::test]
async fn a_campus_the_catalogue_load_refuses_is_refused_here_too() {
    let tmp = tempfile::tempdir().unwrap();
    small_campus(tmp.path());
    fs::write(
        tmp.path().join("campus.json"),
        json!({"formatVersion": 1, "schools": []}).to_string(),
    )
    .unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(matches!(err, LoadError::Invalid { .. }), "{err}");
}

fn auth() -> Auth {
    let mailer: Arc<dyn Mailer> = Arc::new(MemoryMailer::default());
    Auth::new(test_config(), Some(mailer)).unwrap()
}

#[tokio::test]
async fn the_app_serves_the_content_it_is_given_and_none_without_it() {
    let db = TestDb::migrated().await;
    let content = load_content(&real_courses_dir()).await.unwrap();
    let full = app_with_content(db.conn.clone(), auth(), Payments::default(), content);
    let (status, _, body) = get(full.clone(), EP_1_2).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["episode"]["number"], 2);
    // A still figure, through the whole app, keeps its headers.
    let res = full
        .oneshot(Request::get(FIGURE).body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    assert_eq!(res.headers()[header::CONTENT_TYPE], "image/svg+xml");
    assert_eq!(res.headers()[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
    assert!(res.headers().contains_key(header::CONTENT_SECURITY_POLICY));

    let bare = lelastslice_server::app(db.conn.clone(), auth());
    let (status, _, _) = get(bare.clone(), EP_1_2).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    let (status, _, body) = get(bare, FIGURE).await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"error": "figure"}));
    assert_eq!(Content::default().episode_count(), 0);
    assert_eq!(Content::default().figure_count(), 0);
}

#[tokio::test]
async fn one_read_loads_both_and_an_episode_error_leaves_the_catalogue_as_it_was() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let (courses, content) = load_courses_and_content(&db.conn, tmp.path())
        .await
        .unwrap();
    assert_eq!((courses, content.episode_count()), (1, 1));

    // A new course title and a broken deck: refused before the database is touched.
    let file = tmp.path().join("c1/course.json");
    let mut course = read_json(&file);
    course["title"] = json!("Changed");
    fs::write(&file, course.to_string()).unwrap();
    fs::write(ep.join("deck.json"), "nope").unwrap();
    let err = load_courses_and_content(&db.conn, tmp.path())
        .await
        .unwrap_err();
    assert!(matches!(err, LoadError::Parse { .. }), "{err}");
    let titles: Vec<String> = entities::course::Entity::find()
        .all(&db.conn)
        .await
        .unwrap()
        .into_iter()
        .map(|c| c.title)
        .collect();
    assert_eq!(titles, ["C1"]);
}
