mod common;

use std::fs;
use std::path::{Path, PathBuf};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::TestDb;
use http_body_util::BodyExt;
use lelastslice_server::entities::episode;
use lelastslice_server::{app, load_courses};
use sea_orm::{DatabaseConnection, EntityTrait, PaginatorTrait};
use serde_json::{Value, json};
use tower::ServiceExt;

fn real_courses_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../courses")
}

async fn get(pool: &DatabaseConnection, uri: &str) -> (StatusCode, Vec<u8>) {
    let res = app(pool.clone())
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let body = res.into_body().collect().await.unwrap().to_bytes();
    (status, body.to_vec())
}

async fn catalogue(pool: &DatabaseConnection) -> Value {
    let (status, body) = get(pool, "/api/catalogue").await;
    assert_eq!(status, StatusCode::OK);
    serde_json::from_slice(&body).unwrap()
}

fn write_course(root: &Path, folder: &str, json: &str) -> PathBuf {
    let dir = root.join(folder);
    fs::create_dir_all(&dir).unwrap();
    let file = dir.join("course.json");
    fs::write(&file, json).unwrap();
    file
}

fn simple_course(slug: &str, title: &str, school: &str, school_title: &str) -> String {
    json!({
        "formatVersion": 0,
        "slug": slug,
        "title": title,
        "school": {"slug": school, "title": school_title},
        "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1"}]}]
    })
    .to_string()
}

#[tokio::test]
async fn healthz_returns_ok() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let (status, body) = get(&pool, "/healthz").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, b"ok");
}

#[tokio::test]
async fn real_sample_course_is_served_exactly() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    let expected = json!({"schools": [{
        "slug": "sample-school",
        "title": "Sample School",
        "courses": [{
            "slug": "sample",
            "title": "Sample Course",
            "seasons": [
                {"slug": "season-1", "title": "Season 1", "episodes": [
                    {"slug": "episode-1", "title": "Episode 1"},
                    {"slug": "episode-2", "title": "Episode 2"}
                ]},
                {"slug": "season-2", "title": "Season 2", "episodes": [
                    {"slug": "episode-3", "title": "Episode 3"}
                ]}
            ]
        }]
    }]});
    assert_eq!(catalogue(&pool).await, expected);
}

#[tokio::test]
async fn two_courses_share_one_school_ordered_by_title() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_course(
        tmp.path(),
        "a",
        &simple_course("zeta", "Zeta", "sch", "School"),
    );
    write_course(
        tmp.path(),
        "b",
        &simple_course("alpha", "Alpha", "sch", "School"),
    );
    load_courses(&pool, tmp.path()).await.unwrap();
    let cat = catalogue(&pool).await;
    let schools = cat["schools"].as_array().unwrap();
    assert_eq!(schools.len(), 1);
    let titles: Vec<&str> = schools[0]["courses"]
        .as_array()
        .unwrap()
        .iter()
        .map(|c| c["title"].as_str().unwrap())
        .collect();
    assert_eq!(titles, ["Alpha", "Zeta"]);
}

#[tokio::test]
async fn folder_without_course_json_is_skipped() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    fs::create_dir_all(tmp.path().join("no-manifest")).unwrap();
    write_course(
        tmp.path(),
        "real",
        &simple_course("c", "C", "sch", "School"),
    );
    let n = load_courses(&pool, tmp.path()).await.unwrap();
    assert_eq!(n, 1);
    let cat = catalogue(&pool).await;
    assert_eq!(cat["schools"][0]["courses"].as_array().unwrap().len(), 1);
}

#[tokio::test]
async fn malformed_course_json_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    let file = write_course(tmp.path(), "bad", "{ not json");
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    assert!(
        err.to_string().contains(&file.display().to_string()),
        "{err}"
    );
}

#[tokio::test]
async fn format_version_one_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    let body = simple_course("c", "C", "sch", "School")
        .replace("\"formatVersion\":0", "\"formatVersion\":1");
    let file = write_course(tmp.path(), "v1", &body);
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    assert!(
        err.to_string().contains(&file.display().to_string()),
        "{err}"
    );
}

#[tokio::test]
async fn loading_twice_replaces_not_appends() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    let first = catalogue(&pool).await;
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    assert_eq!(catalogue(&pool).await, first);
    let episodes = episode::Entity::find().count(&pool).await.unwrap();
    assert_eq!(episodes, 3);
}
