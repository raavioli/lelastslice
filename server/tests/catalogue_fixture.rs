//! A format version 1 fixture of 2 schools, 3 courses, 4 seasons and 10
//! episodes. The golden file pins the exact response bytes. It was first
//! captured from the sqlx implementation (format version 0), and regenerated
//! for format version 1 only after the tests in api.rs pinned the new
//! behaviour (campus order, places, prerequisites).

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::path::Path;
use std::sync::Arc;
use std::sync::atomic::{AtomicUsize, Ordering};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::TestDb;
use common::app;
use http_body_util::BodyExt as _;
use lelastslice_server::load_courses;
use tower::ServiceExt as _;

fn fixtures() -> std::path::PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures")
}

async fn catalogue_bytes(app: axum::Router) -> Vec<u8> {
    let res = app
        .oneshot(Request::get("/api/catalogue").body(Body::empty()).unwrap())
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::OK);
    res.into_body().collect().await.unwrap().to_bytes().to_vec()
}

#[tokio::test]
async fn catalogue_matches_the_golden_bytes() {
    let db = TestDb::migrated().await;
    let n = load_courses(&db.conn, &fixtures().join("courses"))
        .await
        .unwrap();
    assert_eq!(n, 3);
    let got = catalogue_bytes(app(db.conn.clone())).await;
    let want = std::fs::read(fixtures().join("catalogue.golden.json")).unwrap();
    assert_eq!(
        String::from_utf8_lossy(&got),
        String::from_utf8_lossy(&want)
    );
    assert_eq!(got, want);
}

#[tokio::test]
async fn catalogue_request_runs_a_bounded_number_of_queries() {
    let db = TestDb::migrated().await;
    load_courses(&db.conn, &fixtures().join("courses"))
        .await
        .unwrap();
    let count = Arc::new(AtomicUsize::new(0));
    let mut counted = db.conn.clone();
    let c = count.clone();
    counted.set_metric_callback(move |_| {
        c.fetch_add(1, Ordering::SeqCst);
    });
    catalogue_bytes(app(counted)).await;
    // One query per level, however many rows there are (10 episodes here):
    // schools, courses, prerequisites, seasons, episodes.
    assert_eq!(count.load(Ordering::SeqCst), 5);
}
