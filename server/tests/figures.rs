//! Still figures, `GET /api/courses/{course}/episodes/{episode}/figures/{file}`:
//! the SVG files a lecture, handout or deck names, read once with the content and
//! served with headers that keep them inert (docs/specs/figures.md, "Server").

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap is the test failing"
)]

use std::fs;
use std::path::{Path, PathBuf};

use axum::Router;
use axum::body::Body;
use axum::http::{HeaderMap, Request, StatusCode, header};
use http_body_util::BodyExt as _;
use lelastslice_server::LoadError;
use lelastslice_server::content::{load_content, routes};
use serde_json::{Value, json};
use tower::ServiceExt as _;

const SAMPLE_FIGURE: &str = "/api/courses/sample/episodes/episode-2/figures/two-arrows.svg";
const CSP: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

fn real_courses_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("../courses")
}

async fn get(router: Router, uri: &str) -> (StatusCode, HeaderMap, Vec<u8>) {
    let res = router
        .oneshot(Request::get(uri).body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let headers = res.headers().clone();
    let body = res.into_body().collect().await.unwrap().to_bytes().to_vec();
    (status, headers, body)
}

fn header_of<'a>(headers: &'a HeaderMap, name: &header::HeaderName) -> Option<&'a str> {
    headers.get(name).map(|v| v.to_str().unwrap())
}

const SVG: &str =
    r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0 L10 10"/></svg>"#;

/// A campus of one school and one course `c1` whose season lists `e1`. Its
/// lecture names the still figure `f.svg` in a scene and a vector plot in a
/// note; its handout names `g.svg`. Both files are written.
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
    fs::create_dir_all(ep.join("figures")).unwrap();
    write_lecture(&ep, "f.svg");
    let handout = json!({"kitchenPicture": {"text": "t", "figure": {"kind": "still", "file": "g.svg", "alt": "A."}}});
    fs::write(ep.join("handout.json"), handout.to_string()).unwrap();
    fs::write(ep.join("deck.json"), "{}").unwrap();
    fs::write(ep.join("figures/f.svg"), SVG).unwrap();
    fs::write(ep.join("figures/g.svg"), SVG).unwrap();
    ep
}

fn write_lecture(ep: &Path, file: &str) {
    let lecture = json!({
        "story": {"theTrick": [{"text": "t", "figure": {"kind": "still", "file": file, "alt": "A."}}]},
        "notes": {"whatThisReallyIs": {"steps": [{"text": "t", "figure": {"kind": "vectorPlot", "alt": "A."}}]}},
        "needs": []
    });
    fs::write(ep.join("lecture.json"), lecture.to_string()).unwrap();
}

#[tokio::test]
async fn the_sample_figure_is_served_whole_as_an_inert_svg() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (status, headers, body) = get(router, SAMPLE_FIGURE).await;
    assert_eq!(status, StatusCode::OK);
    let file = real_courses_dir().join("sample/episodes/episode-2/figures/two-arrows.svg");
    assert_eq!(body, fs::read(file).unwrap());
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("image/svg+xml")
    );
    assert_eq!(
        header_of(&headers, &header::X_CONTENT_TYPE_OPTIONS),
        Some("nosniff")
    );
    assert_eq!(
        header_of(&headers, &header::CONTENT_SECURITY_POLICY),
        Some(CSP)
    );
}

#[tokio::test]
async fn the_content_answer_keeps_the_figure_as_the_file_holds_it() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (_, _, body) = get(router, "/api/courses/sample/episodes/episode-2").await;
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(
        body["lecture"]["story"]["theTrick"][0]["figure"]["file"],
        json!("two-arrows.svg")
    );
}

#[tokio::test]
async fn only_a_named_figure_of_that_episode_is_served() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    // On disk, but no figure names it.
    fs::write(ep.join("figures/unnamed.svg"), SVG).unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, _, _) = get(router.clone(), "/api/courses/c1/episodes/e1/figures/f.svg").await;
    assert_eq!(status, StatusCode::OK);
    // A handout figure is served too.
    let (status, _, _) = get(router.clone(), "/api/courses/c1/episodes/e1/figures/g.svg").await;
    assert_eq!(status, StatusCode::OK);
    for uri in [
        "/api/courses/c1/episodes/e1/figures/unnamed.svg",
        "/api/courses/c1/episodes/e1/figures/F.svg",
        "/api/courses/c1/episodes/e1/figures/f",
        "/api/courses/c1/episodes/e1/figures/..%2Flecture.json",
        "/api/courses/c1/episodes/e1/figures/..%2F..%2F..%2Fcourse.json",
        "/api/courses/c1/episodes/nope/figures/f.svg",
        "/api/courses/nope/episodes/e1/figures/f.svg",
        "/api/courses/sample/episodes/episode-2/figures/f.svg",
        // Every miss under the figures path answers the same way.
        "/api/courses/c1/episodes/e1/figures/a/f.svg",
        "/api/courses/c1/episodes/e1/figures/",
        "/api/courses/c1/episodes/e1/figures",
    ] {
        let (status, headers, body) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert_eq!(
            header_of(&headers, &header::CONTENT_TYPE),
            Some("application/json"),
            "{uri}"
        );
        let body: Value = serde_json::from_slice(&body).unwrap();
        assert_eq!(body, json!({"error": "figure"}), "{uri}");
    }
}

#[tokio::test]
async fn a_figure_carries_an_etag_and_a_short_cache_life_and_answers_304_to_it() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (_, headers, _) = get(router.clone(), SAMPLE_FIGURE).await;
    assert_eq!(
        header_of(&headers, &header::CACHE_CONTROL),
        Some("public, max-age=300")
    );
    let etag = header_of(&headers, &header::ETAG).unwrap().to_owned();
    assert!(
        etag.len() > 10 && etag.starts_with('"') && etag.ends_with('"'),
        "{etag}"
    );
    let again = |tag: &str| {
        Request::get(SAMPLE_FIGURE)
            .header(header::IF_NONE_MATCH, tag)
            .body(Body::empty())
            .unwrap()
    };
    let res = router.clone().oneshot(again(&etag)).await.unwrap();
    assert_eq!(res.status(), StatusCode::NOT_MODIFIED);
    assert_eq!(res.headers()[header::ETAG], etag.as_str());
    assert!(
        res.into_body()
            .collect()
            .await
            .unwrap()
            .to_bytes()
            .is_empty()
    );
    let res = router.oneshot(again("\"other\"")).await.unwrap();
    assert_eq!(res.status(), StatusCode::OK);
}

#[tokio::test]
async fn a_figure_of_another_episode_is_not_found() {
    let router = routes(load_content(&real_courses_dir()).await.unwrap());
    let (status, _, _) = get(
        router,
        "/api/courses/sample/episodes/episode-1/figures/two-arrows.svg",
    )
    .await;
    assert_eq!(status, StatusCode::NOT_FOUND);
}

#[tokio::test]
async fn each_named_file_is_held_once_and_a_plot_needs_no_file() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    // The handout names the lecture's figure too.
    let handout = json!({"theCatch": {"text": "t", "figure": {"kind": "still", "file": "f.svg", "alt": "A."}}});
    fs::write(ep.join("handout.json"), handout.to_string()).unwrap();
    let content = load_content(tmp.path()).await.unwrap();
    assert_eq!(content.figure_count(), 1);
}

#[tokio::test]
async fn a_missing_figure_file_refuses_the_load_and_names_it() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    fs::remove_file(ep.join("figures/g.svg")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Io { path, .. } if path.ends_with("e1/figures/g.svg")),
        "{err}"
    );
}

#[tokio::test]
async fn a_figure_name_that_is_not_a_slug_and_svg_is_refused() {
    for bad in [
        "../f.svg", "f.png", "F.svg", ".svg", "f.svg/x", "f", "a--b.svg",
    ] {
        let tmp = tempfile::tempdir().unwrap();
        let ep = small_campus(tmp.path());
        write_lecture(&ep, bad);
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(
            matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("lecture.json") && reason.contains(&format!("{bad:?}"))),
            "{bad}: {err}"
        );
    }
}

#[tokio::test]
async fn a_still_figure_without_a_file_name_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let lecture =
        json!({"story": {"coldOpen": [{"text": "t", "figure": {"kind": "still", "file": 7}}]}});
    fs::write(ep.join("lecture.json"), lecture.to_string()).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("lecture.json") && reason.contains("has no file name")),
        "{err}"
    );
}

#[cfg(unix)]
#[tokio::test]
async fn a_figure_that_is_a_link_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let outside = tmp.path().join("secret.txt");
    fs::write(&outside, "not for learners").unwrap();
    fs::remove_file(ep.join("figures/f.svg")).unwrap();
    std::os::unix::fs::symlink(&outside, ep.join("figures/f.svg")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("figures/f.svg") && reason.contains("not a file")),
        "{err}"
    );
}

/// A named pipe at a figure's path would block `open` until something
/// wrote to it, hanging startup; it must be refused before it is opened.
/// The load runs on its own thread so a hang fails the test, not the run.
#[cfg(unix)]
#[test]
fn a_figure_that_is_a_named_pipe_is_refused_without_hanging() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let fifo = ep.join("figures/f.svg");
    fs::remove_file(&fifo).unwrap();
    let made = std::process::Command::new("mkfifo")
        .arg(&fifo)
        .status()
        .unwrap();
    assert!(made.success(), "mkfifo failed");
    let root = tmp.path().to_path_buf();
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let rt = tokio::runtime::Builder::new_current_thread()
            .build()
            .unwrap();
        let _ = tx.send(rt.block_on(load_content(&root)).map(|_| ()));
    });
    let outcome = rx.recv_timeout(std::time::Duration::from_secs(5));
    if outcome.is_err() {
        // Release the stuck open so the thread ends, then fail.
        let _ = fs::OpenOptions::new().write(true).open(&fifo);
        panic!("loading hung on a named pipe");
    }
    let err = outcome.unwrap().unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("figures/f.svg") && reason.contains("not a file")),
        "{err}"
    );
}

/// Found by the independent review, 2026-11-05: only the last part of the
/// path was checked for a link, so a linked folder was followed.
#[cfg(unix)]
#[tokio::test]
async fn a_figure_reached_through_a_linked_folder_outside_the_course_is_refused() {
    for linked in ["figures", "episode"] {
        let tmp = tempfile::tempdir().unwrap();
        let ep = small_campus(tmp.path());
        let outside = tempfile::tempdir().unwrap();
        let (from, to) = if linked == "figures" {
            (ep.join("figures"), outside.path().join("figures"))
        } else {
            (ep.clone(), outside.path().join("e1"))
        };
        fs::rename(&from, &to).unwrap();
        std::os::unix::fs::symlink(&to, &from).unwrap();
        let err = load_content(tmp.path()).await.unwrap_err();
        assert!(
            matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("figures/f.svg") && reason.contains("outside the course folder")),
            "{linked}: {err}"
        );
    }
}

#[cfg(unix)]
#[tokio::test]
async fn a_figure_reached_through_a_linked_folder_inside_the_course_is_served() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let shared = tmp.path().join("c1/shared-figures");
    fs::rename(ep.join("figures"), &shared).unwrap();
    std::os::unix::fs::symlink(&shared, ep.join("figures")).unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, _, _) = get(router, "/api/courses/c1/episodes/e1/figures/f.svg").await;
    assert_eq!(status, StatusCode::OK);
}

#[tokio::test]
async fn a_figure_that_is_a_folder_is_refused() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    fs::remove_file(ep.join("figures/f.svg")).unwrap();
    fs::create_dir(ep.join("figures/f.svg")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("figures/f.svg") && reason.contains("not a file")),
        "{err}"
    );
}

#[tokio::test]
async fn a_figure_over_512_kib_is_refused_and_one_of_512_kib_is_not() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let file = ep.join("figures/f.svg");
    fs::write(&file, vec![b' '; 512 * 1024]).unwrap();
    assert!(load_content(tmp.path()).await.is_ok());
    fs::write(&file, vec![b' '; 512 * 1024 + 1]).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, reason } if path.ends_with("figures/f.svg") && reason.contains("512 KiB")),
        "{err}"
    );
}

/// A flash card may carry a still figure; the deck is read like the lecture
/// and the handout.
#[tokio::test]
async fn a_figure_only_a_flash_card_names_is_served_and_checked() {
    let tmp = tempfile::tempdir().unwrap();
    let ep = small_campus(tmp.path());
    let deck = json!({"cards": [{"id": "c", "kind": "what", "front": "f", "back": "b", "facts": [],
        "figure": {"kind": "still", "file": "h.svg", "alt": "A."}}]});
    fs::write(ep.join("deck.json"), deck.to_string()).unwrap();
    fs::write(ep.join("figures/h.svg"), SVG).unwrap();
    let router = routes(load_content(tmp.path()).await.unwrap());
    let (status, headers, body) = get(router, "/api/courses/c1/episodes/e1/figures/h.svg").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("image/svg+xml")
    );
    assert_eq!(body, SVG.as_bytes());

    // The same file checks apply: a card naming a missing file refuses the load.
    fs::remove_file(ep.join("figures/h.svg")).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Io { path, .. } if path.ends_with("e1/figures/h.svg")),
        "{err:?}"
    );
    // And a bad name is refused, naming the deck.
    let deck = json!({"cards": [{"figure": {"kind": "still", "file": "../x.svg", "alt": "A."}}]});
    fs::write(ep.join("deck.json"), deck.to_string()).unwrap();
    let err = load_content(tmp.path()).await.unwrap_err();
    assert!(
        matches!(&err, LoadError::Invalid { path, .. } if path.ends_with("deck.json")),
        "{err:?}"
    );
}
