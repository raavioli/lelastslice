//! Episode video, `GET /api/courses/{course}/episodes/{episode}/video` with its
//! captions and poster: the MP4 comes from the media folder with byte range
//! support, the captions and poster from the episode folder, and every refusal
//! answers 404 alike (docs/specs/episode-pages.md, "Episode video, served with seeking").

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap is the test failing"
)]

use std::fs;
use std::os::unix::fs::symlink;
use std::path::{Path, PathBuf};

use axum::Router;
use axum::body::Body;
use axum::http::{HeaderMap, Method, Request, StatusCode, header};
use http_body_util::BodyExt as _;
use lelastslice_server::content::{load_content, routes};
use serde_json::{Value, json};
use tower::ServiceExt as _;

const VIDEO_URI: &str = "/api/courses/c1/episodes/e1/video";
const CAPTIONS_URI: &str = "/api/courses/c1/episodes/e1/video/captions";
const POSTER_URI: &str = "/api/courses/c1/episodes/e1/video/poster";

/// A recognisable 1000 byte stand in for an MP4.
fn mp4_bytes() -> Vec<u8> {
    (0..1000u32)
        .map(|i| u8::try_from(i % 251).unwrap())
        .collect()
}

async fn send(
    router: Router,
    method: Method,
    uri: &str,
    range: Option<&str>,
) -> (StatusCode, HeaderMap, Vec<u8>) {
    let mut req = Request::builder().method(method).uri(uri);
    if let Some(r) = range {
        req = req.header(header::RANGE, r);
    }
    let res = router
        .oneshot(req.body(Body::empty()).unwrap())
        .await
        .unwrap();
    let status = res.status();
    let headers = res.headers().clone();
    let body = res.into_body().collect().await.unwrap().to_bytes().to_vec();
    (status, headers, body)
}

async fn get(router: Router, uri: &str) -> (StatusCode, HeaderMap, Vec<u8>) {
    send(router, Method::GET, uri, None).await
}

async fn get_range(router: Router, range: &str) -> (StatusCode, HeaderMap, Vec<u8>) {
    send(router, Method::GET, VIDEO_URI, Some(range)).await
}

fn header_of<'a>(headers: &'a HeaderMap, name: &header::HeaderName) -> Option<&'a str> {
    headers.get(name).map(|v| v.to_str().unwrap())
}

struct Lane {
    /// Owns the folders; dropped last.
    tmp: tempfile::TempDir,
}

impl Lane {
    fn courses(&self) -> PathBuf {
        self.tmp.path().join("courses")
    }
    fn media(&self) -> PathBuf {
        self.tmp.path().join("media")
    }
    fn episode(&self) -> PathBuf {
        self.courses().join("c1/episodes/e1")
    }
    fn outside(&self) -> PathBuf {
        self.tmp.path().join("outside")
    }
}

/// One course `c1`, one episode `e1`, whose lecture holds `video`, with the
/// MP4 `clip.mp4` under media, `captions.vtt` and `poster.png` in the episode
/// folder, and an `outside` folder holding files no lane may reach.
fn lane(video: &Value) -> Lane {
    let lane = Lane {
        tmp: tempfile::tempdir().unwrap(),
    };
    let root = lane.courses();
    let campus = json!({"formatVersion": 1, "schools": [
        {"slug": "sch", "title": "School", "slot": {"i": -1, "j": 0}, "courses": ["c1"]}
    ]});
    fs::create_dir_all(root.join("c1")).unwrap();
    fs::write(root.join("campus.json"), campus.to_string()).unwrap();
    let course = json!({
        "formatVersion": 1, "slug": "c1", "title": "C1", "school": "sch", "prerequisites": [],
        "seasons": [{"slug": "s1", "title": "S1", "episodes": [{"slug": "e1", "title": "E1", "lesson": "L1"}]}]
    });
    fs::write(root.join("c1/course.json"), course.to_string()).unwrap();
    let ep = lane.episode();
    fs::create_dir_all(&ep).unwrap();
    let lecture = if video.is_null() {
        json!({"needs": []})
    } else {
        json!({"needs": [], "video": video})
    };
    fs::write(ep.join("lecture.json"), lecture.to_string()).unwrap();
    fs::write(ep.join("handout.json"), "{}").unwrap();
    fs::write(ep.join("deck.json"), "{}").unwrap();
    fs::write(
        ep.join("captions.vtt"),
        "WEBVTT\n\n00:00.000 --> 00:01.000\nHi\n",
    )
    .unwrap();
    fs::write(ep.join("poster.png"), b"png-bytes").unwrap();
    fs::create_dir_all(lane.media()).unwrap();
    fs::write(lane.media().join("clip.mp4"), mp4_bytes()).unwrap();
    fs::create_dir_all(lane.outside()).unwrap();
    lane
}

fn standard() -> Value {
    json!({"file": "clip.mp4", "captions": "captions.vtt", "poster": "poster.png", "durationSeconds": 12})
}

async fn router_of(lane: &Lane) -> Router {
    routes(
        load_content(&lane.courses())
            .await
            .unwrap()
            .with_media_dir(lane.media()),
    )
}

async fn assert_not_found(router: &Router, uri: &str) {
    let (status, headers, body) = get(router.clone(), uri).await;
    assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("application/json"),
        "{uri}"
    );
    let body: Value = serde_json::from_slice(&body).unwrap();
    assert_eq!(body, json!({"error": "video"}), "{uri}");
}

#[tokio::test]
async fn a_full_get_serves_the_whole_mp4() {
    let lane = lane(&standard());
    let (status, headers, body) = get(router_of(&lane).await, VIDEO_URI).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("video/mp4")
    );
    assert_eq!(header_of(&headers, &header::ACCEPT_RANGES), Some("bytes"));
    assert_eq!(header_of(&headers, &header::CONTENT_LENGTH), Some("1000"));
    assert_eq!(body, mp4_bytes());
}

#[tokio::test]
async fn a_closed_range_gets_206_with_those_bytes() {
    let lane = lane(&standard());
    let (status, headers, body) = get_range(router_of(&lane).await, "bytes=0-99").await;
    assert_eq!(status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(
        header_of(&headers, &header::CONTENT_RANGE),
        Some("bytes 0-99/1000")
    );
    assert_eq!(header_of(&headers, &header::CONTENT_LENGTH), Some("100"));
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("video/mp4")
    );
    assert_eq!(body, mp4_bytes()[..100]);
}

#[tokio::test]
async fn an_open_range_runs_to_the_end() {
    let lane = lane(&standard());
    let (status, headers, body) = get_range(router_of(&lane).await, "bytes=900-").await;
    assert_eq!(status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(
        header_of(&headers, &header::CONTENT_RANGE),
        Some("bytes 900-999/1000")
    );
    assert_eq!(body, mp4_bytes()[900..]);
}

#[tokio::test]
async fn a_suffix_range_is_the_last_bytes() {
    let lane = lane(&standard());
    let (status, headers, body) = get_range(router_of(&lane).await, "bytes=-100").await;
    assert_eq!(status, StatusCode::PARTIAL_CONTENT);
    assert_eq!(
        header_of(&headers, &header::CONTENT_RANGE),
        Some("bytes 900-999/1000")
    );
    assert_eq!(body, mp4_bytes()[900..]);
}

#[tokio::test]
async fn a_range_past_the_end_is_416() {
    let lane = lane(&standard());
    let (status, headers, _) = get_range(router_of(&lane).await, "bytes=2000-3000").await;
    assert_eq!(status, StatusCode::RANGE_NOT_SATISFIABLE);
    assert_eq!(
        header_of(&headers, &header::CONTENT_RANGE),
        Some("bytes */1000")
    );
}

#[tokio::test]
async fn head_answers_the_headers_with_no_body() {
    let lane = lane(&standard());
    let (status, headers, body) = send(router_of(&lane).await, Method::HEAD, VIDEO_URI, None).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("video/mp4")
    );
    assert_eq!(header_of(&headers, &header::ACCEPT_RANGES), Some("bytes"));
    assert_eq!(header_of(&headers, &header::CONTENT_LENGTH), Some("1000"));
    assert!(body.is_empty());
}

#[tokio::test]
async fn the_captions_are_served_as_text_vtt() {
    let lane = lane(&standard());
    let (status, headers, body) = get(router_of(&lane).await, CAPTIONS_URI).await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(
        header_of(&headers, &header::CONTENT_TYPE),
        Some("text/vtt; charset=utf-8")
    );
    assert_eq!(body, fs::read(lane.episode().join("captions.vtt")).unwrap());
}

#[tokio::test]
async fn the_poster_is_served_with_its_image_type() {
    for (name, mime) in [
        ("poster.png", "image/png"),
        ("poster.jpg", "image/jpeg"),
        ("poster.jpeg", "image/jpeg"),
        ("poster.webp", "image/webp"),
    ] {
        let lane = lane(&json!({"file": "clip.mp4", "poster": name}));
        fs::write(lane.episode().join(name), b"img").unwrap();
        let (status, headers, body) = get(router_of(&lane).await, POSTER_URI).await;
        assert_eq!(status, StatusCode::OK, "{name}");
        assert_eq!(
            header_of(&headers, &header::CONTENT_TYPE),
            Some(mime),
            "{name}"
        );
        assert_eq!(body, b"img", "{name}");
    }
}

#[tokio::test]
async fn an_episode_with_no_video_entry_answers_404_everywhere() {
    let lane = lane(&Value::Null);
    let router = router_of(&lane).await;
    for uri in [VIDEO_URI, CAPTIONS_URI, POSTER_URI] {
        assert_not_found(&router, uri).await;
    }
}

#[tokio::test]
async fn an_entry_without_captions_or_poster_serves_only_the_video() {
    let lane = lane(&json!({"file": "clip.mp4"}));
    let router = router_of(&lane).await;
    assert_eq!(get(router.clone(), VIDEO_URI).await.0, StatusCode::OK);
    assert_not_found(&router, CAPTIONS_URI).await;
    assert_not_found(&router, POSTER_URI).await;
}

#[tokio::test]
async fn a_missing_mp4_is_404() {
    let lane = lane(&json!({"file": "absent.mp4"}));
    assert_not_found(&router_of(&lane).await, VIDEO_URI).await;
}

#[tokio::test]
async fn a_missing_captions_or_poster_file_is_404() {
    let lane = lane(&standard());
    fs::remove_file(lane.episode().join("captions.vtt")).unwrap();
    fs::remove_file(lane.episode().join("poster.png")).unwrap();
    let router = router_of(&lane).await;
    assert_not_found(&router, CAPTIONS_URI).await;
    assert_not_found(&router, POSTER_URI).await;
}

#[tokio::test]
async fn a_bad_key_is_404_even_when_the_file_exists() {
    let lane = lane(&standard());
    // Files a loose path check would reach.
    fs::write(lane.tmp.path().join("secret.mp4"), b"secret").unwrap();
    fs::write(lane.media().join("Clip.MP4"), b"upper").unwrap();
    fs::write(lane.media().join("clip.mkv"), b"mkv").unwrap();
    fs::write(lane.media().join(".hidden.mp4"), b"dot").unwrap();
    fs::write(lane.media().join("clip.mp4.txt"), b"txt").unwrap();
    fs::create_dir_all(lane.media().join("a")).unwrap();
    fs::write(lane.media().join("a/b.mp4"), b"ab").unwrap();
    for key in [
        "../secret.mp4",
        "a/../clip.mp4",
        "./clip.mp4",
        "Clip.MP4",
        "clip.mkv",
        ".hidden.mp4",
        "clip.mp4.txt",
        "%2e%2e/secret.mp4",
        "%2e/clip.mp4",
        "a//b.mp4",
        "/clip.mp4",
        "a\\b.mp4",
        "",
    ] {
        let lane2 = Lane {
            tmp: lane_with_key(&lane, key),
        };
        assert_not_found(&router_of(&lane2).await, VIDEO_URI).await;
    }
    // The same layout with a good nested key does serve.
    let ok = Lane {
        tmp: lane_with_key(&lane, "a/b.mp4"),
    };
    assert_eq!(get(router_of(&ok).await, VIDEO_URI).await.0, StatusCode::OK);
}

/// A copy of the lane's tree whose lecture holds `key` as the video file.
fn lane_with_key(from: &Lane, key: &str) -> tempfile::TempDir {
    let to = tempfile::tempdir().unwrap();
    copy_dir(from.tmp.path(), to.path());
    let lecture = to.path().join("courses/c1/episodes/e1/lecture.json");
    let doc = json!({"needs": [], "video": {"file": key}});
    fs::write(lecture, doc.to_string()).unwrap();
    to
}

fn copy_dir(from: &Path, to: &Path) {
    for entry in fs::read_dir(from).unwrap() {
        let entry = entry.unwrap();
        let target = to.join(entry.file_name());
        if entry.file_type().unwrap().is_dir() {
            fs::create_dir_all(&target).unwrap();
            copy_dir(&entry.path(), &target);
        } else {
            fs::copy(entry.path(), &target).unwrap();
        }
    }
}

#[tokio::test]
async fn a_bad_captions_or_poster_path_is_404() {
    for (field, value, uri) in [
        ("captions", "../handout.json", CAPTIONS_URI),
        ("captions", "captions.txt", CAPTIONS_URI),
        ("captions", "Captions.vtt", CAPTIONS_URI),
        ("captions", "%2e%2e/captions.vtt", CAPTIONS_URI),
        ("poster", "../lecture.json", POSTER_URI),
        ("poster", "poster.gif", POSTER_URI),
        ("poster", "Poster.png", POSTER_URI),
        ("poster", "%2e%2e/poster.png", POSTER_URI),
    ] {
        let lane = lane(&json!({"file": "clip.mp4", field: value}));
        // Reachable through a loose check: one level up and a wrong extension.
        fs::write(lane.episode().join("captions.txt"), b"x").unwrap();
        fs::write(lane.episode().join("poster.gif"), b"x").unwrap();
        fs::write(lane.episode().join("Captions.vtt"), b"x").unwrap();
        fs::write(lane.episode().join("Poster.png"), b"x").unwrap();
        fs::write(lane.courses().join("c1/episodes/up.vtt"), b"x").unwrap();
        assert_not_found(&router_of(&lane).await, uri).await;
    }
}

#[tokio::test]
async fn a_symlinked_mp4_is_404() {
    let lane = lane(&json!({"file": "link.mp4"}));
    fs::write(lane.outside().join("real.mp4"), mp4_bytes()).unwrap();
    symlink(
        lane.outside().join("real.mp4"),
        lane.media().join("link.mp4"),
    )
    .unwrap();
    assert_not_found(&router_of(&lane).await, VIDEO_URI).await;
}

#[tokio::test]
async fn a_symlinked_folder_on_the_media_path_is_404() {
    let lane = lane(&json!({"file": "dir/clip.mp4"}));
    fs::write(lane.outside().join("clip.mp4"), mp4_bytes()).unwrap();
    symlink(lane.outside(), lane.media().join("dir")).unwrap();
    assert_not_found(&router_of(&lane).await, VIDEO_URI).await;
}

#[tokio::test]
async fn a_symlinked_captions_poster_or_episode_folder_is_404() {
    let lane = lane(&standard());
    fs::write(lane.outside().join("c.vtt"), b"WEBVTT").unwrap();
    fs::write(lane.outside().join("p.png"), b"png").unwrap();
    fs::remove_file(lane.episode().join("captions.vtt")).unwrap();
    fs::remove_file(lane.episode().join("poster.png")).unwrap();
    symlink(
        lane.outside().join("c.vtt"),
        lane.episode().join("captions.vtt"),
    )
    .unwrap();
    symlink(
        lane.outside().join("p.png"),
        lane.episode().join("poster.png"),
    )
    .unwrap();
    let router = router_of(&lane).await;
    assert_not_found(&router, CAPTIONS_URI).await;
    assert_not_found(&router, POSTER_URI).await;

    // A linked folder between the episode and the file.
    let lane = lane2_nested();
    let router = router_of(&lane).await;
    assert_not_found(&router, CAPTIONS_URI).await;
}

fn lane2_nested() -> Lane {
    let lane = lane(&json!({"file": "clip.mp4", "captions": "sub/captions.vtt"}));
    fs::write(lane.outside().join("captions.vtt"), b"WEBVTT").unwrap();
    symlink(lane.outside(), lane.episode().join("sub")).unwrap();
    lane
}

#[tokio::test]
async fn a_folder_named_like_the_mp4_is_404() {
    let lane = lane(&json!({"file": "dir.mp4"}));
    fs::create_dir_all(lane.media().join("dir.mp4")).unwrap();
    assert_not_found(&router_of(&lane).await, VIDEO_URI).await;
}

#[tokio::test]
async fn an_unknown_episode_or_course_is_404() {
    let lane = lane(&standard());
    let router = router_of(&lane).await;
    for uri in [
        "/api/courses/c1/episodes/nope/video",
        "/api/courses/nope/episodes/e1/video",
        "/api/courses/c1/episodes/nope/video/captions",
        "/api/courses/nope/episodes/e1/video/poster",
    ] {
        assert_not_found(&router, uri).await;
    }
}

/// A name that differs from the key only in case is not the file, whether
/// or not the disk folds case.
#[tokio::test]
async fn only_the_exact_name_is_served_never_a_case_variant() {
    let lane = lane(&json!({"file": "other.mp4", "captions": "other.vtt", "poster": "other.png"}));
    fs::write(lane.media().join("Other.mp4"), mp4_bytes()).unwrap();
    fs::write(lane.episode().join("Other.vtt"), b"WEBVTT").unwrap();
    fs::write(lane.episode().join("Other.png"), b"png").unwrap();
    let router = router_of(&lane).await;
    for uri in [VIDEO_URI, CAPTIONS_URI, POSTER_URI] {
        assert_not_found(&router, uri).await;
    }
}

/// An episode folder, or the `episodes` folder, that is a link out of the
/// course serves nothing, though the content loads through it.
#[tokio::test]
async fn a_linked_episode_or_episodes_folder_serves_no_captions_or_poster() {
    for linked in ["episode", "episodes"] {
        let lane = lane(&standard());
        let course = lane.courses().join("c1");
        let (link, real): (PathBuf, PathBuf) = if linked == "episode" {
            (lane.episode(), lane.outside().join("e1"))
        } else {
            (course.join("episodes"), lane.outside().join("episodes"))
        };
        fs::create_dir_all(real.parent().unwrap()).unwrap();
        fs::rename(&link, &real).unwrap();
        symlink(&real, &link).unwrap();
        let router = router_of(&lane).await;
        for uri in [CAPTIONS_URI, POSTER_URI] {
            assert_not_found(&router, uri).await;
        }
        // The video comes from the media folder, not the episode folder.
        assert_eq!(get(router, VIDEO_URI).await.0, StatusCode::OK, "{linked}");
    }
}

/// Only the captions row can tell the route's fixed type from what
/// `ServeFile` guesses (it guesses `text/vtt` without the charset); the MP4
/// and poster rows pin the value the route must send, so they would fail on
/// a changed type, not on a missing override.
#[tokio::test]
async fn content_type_is_fixed_by_the_route_and_sniffing_is_off() {
    let lane = lane(&standard());
    let router = router_of(&lane).await;
    for (uri, mime) in [
        (VIDEO_URI, "video/mp4"),
        (CAPTIONS_URI, "text/vtt; charset=utf-8"),
        (POSTER_URI, "image/png"),
    ] {
        let (_, headers, _) = get(router.clone(), uri).await;
        assert_eq!(
            header_of(&headers, &header::CONTENT_TYPE),
            Some(mime),
            "{uri}"
        );
        assert_eq!(
            header_of(&headers, &header::X_CONTENT_TYPE_OPTIONS),
            Some("nosniff"),
            "{uri}"
        );
    }
}

/// What `tower_http::services::ServeFile` 0.6.11 documents in its source
/// (`serve_dir/future.rs`, `open_file.rs`): a range of several spans is
/// answered 416 "Cannot serve multipart range requests", a malformed range
/// is 416 too, and `If-Range` is not read, so a `Range` beside it is served.
#[tokio::test]
async fn multi_span_and_malformed_ranges_are_416_and_if_range_is_not_read() {
    let lane = lane(&standard());
    let router = router_of(&lane).await;
    for range in ["bytes=0-9,20-29", "bytes=abc", "items=0-9"] {
        let (status, headers, _) = get_range(router.clone(), range).await;
        assert_eq!(status, StatusCode::RANGE_NOT_SATISFIABLE, "{range}");
        assert_eq!(
            header_of(&headers, &header::CONTENT_RANGE),
            Some("bytes */1000"),
            "{range}"
        );
    }
    let req = Request::get(VIDEO_URI)
        .header(header::RANGE, "bytes=0-9")
        .header(header::IF_RANGE, "\"some-other-etag\"")
        .body(Body::empty())
        .unwrap();
    let res = router.oneshot(req).await.unwrap();
    assert_eq!(res.status(), StatusCode::PARTIAL_CONTENT);
    let body = res.into_body().collect().await.unwrap().to_bytes();
    assert_eq!(body.as_ref(), &mp4_bytes()[..10]);
}

/// A file the server user cannot read passes the listing checks, so the
/// server opens it itself and refuses with the standard 404, for GET and
/// HEAD alike. Skipped where the process can read a mode 000 file (root).
#[tokio::test]
async fn an_unreadable_file_is_the_standard_404_for_get_and_head() {
    use std::os::unix::fs::PermissionsExt as _;
    let lane = lane(&standard());
    let files = [
        (lane.media().join("clip.mp4"), VIDEO_URI),
        (lane.episode().join("captions.vtt"), CAPTIONS_URI),
        (lane.episode().join("poster.png"), POSTER_URI),
    ];
    for (file, _) in &files {
        fs::set_permissions(file, fs::Permissions::from_mode(0o000)).unwrap();
    }
    if fs::File::open(&files[0].0).is_ok() {
        eprintln!("skipped: this process reads mode 000 files (root)");
        return;
    }
    let router = router_of(&lane).await;
    for (_, uri) in &files {
        assert_not_found(&router, uri).await;
        let (status, headers, _) = send(router.clone(), Method::HEAD, uri, None).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "HEAD {uri}");
        assert_eq!(
            header_of(&headers, &header::CONTENT_TYPE),
            Some("application/json"),
            "HEAD {uri}"
        );
    }
}

/// Every address under `/video` that is not one of the three routes answers
/// the standard video 404, as the figures group does, not the app fallback.
#[tokio::test]
async fn every_other_address_under_video_is_the_standard_404() {
    let lane = lane(&standard());
    let router = router_of(&lane).await;
    for tail in [
        "/",
        "/x",
        "/x/y",
        "/captions/",
        "/captions/x",
        "/poster/",
        "/poster/x/y",
    ] {
        assert_not_found(&router, &format!("{VIDEO_URI}{tail}")).await;
    }
}

/// A refusal carries `nosniff` too, as the three routes do.
#[tokio::test]
async fn a_refusal_sends_nosniff_too() {
    let lane = lane(&Value::Null);
    let router = router_of(&lane).await;
    for uri in [
        VIDEO_URI,
        CAPTIONS_URI,
        POSTER_URI,
        "/api/courses/c1/episodes/e1/video/x",
    ] {
        let (status, headers, _) = get(router.clone(), uri).await;
        assert_eq!(status, StatusCode::NOT_FOUND, "{uri}");
        assert_eq!(
            header_of(&headers, &header::X_CONTENT_TYPE_OPTIONS),
            Some("nosniff"),
            "{uri}"
        );
    }
}
