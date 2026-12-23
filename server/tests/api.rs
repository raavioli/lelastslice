//! The catalogue API: `/healthz` and `/api/catalogue`, served from a loaded
//! course folder, in campus order.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::fs;
use std::path::{Path, PathBuf};

use axum::body::Body;
use axum::http::{Request, StatusCode};
use common::TestDb;
use common::app;
use http_body_util::BodyExt as _;
use lelastslice_server::entities::episode;
use lelastslice_server::load_courses;
use sea_orm::{
    ConnectionTrait as _, DatabaseConnection, DbBackend, EntityTrait as _, PaginatorTrait as _,
    Statement,
};
use serde_json::{Value, json};
use tower::ServiceExt as _;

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

fn write_campus(root: &Path, json: &Value) -> PathBuf {
    let file = root.join("campus.json");
    fs::write(&file, json.to_string()).unwrap();
    file
}

/// A campus.json of format version 1 with the given schools, in order.
fn campus(schools: Value) -> Value {
    json!({"formatVersion": 1, "schools": schools})
}

/// A school with a slot of its own: every school of `campus.json` carries one, and no two share it.
fn school(slug: &str, title: &str, courses: &[&str]) -> Value {
    static NEXT: std::sync::atomic::AtomicI32 = std::sync::atomic::AtomicI32::new(1);
    let i = -NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed);
    json!({"slug": slug, "title": title, "slot": {"i": i, "j": 0}, "courses": courses})
}

fn course_with(slug: &str, title: &str, school: &str, prerequisites: &[&str]) -> String {
    json!({
        "formatVersion": 1,
        "slug": slug,
        "title": title,
        "school": school,
        "prerequisites": prerequisites,
        "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]}]
    })
    .to_string()
}

fn simple_course(slug: &str, title: &str, school: &str) -> String {
    course_with(slug, title, school, &[])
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
async fn real_catalogue_is_served_exactly() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    let expected = json!({"schools": [{
        "slug": "sample-school",
        "title": "Sample School",
        "slot": {"i": -1, "j": 0},
        "hidden": true,
        "courses": [{
            "slug": "sample",
            "title": "Sample Course",
            "prerequisites": [],
            "seasons": [
                {"slug": "season-1", "title": "Season 1", "episodes": [
                    {"slug": "episode-1", "title": "Episode 1", "lesson": "Sample lesson one"},
                    {"slug": "episode-2", "title": "Episode 2", "lesson": "Sample lesson two"}
                ]},
                {"slug": "season-2", "title": "Season 2", "episodes": [
                    {"slug": "episode-3", "title": "Episode 3", "lesson": "Sample lesson three"}
                ]}
            ]
        }]
    }, {
        "slug": "mathematics",
        "title": "Mathematics",
        "slot": {"i": 0, "j": 1},
        "courses": [{
            "slug": "essential-maths",
            "title": "Essential Maths and Stats",
            "prerequisites": [],
            "seasons": [
                {"slug": "season-1", "title": "The Pantry Scales", "episodes": [
                    {"slug": "logs-turn-products-into-sums",
                     "title": "The Order Book That Ran Out of Zeros",
                     "lesson": "Logarithms turn products into sums"},
                    {"slug": "floating-point-and-quantization",
                     "title": "The Scale That Rounded the Salt to Nothing",
                     "lesson": "Floating point and quantization"}
                ]}
            ]
        }, {
            "slug": "math-101",
            "title": "MATH 101: Maths for AI, the essentials",
            "prerequisites": [],
            "seasons": [
                {"slug": "season-1", "title": "Lists and charts", "episodes": [
                    {"slug": "vectors",
                     "title": "Love the Margherita? Try the Loaded",
                     "lesson": "Vectors: lists of numbers, and similarity as direction"},
                    {"slug": "matrices",
                     "title": "The Chart With No Mushroom Column",
                     "lesson": "Matrices: one list into another, and the shapes must fit"},
                    {"slug": "rounding",
                     "title": "Same Click, Next Stretch",
                     "lesson": "Rounding: fixed significant bits, so most values round"},
                    {"slug": "logarithms",
                     "title": "The Call That Scored Zero Twice",
                     "lesson": "Logarithms: the log of a product is the sum of the logs"},
                    {"slug": "sequences",
                     "title": "Because You Added That",
                     "lesson": "Sequences: multiply each chance given what came before"},
                    {"slug": "softmax",
                     "title": "One Last Offer",
                     "lesson": "Softmax and temperature: scores become shares of one row"},
                    {"slug": "surprise",
                     "title": "And a Side Salad",
                     "lesson": "Surprise and entropy: the log of one over a chance"}
                ]}
            ]
        }]
    }]});
    assert_eq!(catalogue(&pool).await, expected);
}

#[tokio::test]
async fn two_courses_share_one_school_in_campus_order_not_title_order() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([school("sch", "School", &["zeta", "alpha"])])),
    );
    write_course(tmp.path(), "a", &simple_course("zeta", "Zeta", "sch"));
    write_course(tmp.path(), "b", &simple_course("alpha", "Alpha", "sch"));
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
    assert_eq!(titles, ["Zeta", "Alpha"]);
}

#[tokio::test]
async fn schools_follow_campus_order_not_title_order() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([
            school("s-z", "Zulu School", &["c1"]),
            school("s-a", "Alpha School", &["c2"]),
            school("s-m", "Mike School", &[]),
        ])),
    );
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s-z"));
    write_course(tmp.path(), "y", &simple_course("c2", "C2", "s-a"));
    load_courses(&pool, tmp.path()).await.unwrap();
    let cat = catalogue(&pool).await;
    let slugs: Vec<&str> = cat["schools"]
        .as_array()
        .unwrap()
        .iter()
        .map(|s| s["slug"].as_str().unwrap())
        .collect();
    assert_eq!(slugs, ["s-z", "s-a", "s-m"]);
    // A school that lists no course is still served, with an empty list.
    assert_eq!(cat["schools"][2]["courses"], json!([]));
}

#[tokio::test]
async fn school_slot_is_served_when_set_and_absent_while_the_columns_are_null() {
    use sea_orm::ConnectionTrait as _;
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    let mut one = school("s1", "One", &["c1"]);
    one["slot"] = json!({"i": -2, "j": 3});
    let mut two = school("s2", "Two", &["c2"]);
    two["slot"] = json!({"i": 0, "j": -1});
    write_campus(tmp.path(), &campus(json!([one, two])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    write_course(tmp.path(), "y", &simple_course("c2", "C2", "s2"));
    load_courses(&pool, tmp.path()).await.unwrap();
    // A database not imported since the slots migration: the school is there, its slot columns are null.
    pool.execute_unprepared("UPDATE schools SET slot_i = NULL, slot_j = NULL WHERE slug = 's2'")
        .await
        .unwrap();
    let cat = catalogue(&pool).await;
    assert_eq!(cat["schools"][0]["slot"], json!({"i": -2, "j": 3}));
    assert!(cat["schools"][1].get("slot").is_none(), "{cat}");
    // The old key is gone for good.
    assert!(cat["schools"][0].get("place").is_none(), "{cat}");
}

/// LLS-163 B0: a hidden school is imported, and the catalogue serves `hidden: true` on it and no key on the others.
#[tokio::test]
async fn a_hidden_school_is_imported_and_served_with_the_mark_and_the_others_without() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    let mut one = school("s1", "One", &["c1"]);
    one["hidden"] = json!(true);
    let mut two = school("s2", "Two", &["c2"]);
    two["hidden"] = json!(false);
    let three = school("s3", "Three", &["c3"]);
    write_campus(tmp.path(), &campus(json!([one, two, three])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    write_course(tmp.path(), "y", &simple_course("c2", "C2", "s2"));
    write_course(tmp.path(), "z", &simple_course("c3", "C3", "s3"));
    assert_eq!(load_courses(&pool, tmp.path()).await.unwrap(), 3);
    let cat = catalogue(&pool).await;
    assert_eq!(cat["schools"][0]["hidden"], json!(true), "{cat}");
    assert!(cat["schools"][1].get("hidden").is_none(), "{cat}");
    assert!(cat["schools"][2].get("hidden").is_none(), "{cat}");
    // A hidden school keeps its courses: they are still served at their addresses.
    assert_eq!(cat["schools"][0]["courses"][0]["slug"], "c1", "{cat}");
}

/// LLS-163 B0: importing again with `hidden` false, or the key left out, clears the mark (the import replaces every school row).
#[tokio::test]
async fn importing_a_hidden_school_again_with_hidden_false_or_no_key_clears_the_mark() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    let mut hidden = school("s1", "One", &["c1"]);
    hidden["hidden"] = json!(true);
    write_campus(tmp.path(), &campus(json!([hidden])));
    assert_eq!(load_courses(&pool, tmp.path()).await.unwrap(), 1);
    assert_eq!(catalogue(&pool).await["schools"][0]["hidden"], json!(true));
    // Flipped to false.
    let mut shown = school("s1", "One", &["c1"]);
    shown["hidden"] = json!(false);
    write_campus(tmp.path(), &campus(json!([shown])));
    assert_eq!(load_courses(&pool, tmp.path()).await.unwrap(), 1);
    let cat = catalogue(&pool).await;
    assert!(cat["schools"][0].get("hidden").is_none(), "{cat}");
    // Hidden again, then the key left out.
    let mut hidden = school("s1", "One", &["c1"]);
    hidden["hidden"] = json!(true);
    write_campus(tmp.path(), &campus(json!([hidden])));
    assert_eq!(load_courses(&pool, tmp.path()).await.unwrap(), 1);
    assert_eq!(catalogue(&pool).await["schools"][0]["hidden"], json!(true));
    write_campus(tmp.path(), &campus(json!([school("s1", "One", &["c1"])])));
    assert_eq!(load_courses(&pool, tmp.path()).await.unwrap(), 1);
    let cat = catalogue(&pool).await;
    assert!(cat["schools"][0].get("hidden").is_none(), "{cat}");
}

#[tokio::test]
async fn a_school_whose_hidden_is_not_a_boolean_is_refused_and_the_file_named() {
    let db = TestDb::migrated().await;
    // A string, a number and a null are all refused, as the schema refuses them.
    for value in [json!("yes"), json!(1), json!(null)] {
        let tmp = tempfile::tempdir().unwrap();
        let mut bad = school("s1", "One", &["c1"]);
        bad["hidden"] = value.clone();
        write_campus(tmp.path(), &campus(json!([bad])));
        write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
        let err = load_courses(&db.conn, tmp.path())
            .await
            .unwrap_err()
            .to_string();
        assert!(err.contains("campus.json"), "{value}: {err}");
        assert!(err.contains("invalid type"), "{value}: {err}");
    }
}

#[tokio::test]
async fn an_unknown_school_key_is_still_refused_beside_hidden() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let mut odd = school("s1", "One", &["c1"]);
    odd["hidden"] = json!(true);
    odd["secret"] = json!(true);
    write_campus(tmp.path(), &campus(json!([odd])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    let err = load_courses(&db.conn, tmp.path())
        .await
        .unwrap_err()
        .to_string();
    assert!(err.contains("unknown field `secret`"), "{err}");
}

#[tokio::test]
async fn a_school_without_a_slot_is_refused_and_the_file_named() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let mut bare = school("s1", "One", &["c1"]);
    bare.as_object_mut().unwrap().remove("slot");
    write_campus(tmp.path(), &campus(json!([bare])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    let err = load_courses(&db.conn, tmp.path())
        .await
        .unwrap_err()
        .to_string();
    assert!(err.contains("campus.json"), "{err}");
    assert!(err.contains("missing field `slot`"), "{err}");
}

#[tokio::test]
async fn a_school_with_the_old_place_key_is_refused_and_the_key_named() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let mut old = school("s1", "One", &["c1"]);
    old["place"] = json!({"column": 0, "row": 0, "columns": 2, "rows": 2});
    write_campus(tmp.path(), &campus(json!([old])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    let err = load_courses(&db.conn, tmp.path())
        .await
        .unwrap_err()
        .to_string();
    assert!(err.contains("campus.json"), "{err}");
    assert!(err.contains("unknown field `place`"), "{err}");
}

#[tokio::test]
async fn two_schools_on_one_slot_are_refused_and_both_named() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let mut one = school("s1", "One", &["c1"]);
    one["slot"] = json!({"i": -2, "j": 3});
    let mut two = school("s2", "Two", &["c2"]);
    two["slot"] = json!({"i": -2, "j": 3});
    write_campus(tmp.path(), &campus(json!([one, two])));
    write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
    write_course(tmp.path(), "y", &simple_course("c2", "C2", "s2"));
    let err = load_courses(&db.conn, tmp.path())
        .await
        .unwrap_err()
        .to_string();
    assert!(err.contains("campus.json"), "{err}");
    assert!(
        err.contains("school s2 shares slot -2, 3 with school s1"),
        "{err}"
    );
    // Nothing is stored.
    assert_eq!(catalogue(&db.conn).await["schools"], json!([]));
}

#[tokio::test]
async fn a_school_on_a_reserved_slot_is_refused_and_the_holder_named() {
    for (i, holder) in [(0, "hub"), (1, "sports island")] {
        let db = TestDb::migrated().await;
        let tmp = tempfile::tempdir().unwrap();
        let mut taken = school("s1", "One", &["c1"]);
        taken["slot"] = json!({"i": i, "j": 0});
        write_campus(tmp.path(), &campus(json!([taken])));
        write_course(tmp.path(), "x", &simple_course("c1", "C1", "s1"));
        let err = load_courses(&db.conn, tmp.path())
            .await
            .unwrap_err()
            .to_string();
        assert!(err.contains("campus.json"), "{err}");
        assert!(
            err.contains(&format!("school s1 is on {i}, 0, the slot of the {holder}")),
            "{err}"
        );
        // Nothing is stored.
        assert_eq!(catalogue(&db.conn).await["schools"], json!([]));
    }
}

#[tokio::test]
async fn prerequisites_are_served_per_course_sorted_by_slug() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([
            school("s1", "One", &["base", "mid"]),
            school("s2", "Two", &["top"]),
        ])),
    );
    write_course(tmp.path(), "a", &course_with("base", "Base", "s1", &[]));
    write_course(tmp.path(), "b", &course_with("mid", "Mid", "s1", &["base"]));
    // Across schools, and listed out of slug order.
    write_course(
        tmp.path(),
        "c",
        &course_with("top", "Top", "s2", &["mid", "base"]),
    );
    load_courses(&pool, tmp.path()).await.unwrap();
    let cat = catalogue(&pool).await;
    assert_eq!(cat["schools"][0]["courses"][0]["prerequisites"], json!([]));
    assert_eq!(
        cat["schools"][0]["courses"][1]["prerequisites"],
        json!(["base"])
    );
    assert_eq!(
        cat["schools"][1]["courses"][0]["prerequisites"],
        json!(["base", "mid"])
    );
}

/// The order is by code unit on every cluster: a cluster locale such as
/// `en_US.utf8` ignores the hyphen at the first pass and would put `abb` first.
#[tokio::test]
async fn prerequisites_are_ordered_by_code_unit_on_a_locale_aware_cluster() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let row = pool
        .query_one_raw(Statement::from_string(
            DbBackend::Postgres,
            "SELECT 'abb' < 'ab-c' AS locale_order",
        ))
        .await
        .unwrap()
        .unwrap();
    assert!(
        row.try_get::<bool>("", "locale_order").unwrap(),
        "this test needs a cluster whose default collation is not C (such as en_US.utf8) to prove the fix"
    );
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([school("s1", "One", &["abb", "ab-c", "top"])])),
    );
    write_course(tmp.path(), "a", &course_with("abb", "Abb", "s1", &[]));
    write_course(tmp.path(), "b", &course_with("ab-c", "Ab c", "s1", &[]));
    write_course(
        tmp.path(),
        "c",
        &course_with("top", "Top", "s1", &["abb", "ab-c"]),
    );
    load_courses(&pool, tmp.path()).await.unwrap();
    let cat = catalogue(&pool).await;
    let top = cat["schools"][0]["courses"]
        .as_array()
        .unwrap()
        .iter()
        .find(|c| c["slug"] == "top")
        .unwrap();
    assert_eq!(top["prerequisites"], json!(["ab-c", "abb"]));
}

#[tokio::test]
async fn folder_without_course_json_is_skipped() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([school("sch", "School", &["c"])])),
    );
    fs::create_dir_all(tmp.path().join("no-manifest")).unwrap();
    write_course(tmp.path(), "real", &simple_course("c", "C", "sch"));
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
    write_campus(tmp.path(), &campus(json!([school("sch", "School", &[])])));
    let file = write_course(tmp.path(), "bad", "{ not json");
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    assert!(
        err.to_string().contains(&file.display().to_string()),
        "{err}"
    );
}

#[tokio::test]
async fn missing_campus_json_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_course(tmp.path(), "a", &simple_course("c", "C", "sch"));
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    let want = tmp.path().join("campus.json").display().to_string();
    assert!(err.to_string().contains(&want), "{err}");
}

/// Every format version but 1 is refused, in either file, naming the file.
#[tokio::test]
async fn any_format_version_but_one_in_course_json_names_the_file() {
    for version in [0, 2] {
        let db = TestDb::migrated().await;
        let pool = db.conn.clone();
        let tmp = tempfile::tempdir().unwrap();
        write_campus(
            tmp.path(),
            &campus(json!([school("sch", "School", &["c"])])),
        );
        let mut body: Value = serde_json::from_str(&simple_course("c", "C", "sch")).unwrap();
        body["formatVersion"] = json!(version);
        let file = write_course(tmp.path(), "v", &body.to_string());
        let err = load_courses(&pool, tmp.path()).await.unwrap_err();
        let msg = err.to_string();
        assert!(msg.contains(&file.display().to_string()), "{msg}");
        assert!(msg.contains(&format!("formatVersion {version}")), "{msg}");
    }
}

#[tokio::test]
async fn any_format_version_but_one_in_campus_json_names_the_file() {
    for version in [0, 2] {
        let db = TestDb::migrated().await;
        let pool = db.conn.clone();
        let tmp = tempfile::tempdir().unwrap();
        let mut c = campus(json!([school("sch", "School", &["c"])]));
        c["formatVersion"] = json!(version);
        let file = write_campus(tmp.path(), &c);
        write_course(tmp.path(), "v", &simple_course("c", "C", "sch"));
        let err = load_courses(&pool, tmp.path()).await.unwrap_err();
        let msg = err.to_string();
        assert!(msg.contains(&file.display().to_string()), "{msg}");
        assert!(msg.contains(&format!("formatVersion {version}")), "{msg}");
    }
}

#[tokio::test]
async fn unknown_prerequisite_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(
        tmp.path(),
        &campus(json!([school("sch", "School", &["c"])])),
    );
    let file = write_course(
        tmp.path(),
        "c",
        &course_with("c", "C", "sch", &["no-such-course"]),
    );
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    let msg = err.to_string();
    assert!(msg.contains(&file.display().to_string()), "{msg}");
    assert!(msg.contains("no-such-course"), "{msg}");
}

#[tokio::test]
async fn course_naming_a_school_the_campus_lacks_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(tmp.path(), &campus(json!([school("sch", "School", &[])])));
    let file = write_course(tmp.path(), "c", &simple_course("c", "C", "elsewhere"));
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    let msg = err.to_string();
    assert!(msg.contains(&file.display().to_string()), "{msg}");
    assert!(msg.contains("elsewhere"), "{msg}");
}

#[tokio::test]
async fn course_its_school_does_not_list_names_the_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    write_campus(tmp.path(), &campus(json!([school("sch", "School", &[])])));
    let file = write_course(tmp.path(), "c", &simple_course("c", "C", "sch"));
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    assert!(
        err.to_string().contains(&file.display().to_string()),
        "{err}"
    );
}

#[tokio::test]
async fn campus_listing_a_course_that_has_no_folder_names_the_campus_file() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    let tmp = tempfile::tempdir().unwrap();
    let file = write_campus(
        tmp.path(),
        &campus(json!([school("sch", "School", &["ghost"])])),
    );
    let err = load_courses(&pool, tmp.path()).await.unwrap_err();
    let msg = err.to_string();
    assert!(msg.contains(&file.display().to_string()), "{msg}");
    assert!(msg.contains("ghost"), "{msg}");
}

#[tokio::test]
async fn loading_twice_replaces_not_appends() {
    let db = TestDb::migrated().await;
    let pool = db.conn.clone();
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    let first = catalogue(&pool).await;
    let episodes = episode::Entity::find().count(&pool).await.unwrap();
    assert!(episodes > 0);
    load_courses(&pool, &real_courses_dir()).await.unwrap();
    assert_eq!(catalogue(&pool).await, first);
    // The real courses grow episode by episode; what must hold is that a
    // second load leaves the same rows, not a fixed total.
    assert_eq!(
        episode::Entity::find().count(&pool).await.unwrap(),
        episodes
    );
}

#[tokio::test]
async fn a_missing_campus_file_is_a_read_error_naming_it() {
    let db = TestDb::migrated().await;
    let tmp = tempfile::tempdir().unwrap();
    let err = load_courses(&db.conn, tmp.path()).await.unwrap_err();
    assert!(
        matches!(err, lelastslice_server::LoadError::Io { .. }),
        "{err}"
    );
    let named = tmp.path().join("campus.json").display().to_string();
    assert!(err.to_string().contains(&named), "{err}");
}
