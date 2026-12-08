//! The course card fields in `/api/catalogue` (docs/specs/course-card.md): a
//! course's `code`, `summary` and `kitchenPicture` are served when its
//! course.json has them and absent, not null, when it has not; the picture
//! is an address, served as an inert SVG by the content routes.

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::fs;
use std::path::Path;

use axum::Router;
use axum::body::Body;
use axum::http::{Request, StatusCode, header};
use common::{TestDb, app};
use http_body_util::BodyExt as _;
use lelastslice_server::content::{load_content, routes};
use lelastslice_server::{LoadError, load_courses};
use serde_json::{Value, json};
use tower::ServiceExt as _;

const SVG: &str =
    r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0 L10 10"/></svg>"#;

/// A campus of one school with two planned courses: `full` has all three
/// card fields and its picture file, `bare` has none.
fn card_campus(root: &Path) {
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["full", "bare"]}
    ]});
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = |slug: &str| {
        json!({
            "formatVersion": 1, "slug": slug, "title": slug, "school": "sch", "prerequisites": [],
            "seasons": [{"slug": "s1", "title": "S1", "episodes": []}]
        })
    };
    let mut full = course("full");
    full["code"] = json!("MATH 101");
    full["summary"] = json!("Maths for people who cook.");
    full["kitchenPicture"] = json!({"file": "kitchen.svg", "alt": "A pizza cut into slices."});
    for (slug, doc) in [("full", full), ("bare", course("bare"))] {
        fs::create_dir_all(root.join(slug)).unwrap();
        fs::write(root.join(slug).join("course.json"), doc.to_string()).unwrap();
    }
    fs::create_dir_all(root.join("full/figures")).unwrap();
    fs::write(root.join("full/figures/kitchen.svg"), SVG).unwrap();
}

async fn get(router: Router, uri: &str) -> (StatusCode, axum::http::HeaderMap, Vec<u8>) {
    let res = router
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let headers = res.headers().clone();
    let body = res.into_body().collect().await.unwrap().to_bytes().to_vec();
    (status, headers, body)
}

/// The catalogue's two courses, `full` then `bare`.
async fn served_courses(root: &Path) -> (Value, Value) {
    let db = TestDb::migrated().await;
    load_courses(&db.conn, root).await.unwrap();
    let (status, _, body) = get(app(db.conn.clone()), "/api/catalogue").await;
    assert_eq!(status, StatusCode::OK);
    let catalogue: Value = serde_json::from_slice(&body).unwrap();
    let courses = &catalogue["schools"][0]["courses"];
    (courses[0].clone(), courses[1].clone())
}

#[tokio::test]
async fn the_catalogue_serves_the_card_fields_a_course_has() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let (full, _) = served_courses(tmp.path()).await;
    assert_eq!(full["slug"], "full");
    assert_eq!(full["code"], "MATH 101");
    assert_eq!(full["summary"], "Maths for people who cook.");
    assert_eq!(
        full["kitchenPicture"],
        json!({"src": "/api/courses/full/kitchen-picture", "alt": "A pizza cut into slices."})
    );
}

#[tokio::test]
async fn the_catalogue_omits_each_card_field_a_course_lacks() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let (_, bare) = served_courses(tmp.path()).await;
    assert_eq!(bare["slug"], "bare");
    let keys: Vec<&String> = bare.as_object().unwrap().keys().collect();
    for field in ["code", "summary", "kitchenPicture"] {
        assert!(
            !keys.iter().any(|k| *k == field),
            "{field} must be absent, not null: {bare}"
        );
    }
}

#[tokio::test]
async fn each_card_field_is_served_without_the_others() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let path = tmp.path().join("full/course.json");
    let mut doc: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
    doc.as_object_mut().unwrap().remove("summary");
    doc.as_object_mut().unwrap().remove("kitchenPicture");
    fs::write(&path, doc.to_string()).unwrap();
    let (full, _) = served_courses(tmp.path()).await;
    assert_eq!(full["code"], "MATH 101");
    assert!(full.get("summary").is_none() && full.get("kitchenPicture").is_none());
}

#[tokio::test]
async fn the_picture_address_serves_the_file_as_an_inert_svg() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let (full, _) = served_courses(tmp.path()).await;
    let address = full["kitchenPicture"]["src"].as_str().unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, headers, body) = get(router.clone(), address).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body, SVG.as_bytes());
    assert_eq!(headers[header::CONTENT_TYPE], "image/svg+xml");
    assert_eq!(headers[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
    assert_eq!(
        headers[header::CONTENT_SECURITY_POLICY],
        "default-src 'none'; style-src 'unsafe-inline'; sandbox"
    );
    // A course with no picture, a course that is not there, and every
    // other path under the picture's address answer 404, as a figure miss does.
    for uri in [
        "/api/courses/bare/kitchen-picture",
        "/api/courses/nope/kitchen-picture",
        "/api/courses/full/kitchen-picture/",
        "/api/courses/full/kitchen-picture/x",
        "/api/courses/full/kitchen-picture/a/b",
    ] {
        let (status, _, body) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert_eq!(body, br#"{"error":"figure"}"#, "{uri}");
    }
}

/// `course.json` of `full`, its `kitchenPicture` file set to `name`.
fn set_picture(root: &Path, name: &str) {
    set_field(root, "kitchenPicture", json!({"file": name, "alt": "A."}));
}

/// `course.json` of `full`, one top level key set.
fn set_field(root: &Path, key: &str, value: Value) {
    let path = root.join("full/course.json");
    let mut doc: Value = serde_json::from_str(&fs::read_to_string(&path).unwrap()).unwrap();
    doc[key] = value;
    fs::write(&path, doc.to_string()).unwrap();
}

#[tokio::test]
async fn a_missing_picture_file_refuses_the_load() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    set_picture(tmp.path(), "absent.svg");
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(matches!(err, LoadError::Io { .. }), "{err}");
}

#[tokio::test]
async fn a_badly_named_picture_refuses_the_load_though_the_file_exists() {
    // The named file is written inside the course folder, so only the name
    // rule can refuse it.
    for name in [
        "../escape.svg",
        "Kitchen.svg",
        "kitchen.png",
        "figures/kitchen.svg",
    ] {
        let tmp = tempfile::tempdir().unwrap();
        card_campus(tmp.path());
        set_picture(tmp.path(), name);
        let target = tmp.path().join("full/figures").join(name);
        fs::create_dir_all(target.parent().unwrap()).unwrap();
        fs::write(target, SVG).unwrap();
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(matches!(err, LoadError::Invalid { .. }), "{name}: {err}");
    }
}

#[tokio::test]
async fn the_picture_answer_carries_a_tag_and_a_cache_rule_and_answers_304() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let router = routes(load_content(tmp.path()).await.unwrap());
    let uri = "/api/courses/full/kitchen-picture";
    let (_, headers, _) = get(router.clone(), uri).await;
    let etag = headers[header::ETAG].to_str().unwrap().to_owned();
    assert!(etag.starts_with('"') && etag.ends_with('"'), "{etag}");
    assert_eq!(headers[header::CACHE_CONTROL], "public, max-age=300");
    let res = router
        .oneshot(
            Request::get(uri)
                .header(header::IF_NONE_MATCH, &etag)
                .body(Body::empty())
                .unwrap(),
        )
        .await
        .unwrap();
    assert_eq!(res.status(), StatusCode::NOT_MODIFIED);
    assert!(
        res.into_body()
            .collect()
            .await
            .unwrap()
            .to_bytes()
            .is_empty()
    );
}

#[cfg(unix)]
#[tokio::test]
async fn a_picture_that_is_a_link_or_lies_behind_one_refuses_the_load() {
    use std::os::unix::fs::symlink;
    let outside = tempfile::tempdir().unwrap();
    fs::write(outside.path().join("kitchen.svg"), SVG).unwrap();

    // The file itself is a link out of the course.
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    let file = tmp.path().join("full/figures/kitchen.svg");
    fs::remove_file(&file).unwrap();
    symlink(outside.path().join("kitchen.svg"), &file).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(matches!(err, LoadError::Invalid { .. }), "{err}");

    // The figures folder is a link out of the course.
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    fs::remove_dir_all(tmp.path().join("full/figures")).unwrap();
    symlink(outside.path(), tmp.path().join("full/figures")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(matches!(err, LoadError::Invalid { .. }), "{err}");
}

#[tokio::test]
async fn a_nul_in_a_card_field_refuses_the_load_before_the_database_does() {
    for (key, value) in [
        ("code", json!("MATH\u{0} 101")),
        ("summary", json!("\u{0}Pizza.")),
        (
            "kitchenPicture",
            json!({"file": "kitchen.svg", "alt": "A\u{0}."}),
        ),
    ] {
        let tmp = tempfile::tempdir().unwrap();
        card_campus(tmp.path());
        set_field(tmp.path(), key, value);
        let db = TestDb::migrated().await;
        let err = load_courses(&db.conn, tmp.path()).await.unwrap_err();
        match err {
            LoadError::Invalid { reason, path } => {
                assert!(reason.contains("NUL"), "{key}: {reason}");
                assert!(path.ends_with("full/course.json"), "{key}: {path:?}");
            }
            other => panic!("{key}: {other}"),
        }
    }
}

#[tokio::test]
async fn a_nul_in_the_picture_file_name_is_named_as_such() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    set_field(
        tmp.path(),
        "kitchenPicture",
        json!({"file": "kit\u{0}chen.svg", "alt": "A."}),
    );
    let db = TestDb::migrated().await;
    let err = load_courses(&db.conn, tmp.path()).await.unwrap_err();
    match err {
        LoadError::Invalid { reason, .. } => {
            assert!(reason.contains("NUL"), "{reason}");
            assert!(reason.contains("kitchenPicture file"), "{reason}");
        }
        other => panic!("{other}"),
    }
}

#[tokio::test]
async fn the_old_string_form_of_the_picture_is_refused_with_its_shape_named() {
    let tmp = tempfile::tempdir().unwrap();
    card_campus(tmp.path());
    set_field(tmp.path(), "kitchenPicture", json!("kitchen.svg"));
    let err = load_content(tmp.path()).await.unwrap_err();
    let text = err.to_string();
    assert!(matches!(err, LoadError::Parse { .. }), "{text}");
    assert!(
        text.contains("an object with file and alt"),
        "the message must name the shape: {text}"
    );
}
