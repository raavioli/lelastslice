//! The practice test API: `GET /api/courses/{course}/seasons/{season}/test`
//! and `GET /api/courses/{course}/test`, each course's season tests and
//! final test, read once from the course folder beside the episode content
//! (docs/specs/practice-tests.md). A season with no published episode has no
//! test, and a course with no published episode has no final.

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
use lelastslice_server::content::{load_content, routes};
use serde_json::{Value, json};
use tower::ServiceExt as _;

fn real_courses_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../courses")
}

fn read_json(path: &Path) -> Value {
    serde_json::from_str(&fs::read_to_string(path).unwrap()).unwrap()
}

fn golden(name: &str) -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("tests/fixtures")
        .join(name)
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

/// A test whose prompt names `who`, so each served document is its own.
fn a_test(who: &str) -> Value {
    json!({"questions": [{
        "id": "question-1", "kind": "number", "prompt": format!("Asked by {who}?"),
        "answer": 1, "tolerance": 0, "episode": "e1", "fact": "fact-1"
    }]})
}

/// A campus of one course, c1, with seasons s1 and s2 of one episode each
/// (e1, e2) and a planned season s3 with no episode. Every test file is
/// written, the planned season's too, and each holds its own document, so
/// only the plan decides what is served and a mix up shows.
fn campus(root: &Path) -> PathBuf {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["c1"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = json!({
        "formatVersion": 1, "slug": "c1", "title": "C1", "school": "sch", "prerequisites": [],
        "seasons": [
            {"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]},
            {"slug": "s2", "title": "S2", "episodes": [{"slug": "e2", "title": "E2", "lesson": "L2"}]},
            {"slug": "s3", "title": "S3", "episodes": []}
        ]
    });
    let dir = root.join("c1");
    fs::create_dir_all(&dir).unwrap();
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    for episode in ["e1", "e2"] {
        let ep = dir.join("episodes").join(episode);
        fs::create_dir_all(&ep).unwrap();
        for name in ["lecture", "handout", "deck"] {
            fs::write(ep.join(format!("{name}.json")), "{}").unwrap();
        }
    }
    for season in ["s1", "s2", "s3"] {
        let folder = dir.join("seasons").join(season);
        fs::create_dir_all(&folder).unwrap();
        fs::write(folder.join("test.json"), a_test(season).to_string()).unwrap();
    }
    fs::write(dir.join("test.json"), a_test("final").to_string()).unwrap();
    dir
}

/// The sample course's season 1 test, pinned in a golden file.
/// `UPDATE_GOLDEN=1` rewrites it.
#[tokio::test]
async fn the_sample_season_test_matches_its_golden_file() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (status, kind, body) = get(router, "/api/courses/sample/seasons/season-1/test").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(kind.as_deref(), Some("application/json"));
    let file = golden("test-sample-season-1.golden.json");
    if std::env::var("UPDATE_GOLDEN").as_deref() == Ok("1") {
        fs::write(&file, serde_json::to_string_pretty(&body).unwrap() + "\n").unwrap();
    }
    assert_eq!(body, read_json(&file));
}

/// The sample course's season 2 test and final, pinned in golden files.
/// `UPDATE_GOLDEN=1` rewrites them.
#[tokio::test]
async fn the_other_sample_tests_match_their_golden_files() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    for (uri, name) in [
        (
            "/api/courses/sample/seasons/season-2/test",
            "test-sample-season-2.golden.json",
        ),
        ("/api/courses/sample/test", "test-sample-final.golden.json"),
    ] {
        let (status, _, body) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::OK, "{uri}");
        let file = golden(name);
        if std::env::var("UPDATE_GOLDEN").as_deref() == Ok("1") {
            fs::write(&file, serde_json::to_string_pretty(&body).unwrap() + "\n").unwrap();
        }
        assert_eq!(body, read_json(&file), "{uri}");
    }
}

/// The real course's final test, pinned in a golden file. `UPDATE_GOLDEN=1`
/// rewrites it.
#[tokio::test]
async fn the_real_final_test_matches_its_golden_file() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (status, kind, body) = get(router, "/api/courses/essential-maths/test").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(kind.as_deref(), Some("application/json"));
    let file = golden("test-essential-maths-final.golden.json");
    if std::env::var("UPDATE_GOLDEN").as_deref() == Ok("1") {
        fs::write(&file, serde_json::to_string_pretty(&body).unwrap() + "\n").unwrap();
    }
    assert_eq!(body, read_json(&file));
}

#[tokio::test]
async fn a_served_test_carries_its_answers_for_the_client_to_check() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (_, _, body) = get(router, "/api/courses/sample/seasons/season-1/test").await;
    let questions = body["questions"].as_array().unwrap();
    assert!(!questions.is_empty());
    assert!(questions.iter().all(|q| q.get("answer").is_some()));
}

#[tokio::test]
async fn a_published_season_and_its_course_serve_their_tests() {
    let tmp = tempfile::tempdir().unwrap();
    campus(tmp.path());
    let router = routes(load_content(tmp.path()).await.unwrap());
    for (uri, who) in [
        ("/api/courses/c1/seasons/s1/test", "s1"),
        ("/api/courses/c1/seasons/s2/test", "s2"),
        ("/api/courses/c1/test", "final"),
    ] {
        let (status, _, body) = get(router.clone(), uri).await;
        assert_eq!((status, body), (StatusCode::OK, a_test(who)), "{uri}");
    }
}

#[tokio::test]
async fn a_season_with_no_published_episode_has_no_test() {
    let tmp = tempfile::tempdir().unwrap();
    campus(tmp.path());
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, _, body) = get(router, "/api/courses/c1/seasons/s3/test").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"error": "test"}));
}

#[tokio::test]
async fn a_course_with_no_published_episode_has_no_final() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = campus(tmp.path());
    let course = json!({
        "formatVersion": 1, "slug": "c1", "title": "C1", "school": "sch", "prerequisites": [],
        "seasons": [{"slug": "s1", "title": "S1", "episodes": []}]
    });
    fs::write(dir.join("course.json"), course.to_string()).unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, _, body) = get(router, "/api/courses/c1/test").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body, json!({"error": "test"}));
}

#[tokio::test]
async fn an_unknown_course_or_season_has_no_test() {
    let tmp = tempfile::tempdir().unwrap();
    campus(tmp.path());
    let router = routes(load_content(tmp.path()).await.unwrap());
    for uri in [
        "/api/courses/nope/test",
        "/api/courses/nope/seasons/s1/test",
        "/api/courses/c1/seasons/nope/test",
    ] {
        let (status, _, body) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert_eq!(body, json!({"error": "test"}), "{uri}");
    }
}

#[tokio::test]
async fn a_published_season_without_a_test_file_has_no_test() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = campus(tmp.path());
    fs::remove_file(dir.join("seasons/s1/test.json")).unwrap();
    fs::remove_file(dir.join("test.json")).unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    for uri in ["/api/courses/c1/seasons/s1/test", "/api/courses/c1/test"] {
        let (status, _, _) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
    }
}

#[tokio::test]
async fn a_held_test_file_that_is_not_an_object_refuses_the_load() {
    for bad in ["[]", "not json"] {
        for target in ["seasons/s1/test.json", "test.json"] {
            let tmp = tempfile::tempdir().unwrap();
            let dir = campus(tmp.path());
            fs::write(dir.join(target), bad).unwrap();
            let err = load_content(tmp.path()).await;
            assert!(err.is_err(), "{bad:?} in {target} must refuse the load");
        }
    }
}

#[tokio::test]
async fn a_bad_test_file_in_a_planned_season_is_never_read() {
    let tmp = tempfile::tempdir().unwrap();
    let dir = campus(tmp.path());
    fs::write(dir.join("seasons/s3/test.json"), "not json").unwrap();
    assert!(load_content(tmp.path()).await.is_ok());
}

#[tokio::test]
async fn a_folder_named_test_json_refuses_the_load() {
    for target in ["seasons/s1/test.json", "test.json"] {
        let tmp = tempfile::tempdir().unwrap();
        let dir = campus(tmp.path());
        fs::remove_file(dir.join(target)).unwrap();
        fs::create_dir(dir.join(target)).unwrap();
        let err = load_content(tmp.path()).await;
        assert!(err.is_err(), "a folder at {target} must refuse the load");
    }
}

#[cfg(unix)]
mod dangling {
    use super::*;

    fn link_to_nothing(path: &Path) {
        let _ = fs::remove_file(path);
        std::os::unix::fs::symlink(path.with_file_name("missing.json"), path).unwrap();
    }

    #[tokio::test]
    async fn a_dangling_link_as_a_held_test_file_refuses_the_load() {
        for target in ["seasons/s1/test.json", "test.json"] {
            let tmp = tempfile::tempdir().unwrap();
            let dir = campus(tmp.path());
            link_to_nothing(&dir.join(target));
            assert!(
                load_content(tmp.path()).await.is_err(),
                "a dangling link at {target} must refuse the load"
            );
        }
    }

    /// A named pipe would block a read for ever, so a hang here, caught by
    /// the wait, means the regular file check is gone.
    #[tokio::test]
    async fn a_named_pipe_as_a_held_test_file_refuses_the_load_without_hanging() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = campus(tmp.path());
        let pipe = dir.join("seasons/s1/test.json");
        fs::remove_file(&pipe).unwrap();
        let made = std::process::Command::new("mkfifo")
            .arg(&pipe)
            .status()
            .unwrap();
        assert!(made.success());
        // The load runs on its own thread and runtime, so a hang costs only
        // that thread and the test fails on the wait, not the whole run.
        let root = tmp.path().to_path_buf();
        let (tx, rx) = std::sync::mpsc::channel();
        std::thread::spawn(move || {
            let rt = tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .unwrap();
            let _ = tx.send(rt.block_on(load_content(&root)).is_err());
        });
        let refused = rx
            .recv_timeout(std::time::Duration::from_secs(5))
            .expect("the load hung on a named pipe");
        assert!(refused);
    }

    #[tokio::test]
    async fn a_dangling_link_in_a_planned_season_still_loads() {
        let tmp = tempfile::tempdir().unwrap();
        let dir = campus(tmp.path());
        link_to_nothing(&dir.join("seasons/s3/test.json"));
        assert!(load_content(tmp.path()).await.is_ok());
    }
}
