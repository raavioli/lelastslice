//! Episode content: the lecture, handout and deck of every episode the
//! catalogue lists, read once from the course folder and served whole by
//! `GET /api/courses/{course}/episodes/{episode}`, and the still figures
//! they name, served by
//! `GET /api/courses/{course}/episodes/{episode}/figures/{file}`, and each
//! course's card picture, the kitchen picture its `course.json` names,
//! served by `GET /api/courses/{course}/kitchen-picture`, and each
//! course's roadmap, every season of its plan and every stop, published or
//! still to come, served by `GET /api/courses/{course}/roadmap`, and each
//! course's practice tests, a season test by
//! `GET /api/courses/{course}/seasons/{season}/test` and the final by
//! `GET /api/courses/{course}/test`. Specs:
//! docs/specs/episode-pages.md, "Content: one endpoint",
//! docs/specs/figures.md, "Server", docs/specs/course-card.md,
//! docs/specs/practice-tests.md and
//! packages/course-format, "Roadmap".

use std::collections::HashMap;
use std::collections::hash_map::Entry;
use std::io::Read as _;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use axum::body::Body;
use axum::body::Bytes;
use axum::extract::{Path as UrlPath, State};
use axum::http::{HeaderMap, HeaderValue, Method, Request, StatusCode, header};
use axum::response::{IntoResponse as _, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde::Deserialize;
use serde_json::{Value, json};
use sha2::{Digest as _, Sha256};
use tower_http::services::ServeFile;

use crate::{CourseFile, LoadError, Loaded, read_courses, read_versioned};

/// Held per course slug, then per episode slug.
type ByEpisode<T> = HashMap<String, HashMap<String, T>>;

/// Every episode's answer, keyed by course slug then episode slug, each
/// already serialised, and every still figure an episode names, keyed by
/// its file name within the episode, and each course's kitchen picture, by
/// course slug. Cheap to clone; empty by default,
/// which serves 404 for every episode, figure and picture. Each course's roadmap is
/// held the same way, serialised, by course slug. A season test is held by
/// course slug then season slug, and a final test by course slug, both
/// serialised, only where the plan publishes an episode to test.
#[derive(Clone, Default)]
pub struct Content {
    episodes: Arc<ByEpisode<Bytes>>,
    figures: Arc<ByEpisode<HashMap<String, Figure>>>,
    kitchen_pictures: Arc<HashMap<String, Figure>>,
    roadmaps: Arc<HashMap<String, Bytes>>,
    season_tests: Arc<ByEpisode<Bytes>>,
    final_tests: Arc<HashMap<String, Bytes>>,
    videos: Arc<ByEpisode<Video>>,
    media_dir: PathBuf,
}

/// The `video` entry of an episode's `lecture.json`, read loosely: the
/// validator owns its shape, so a malformed entry here just means no video.
/// `durationSeconds` is left unread, since the server never uses it.
#[derive(Clone, Deserialize)]
struct VideoEntry {
    /// A key into the media folder.
    file: String,
    /// A path inside the episode folder.
    captions: Option<String>,
    /// A path inside the episode folder.
    poster: Option<String>,
}

/// An episode's video entry with the course folder its files are found from.
#[derive(Clone)]
struct Video {
    entry: VideoEntry,
    course_dir: PathBuf,
}

/// A still figure file as read at startup, with its entity tag.
#[derive(Clone)]
struct Figure {
    body: Bytes,
    /// A quoted hash of the body, so a browser can ask whether it changed.
    etag: String,
}

impl std::fmt::Debug for Content {
    /// The episode count only; the bodies are large.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Content")
            .field("episodes", &self.episode_count())
            .field("figures", &self.figure_count())
            .finish()
    }
}

impl Content {
    /// The folder episode videos are served from; "media" by default.
    #[must_use]
    pub fn with_media_dir(mut self, dir: PathBuf) -> Self {
        self.media_dir = dir;
        self
    }

    /// How many episodes are held, across every course.
    pub fn episode_count(&self) -> usize {
        self.episodes.values().map(HashMap::len).sum()
    }

    /// How many still figure files are held, across every episode.
    pub fn figure_count(&self) -> usize {
        self.figures
            .values()
            .flat_map(HashMap::values)
            .map(HashMap::len)
            .sum()
    }

    fn get(&self, course: &str, episode: &str) -> Option<Bytes> {
        self.episodes.get(course)?.get(episode).cloned()
    }

    fn figure(&self, course: &str, episode: &str, file: &str) -> Option<Figure> {
        self.figures.get(course)?.get(episode)?.get(file).cloned()
    }

    fn video(&self, course: &str, episode: &str) -> Option<Video> {
        self.videos.get(course)?.get(episode).cloned()
    }

    fn kitchen_picture(&self, course: &str) -> Option<Figure> {
        self.kitchen_pictures.get(course).cloned()
    }

    fn roadmap(&self, course: &str) -> Option<Bytes> {
        self.roadmaps.get(course).cloned()
    }

    fn season_test(&self, course: &str, season: &str) -> Option<Bytes> {
        self.season_tests.get(course)?.get(season).cloned()
    }

    fn final_test(&self, course: &str) -> Option<Bytes> {
        self.final_tests.get(course).cloned()
    }
}

/// A course's `roadmap.json`; the course-format validator checks it in full.
#[derive(Deserialize)]
struct RoadmapFile {
    seasons: Vec<RoadmapSeason>,
}

#[derive(Deserialize)]
struct RoadmapSeason {
    title: String,
    room: String,
    stops: Vec<RoadmapStop>,
}

/// A published stop names its episode; one still to come has its own title
/// and lesson.
#[derive(Deserialize)]
#[serde(untagged, deny_unknown_fields)]
enum RoadmapStop {
    Published { episode: String },
    Coming { title: String, lesson: String },
}

/// The roadmap answer for one course. Without a `roadmap.json`, the seasons
/// of `course.json`, each with no room. With one, it must have every season
/// of `course.json`, and in each, that season's episodes as its first stops
/// in `course.json` order, or the load is refused. A published stop takes
/// its title and lesson from `course.json`.
fn roadmap(course_dir: &Path, c: &CourseFile) -> Result<Value, LoadError> {
    let published = |e: &crate::Named, n: usize| json!({"number": n, "title": e.title, "lesson": e.lesson, "episode": e.slug});
    let file = course_dir.join("roadmap.json");
    if !file.exists() {
        let seasons: Vec<Value> = c
            .seasons
            .iter()
            .enumerate()
            .map(|(si, s)| {
                let stops: Vec<Value> = s
                    .episodes
                    .iter()
                    .enumerate()
                    .map(|(ei, e)| published(e, ei + 1))
                    .collect();
                json!({"number": si + 1, "title": s.title, "room": null, "stops": stops})
            })
            .collect();
        return Ok(json!({ "seasons": seasons }));
    }
    let map: RoadmapFile = read_versioned(&file)?;
    let invalid = |reason: String| LoadError::Invalid {
        path: file.clone(),
        reason,
    };
    if map.seasons.len() < c.seasons.len() {
        return Err(invalid(format!(
            "has {} seasons but course.json has {}",
            map.seasons.len(),
            c.seasons.len()
        )));
    }
    let mut seasons = Vec::with_capacity(map.seasons.len());
    for (si, s) in map.seasons.iter().enumerate() {
        // The published stops are that season's episodes, in course.json's
        // order and ahead of every stop still to come, so a stop's number is
        // its episode's number in course.json.
        let listed = c.seasons.get(si).map_or(&[][..], |cs| &cs.episodes[..]);
        let mut stops = Vec::with_capacity(s.stops.len());
        for (ei, stop) in s.stops.iter().enumerate() {
            stops.push(match stop {
                RoadmapStop::Published { episode } => {
                    let Some(e) = listed.get(ei).filter(|e| &e.slug == episode) else {
                        return Err(invalid(format!(
                            "season {} stop {} names episode {episode}, but course.json has {} there",
                            si + 1,
                            ei + 1,
                            listed.get(ei).map_or("no episode", |e| e.slug.as_str())
                        )));
                    };
                    published(e, ei + 1)
                }
                RoadmapStop::Coming { title, lesson } => {
                    json!({"number": ei + 1, "title": title, "lesson": lesson, "episode": null})
                }
            });
        }
        let shown = s
            .stops
            .iter()
            .filter(|x| matches!(x, RoadmapStop::Published { .. }))
            .count();
        if shown != listed.len() {
            return Err(invalid(format!(
                "season {} shows {shown} of the {} episodes course.json publishes in it",
                si + 1,
                listed.len()
            )));
        }
        seasons.push(json!({"number": si + 1, "title": s.title, "room": s.room, "stops": stops}));
    }
    Ok(json!({ "seasons": seasons }))
}

/// The largest still figure the server holds, as the validator's
/// `figure-file` rule allows.
const MAX_FIGURE_BYTES: u64 = 512 * 1024;

/// The policy on a figure's answer: nothing in it may run or load, should
/// anyone open its address as a document of its own.
const FIGURE_CSP: &str = "default-src 'none'; style-src 'unsafe-inline'; sandbox";

/// The file names of the still figures an episode file names, in order,
/// from every `figure` object of kind `still`; each must be a slug
/// followed by `.svg`, since it becomes part of a path.
fn still_figures(doc: &Value, file: &Path) -> Result<Vec<String>, LoadError> {
    fn walk(node: &Value, out: &mut Vec<Option<String>>) {
        match node {
            Value::Array(items) => items.iter().for_each(|v| walk(v, out)),
            Value::Object(map) => {
                for (key, value) in map {
                    if key == "figure" && value.get("kind").and_then(Value::as_str) == Some("still")
                    {
                        out.push(value.get("file").and_then(Value::as_str).map(str::to_owned));
                    } else {
                        walk(value, out);
                    }
                }
            }
            _ => {}
        }
    }
    let mut found = Vec::new();
    walk(doc, &mut found);
    found
        .into_iter()
        .map(|name| {
            let invalid = |reason: String| LoadError::Invalid {
                path: file.to_path_buf(),
                reason,
            };
            let name = name.ok_or_else(|| invalid("a still figure has no file name".to_owned()))?;
            if name.strip_suffix(".svg").is_some_and(is_slug) {
                Ok(name)
            } else {
                Err(invalid(format!(
                    "figure file {name:?} is not a slug followed by .svg"
                )))
            }
        })
        .collect()
}

/// A still figure file: a regular file, not a link itself, whose real path
/// lies inside the course's real folder `course` (a linked figures or
/// episode folder could lead anywhere), and at most [`MAX_FIGURE_BYTES`].
/// It is opened once and read with that cap, so its size cannot change
/// between a check and the read. The safety checks of the SVG itself are
/// the validator's (`figure-safety`), run on every courses folder before it
/// ships.
fn read_figure(path: &Path, course: &Path) -> Result<Figure, LoadError> {
    let io = |source| LoadError::Io {
        path: path.to_path_buf(),
        source,
    };
    let invalid = |reason: &str| LoadError::Invalid {
        path: path.to_path_buf(),
        reason: reason.to_owned(),
    };
    // Only a regular file is opened: opening a named pipe would block until
    // something wrote to it, and hang startup.
    if !std::fs::symlink_metadata(path).map_err(io)?.is_file() {
        return Err(invalid("is a link, a folder or a special file, not a file"));
    }
    let real = std::fs::canonicalize(path).map_err(io)?;
    if !real.starts_with(course) {
        return Err(invalid("lies outside the course folder, through a link"));
    }
    let file = std::fs::File::open(&real).map_err(io)?;
    if !file.metadata().map_err(io)?.is_file() {
        return Err(invalid("is a link or a folder, not a file"));
    }
    let mut body = Vec::new();
    file.take(MAX_FIGURE_BYTES + 1)
        .read_to_end(&mut body)
        .map_err(io)?;
    if u64::try_from(body.len()).map_or(true, |n| n > MAX_FIGURE_BYTES) {
        return Err(invalid("is over 512 KiB; a figure may be at most 512 KiB"));
    }
    let hash = Sha256::digest(&body);
    let etag = format!(
        "\"{}\"",
        hash.iter()
            .take(16)
            .map(|b| format!("{b:02x}"))
            .collect::<String>()
    );
    Ok(Figure {
        body: Bytes::from(body),
        etag,
    })
}

/// The address the catalogue gives a course's card picture
/// (docs/specs/course-card.md, "Server").
#[must_use]
pub(crate) fn kitchen_picture_address(course: &str) -> String {
    format!("/api/courses/{course}/kitchen-picture")
}

/// A course's card picture: `name`, from `course.json` (`file`), must be a slug
/// followed by `.svg`, and is read from the course's `figures/` folder as a
/// still figure is.
fn read_kitchen_picture(
    name: &str,
    file: &Path,
    course_dir: &Path,
    course_real: &Path,
) -> Result<Figure, LoadError> {
    if !name.strip_suffix(".svg").is_some_and(is_slug) {
        return Err(LoadError::Invalid {
            path: file.to_path_buf(),
            reason: format!("kitchenPicture {name:?} is not a slug followed by .svg"),
        });
    }
    read_figure(&course_dir.join("figures").join(name), course_real)
}

/// A content file (an episode file or a test) as JSON, which must be an
/// object; every error names the file.
fn read_object(path: &Path) -> Result<Value, LoadError> {
    let text = std::fs::read_to_string(path).map_err(|source| LoadError::Io {
        path: path.to_path_buf(),
        source,
    })?;
    let value: Value = serde_json::from_str(&text).map_err(|source| LoadError::Parse {
        path: path.to_path_buf(),
        source,
    })?;
    if !value.is_object() {
        return Err(LoadError::Invalid {
            path: path.to_path_buf(),
            reason: "is not a JSON object".to_owned(),
        });
    }
    Ok(value)
}

/// A lecture's `needs` links, each with the school, course and episode
/// titles it names; a link to no listed episode is left out, since the
/// validator does not check them.
fn resolve_needs(lecture: &Value, listed: &HashMap<(&str, &str), Value>) -> Value {
    let links = lecture.get("needs").and_then(Value::as_array);
    let found = links.into_iter().flatten().filter_map(|n| {
        let course = n.get("course")?.as_str()?;
        let episode = n.get("episode")?.as_str()?;
        listed.get(&(course, episode)).cloned()
    });
    Value::Array(found.collect())
}

/// Lower case letters and digits in groups joined by single hyphens, the
/// format's slug rule (`packages/course-format/schemas/common.json`). The
/// server checks it too, because a slug becomes part of a file path here.
fn is_slug(s: &str) -> bool {
    !s.is_empty()
        && s.split('-').all(|g| {
            !g.is_empty()
                && g.bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
        })
}

/// Refuse a course whose slugs are not plain slugs, or whose folder is not
/// named for its slug (the validator's `folder-slug` rule), so every path
/// below is built from checked names inside the folder the course is in.
fn check_course(file: &Path, c: &CourseFile) -> Result<(), LoadError> {
    let invalid = |reason: String| LoadError::Invalid {
        path: file.to_path_buf(),
        reason,
    };
    let slugs = std::iter::once(&c.slug)
        .chain(c.seasons.iter().map(|s| &s.slug))
        .chain(
            c.seasons
                .iter()
                .flat_map(|s| s.episodes.iter().map(|e| &e.slug)),
        );
    for slug in slugs {
        if !is_slug(slug) {
            return Err(invalid(format!("{slug:?} is not a slug")));
        }
    }
    let folder = file.parent().and_then(Path::file_name);
    if folder != Some(std::ffi::OsStr::new(&c.slug)) {
        return Err(invalid(format!(
            "course {} is in a folder not named for its slug",
            c.slug
        )));
    }
    Ok(())
}

/// A course's practice tests, each parsed and held as compact JSON: a
/// season's `seasons/<season>/test.json` where that season lists an episode,
/// and the course's `test.json` where any season does. A file that is absent
/// leaves no test, since the validator's `missing-test` rule, not the server,
/// requires one. A path that is not a regular file, or a file that is not a
/// JSON object, refuses the load. A file for a planned season is not held.
fn read_tests(
    course_dir: &Path,
    c: &CourseFile,
) -> Result<(HashMap<String, Bytes>, Option<Bytes>), LoadError> {
    let held = |path: &Path| -> Result<Option<Bytes>, LoadError> {
        let meta = match std::fs::metadata(path) {
            Ok(meta) => meta,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {
                // `metadata` follows links, so a link to nothing lands here
                // too; an entry that exists is not an absent file.
                return if std::fs::symlink_metadata(path).is_ok() {
                    Err(LoadError::Invalid {
                        path: path.to_path_buf(),
                        reason: "is a link to nothing, not a file".to_owned(),
                    })
                } else {
                    Ok(None)
                };
            }
            Err(source) => {
                return Err(LoadError::Io {
                    path: path.to_path_buf(),
                    source,
                });
            }
        };
        if !meta.is_file() {
            return Err(LoadError::Invalid {
                path: path.to_path_buf(),
                reason: "is not a file".to_owned(),
            });
        }
        Ok(Some(Bytes::from(read_object(path)?.to_string())))
    };
    let mut by_season = HashMap::new();
    for s in c.seasons.iter().filter(|s| !s.episodes.is_empty()) {
        let file = course_dir.join("seasons").join(&s.slug).join("test.json");
        if let Some(body) = held(&file)? {
            by_season.insert(s.slug.clone(), body);
        }
    }
    let published = c.seasons.iter().any(|s| !s.episodes.is_empty());
    let course_final = if published {
        held(&course_dir.join("test.json"))?
    } else {
        None
    };
    Ok((by_season, course_final))
}

/// The content of every listed episode of an already read catalogue.
pub(crate) fn from_loaded(loaded: &Loaded) -> Result<Content, LoadError> {
    for (file, c) in &loaded.courses {
        check_course(file, c)?;
    }
    // Every listed episode, as a `needs` link shows it.
    let mut listed: HashMap<(&str, &str), Value> = HashMap::new();
    for (_, c) in &loaded.courses {
        for e in c.seasons.iter().flat_map(|s| &s.episodes) {
            listed.insert(
                (c.slug.as_str(), e.slug.as_str()),
                json!({
                    "school": c.school,
                    "course": {"slug": c.slug, "title": c.title},
                    "episode": {"slug": e.slug, "title": e.title},
                }),
            );
        }
    }
    let mut episodes: ByEpisode<Bytes> = HashMap::new();
    let mut figures: ByEpisode<HashMap<String, Figure>> = HashMap::new();
    let mut kitchen_pictures: HashMap<String, Figure> = HashMap::new();
    let mut roadmaps: HashMap<String, Bytes> = HashMap::new();
    let mut season_tests: ByEpisode<Bytes> = HashMap::new();
    let mut final_tests: HashMap<String, Bytes> = HashMap::new();
    let mut videos: ByEpisode<Video> = HashMap::new();
    for (file, c) in &loaded.courses {
        let school = loaded
            .campus
            .schools
            .iter()
            .find(|s| s.slug == c.school)
            .map_or_else(String::new, |s| s.title.clone());
        // The folder the course.json was found in, checked above.
        let course_dir = file.parent().unwrap_or(file);
        let course_real = std::fs::canonicalize(course_dir).map_err(|source| LoadError::Io {
            path: course_dir.to_path_buf(),
            source,
        })?;
        if let Some(picture) = &c.kitchen_picture {
            kitchen_pictures.insert(
                c.slug.clone(),
                read_kitchen_picture(&picture.file, file, course_dir, &course_real)?,
            );
        }
        let mut held = HashMap::new();
        let mut held_figures = HashMap::new();
        let mut held_videos = HashMap::new();
        for (si, s) in c.seasons.iter().enumerate() {
            for (ei, e) in s.episodes.iter().enumerate() {
                let folder = course_dir.join("episodes").join(&e.slug);
                let lecture_file = folder.join("lecture.json");
                let handout_file = folder.join("handout.json");
                let lecture = read_object(&lecture_file)?;
                let handout = read_object(&handout_file)?;
                let deck_file = folder.join("deck.json");
                let deck = read_object(&deck_file)?;
                let mut named = still_figures(&lecture, &lecture_file)?;
                named.extend(still_figures(&handout, &handout_file)?);
                named.extend(still_figures(&deck, &deck_file)?);
                let mut episode_figures = HashMap::new();
                for name in named {
                    if let Entry::Vacant(slot) = episode_figures.entry(name) {
                        let figure =
                            read_figure(&folder.join("figures").join(slot.key()), &course_real)?;
                        slot.insert(figure);
                    }
                }
                held_figures.insert(e.slug.clone(), episode_figures);
                if let Some(entry) = lecture
                    .get("video")
                    .and_then(|v| serde_json::from_value::<VideoEntry>(v.clone()).ok())
                {
                    held_videos.insert(
                        e.slug.clone(),
                        Video {
                            entry,
                            course_dir: course_dir.to_path_buf(),
                        },
                    );
                }
                let needs = resolve_needs(&lecture, &listed);
                let body = json!({
                    "school": {"slug": c.school, "title": school},
                    "course": {"slug": c.slug, "title": c.title},
                    "season": {"slug": s.slug, "title": s.title, "number": si + 1},
                    "episode": {"slug": e.slug, "title": e.title, "lesson": e.lesson, "number": ei + 1},
                    "lecture": lecture,
                    "handout": handout,
                    "deck": deck,
                    "needs": needs,
                });
                held.insert(e.slug.clone(), Bytes::from(body.to_string()));
            }
        }
        episodes.insert(c.slug.clone(), held);
        figures.insert(c.slug.clone(), held_figures);
        videos.insert(c.slug.clone(), held_videos);
        let map = roadmap(course_dir, c)?;
        roadmaps.insert(c.slug.clone(), Bytes::from(map.to_string()));
        let (by_season, course_final) = read_tests(course_dir, c)?;
        season_tests.insert(c.slug.clone(), by_season);
        if let Some(body) = course_final {
            final_tests.insert(c.slug.clone(), body);
        }
    }
    Ok(Content {
        episodes: Arc::new(episodes),
        figures: Arc::new(figures),
        kitchen_pictures: Arc::new(kitchen_pictures),
        roadmaps: Arc::new(roadmaps),
        season_tests: Arc::new(season_tests),
        final_tests: Arc::new(final_tests),
        videos: Arc::new(videos),
        media_dir: PathBuf::from("media"),
    })
}

/// Read the lecture, handout and deck of every episode that a `course.json`
/// under `dir` lists, after the same checks the catalogue load makes.
///
/// # Errors
///
/// Returns [`LoadError`] when the catalogue files are refused, when an
/// episode file is missing, unreadable, not JSON, or not a JSON object, when
/// a `test.json` the server holds (a published season's, or the course's
/// where any season is published) is not a regular file, is unreadable, or
/// is not a JSON object, or when a still figure it names, or the kitchen
/// picture a `course.json` names, is badly named, missing, not a regular
/// file, or over 512 KiB.
pub async fn load_content(dir: &Path) -> Result<Content, LoadError> {
    // Blocking `std::fs` reads, so they go to the blocking pool.
    let owned = dir.to_path_buf();
    tokio::task::spawn_blocking(move || from_loaded(&read_courses(&owned)?))
        .await
        .map_err(|e| LoadError::Task(e.to_string()))?
}

async fn episode(
    State(content): State<Content>,
    UrlPath((course, episode)): UrlPath<(String, String)>,
) -> Response {
    match content.get(&course, &episode) {
        Some(body) => ([(header::CONTENT_TYPE, "application/json")], body).into_response(),
        None => (StatusCode::NOT_FOUND, Json(json!({ "error": "episode" }))).into_response(),
    }
}

async fn roadmap_of(State(content): State<Content>, UrlPath(course): UrlPath<String>) -> Response {
    match content.roadmap(&course) {
        Some(body) => ([(header::CONTENT_TYPE, "application/json")], body).into_response(),
        None => (StatusCode::NOT_FOUND, Json(json!({ "error": "roadmap" }))).into_response(),
    }
}

/// A practice test answers whole, answers included: the learner's device
/// checks them (docs/specs/practice-tests.md, "Answers reach the client").
fn test_answer(body: Option<Bytes>) -> Response {
    match body {
        Some(body) => ([(header::CONTENT_TYPE, "application/json")], body).into_response(),
        None => (StatusCode::NOT_FOUND, Json(json!({ "error": "test" }))).into_response(),
    }
}

async fn season_test_of(
    State(content): State<Content>,
    UrlPath((course, season)): UrlPath<(String, String)>,
) -> Response {
    test_answer(content.season_test(&course, &season))
}

async fn final_test_of(
    State(content): State<Content>,
    UrlPath(course): UrlPath<String>,
) -> Response {
    test_answer(content.final_test(&course))
}

/// How long a browser may keep a figure without asking again, in the
/// `Cache-Control` form. Short, since a deploy can change a figure.
const FIGURE_CACHE: &str = "public, max-age=300";

/// Whether an `If-None-Match` header names this entity tag.
fn already_held(headers: &HeaderMap, etag: &str) -> bool {
    headers
        .get_all(header::IF_NONE_MATCH)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(','))
        .any(|t| t.trim() == etag || t.trim() == "*")
}

async fn figure(
    State(content): State<Content>,
    UrlPath((course, episode, file)): UrlPath<(String, String, String)>,
    headers: HeaderMap,
) -> Response {
    match content.figure(&course, &episode, &file) {
        Some(f) => svg_answer(f, &headers),
        None => no_figure().await,
    }
}

/// A course's card picture, `GET /api/courses/{course}/kitchen-picture`,
/// answered as a still figure is.
async fn kitchen_picture_of(
    State(content): State<Content>,
    UrlPath(course): UrlPath<String>,
    headers: HeaderMap,
) -> Response {
    match content.kitchen_picture(&course) {
        Some(f) => svg_answer(f, &headers),
        None => no_figure().await,
    }
}

/// An SVG file as an inert answer, or 304 when the browser holds it.
fn svg_answer(f: Figure, headers: &HeaderMap) -> Response {
    let tags = [
        (header::ETAG, f.etag.clone()),
        (header::CACHE_CONTROL, FIGURE_CACHE.to_owned()),
    ];
    if already_held(headers, &f.etag) {
        return (StatusCode::NOT_MODIFIED, tags).into_response();
    }
    (
        tags,
        [
            (header::CONTENT_TYPE, "image/svg+xml"),
            (header::X_CONTENT_TYPE_OPTIONS, "nosniff"),
            (header::CONTENT_SECURITY_POLICY, FIGURE_CSP),
        ],
        f.body,
    )
        .into_response()
}

/// Every miss under the figures path answers alike.
async fn no_figure() -> Response {
    (StatusCode::NOT_FOUND, Json(json!({ "error": "figure" }))).into_response()
}

/// One segment of a media key or an episode path: lower case letters and
/// digits first, then those, dots, underscores and hyphens. A dot or a
/// percent sign cannot lead, so `..`, `.` and `%2e` never pass.
fn is_media_segment(s: &str) -> bool {
    let mut bytes = s.bytes();
    bytes
        .next()
        .is_some_and(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
        && bytes.all(|b| {
            b.is_ascii_lowercase() || b.is_ascii_digit() || matches!(b, b'.' | b'_' | b'-')
        })
}

/// The entry named exactly `name` in folder `parent`, with its type read
/// without following a link. The folder is listed and the names compared, so
/// a file that differs only in case is no match, even on a case folding
/// disk.
fn exact_entry(parent: &Path, name: &str) -> Option<std::fs::FileType> {
    std::fs::read_dir(parent)
        .ok()?
        .filter_map(Result::ok)
        .find(|e| e.file_name() == name)?
        .file_type()
        .ok()
}

/// The file `rel` names below `base`, as its real path, or `None` for any
/// refusal: every slash separated segment must be a [`is_media_segment`], the
/// last must end in one of `extensions`, every step must exist under exactly
/// that name and be no symbolic link, every step but the last must be a
/// folder, and the last a regular file. The real path must also lie inside
/// the real `base`: defence in depth for the swap race the walk cannot
/// close, not a tested layer, since the walk refuses every link first. The
/// caller never learns which check refused.
fn plain_file(base: &Path, rel: &str, extensions: &[&str]) -> Option<PathBuf> {
    let segments: Vec<&str> = rel.split('/').collect();
    let last = segments.last()?;
    if !segments.iter().all(|s| is_media_segment(s))
        || !extensions.iter().any(|e| last.ends_with(e))
    {
        return None;
    }
    let mut path = base.to_path_buf();
    for (i, segment) in segments.iter().enumerate() {
        let kind = exact_entry(&path, segment)?;
        let wanted = if i + 1 == segments.len() {
            kind.is_file()
        } else {
            kind.is_dir()
        };
        if kind.is_symlink() || !wanted {
            return None;
        }
        path.push(segment);
    }
    // Defence in depth for the race the walk cannot close, not a tested
    // layer: the walk above refuses every link first, so no test reaches a
    // path that fails this check.
    let real = std::fs::canonicalize(&path).ok()?;
    real.starts_with(std::fs::canonicalize(base).ok()?)
        .then_some(real)
}

/// Which file of an episode's video entry a request is for.
#[derive(Clone, Copy)]
enum Media {
    Mp4,
    Captions,
    Poster,
}

/// The answer to every video miss, whatever check refused.
async fn no_video() -> Response {
    (
        StatusCode::NOT_FOUND,
        [(header::X_CONTENT_TYPE_OPTIONS, "nosniff")],
        Json(json!({ "error": "video" })),
    )
        .into_response()
}

/// The checked real path of the file `media` asks for, with the content type
/// its route fixes, or `None` for any refusal. All of it is blocking
/// `std::fs`, so the caller runs it on the blocking pool. Once the path
/// checks pass, the file is opened for reading and dropped, so a file the
/// server cannot read is refused here, for `GET` and `HEAD` alike, and not
/// left to the file service.
fn checked_media(
    media_dir: &Path,
    video: &Video,
    episode: &str,
    media: Media,
) -> Result<(PathBuf, &'static str), String> {
    let refused =
        || "path refused (segment, extension, name, link, type or containment)".to_owned();
    let in_episode = |rel: &str, extensions: &[&str]| {
        plain_file(
            &video.course_dir,
            &format!("episodes/{episode}/{rel}"),
            extensions,
        )
        .ok_or_else(refused)
    };
    let (path, content_type) = match media {
        Media::Mp4 => (
            plain_file(media_dir, &video.entry.file, &[".mp4"]).ok_or_else(refused)?,
            "video/mp4",
        ),
        Media::Captions => {
            let rel = video.entry.captions.as_deref();
            (
                in_episode(rel.ok_or("entry has no captions")?, &[".vtt"])?,
                "text/vtt; charset=utf-8",
            )
        }
        Media::Poster => {
            let rel = video.entry.poster.as_deref().ok_or("entry has no poster")?;
            let (_, mime) = [
                (".png", "image/png"),
                (".jpg", "image/jpeg"),
                (".jpeg", "image/jpeg"),
                (".webp", "image/webp"),
            ]
            .into_iter()
            .find(|(ext, _)| rel.ends_with(ext))
            .ok_or_else(refused)?;
            (in_episode(rel, &[".png", ".jpg", ".jpeg", ".webp"])?, mime)
        }
    };
    std::fs::File::open(&path).map_err(|e| format!("cannot open for reading: {:?}", e.kind()))?;
    Ok((path, content_type))
}

/// An episode's MP4, captions or poster, checked path by path, then sent by
/// [`send_file`]. A miss at any step is the same [`no_video`] answer.
async fn serve_media(
    content: Content,
    course: String,
    episode: String,
    media: Media,
    method: &Method,
    headers: &HeaderMap,
) -> Response {
    let Some(video) = content.video(&course, &episode) else {
        tracing::info!(
            ?course,
            ?episode,
            "video refused: no video entry for that episode"
        );
        return no_video().await;
    };
    let media_dir = content.media_dir.clone();
    let log_episode = episode.clone();
    let checked =
        tokio::task::spawn_blocking(move || checked_media(&media_dir, &video, &episode, media))
            .await
            .unwrap_or_else(|e| Err(format!("check task failed: {e}")));
    let (path, content_type) = match checked {
        Ok(found) => found,
        Err(reason) => {
            tracing::info!(?course, episode = ?log_episode, %reason, "video refused");
            return no_video().await;
        }
    };
    send_file(&path, content_type, method, headers).await
}

/// A checked file as `content_type`, served by [`ServeFile`]: the whole file
/// with 200, one range with 206 and `Content-Range`, any other `Range` (several
/// spans, a malformed one, one past the end) with 416, and `HEAD` the headers
/// alone. `ServeFile` opens the path again itself, so the handle it reads is
/// not the one [`plain_file`] looked at (docs/specs/episode-pages.md, "Episode
/// video, served with seeking"). Whatever type it guesses is replaced.
async fn send_file(
    path: &Path,
    content_type: &'static str,
    method: &Method,
    headers: &HeaderMap,
) -> Response {
    let mut req = Request::new(Body::empty());
    *req.method_mut() = method.clone();
    *req.headers_mut() = headers.clone();
    match ServeFile::new(path).try_call(req).await {
        // Only these statuses are answers about the file; any other, a 404
        // included, is a miss and gets the standard body.
        Ok(res)
            if matches!(
                res.status(),
                StatusCode::OK
                    | StatusCode::PARTIAL_CONTENT
                    | StatusCode::NOT_MODIFIED
                    | StatusCode::PRECONDITION_FAILED
                    | StatusCode::RANGE_NOT_SATISFIABLE
            ) =>
        {
            let mut res = res.map(Body::new);
            res.headers_mut()
                .insert(header::CONTENT_TYPE, HeaderValue::from_static(content_type));
            res.headers_mut().insert(
                header::X_CONTENT_TYPE_OPTIONS,
                HeaderValue::from_static("nosniff"),
            );
            res
        }
        Ok(res) => {
            tracing::info!(status = %res.status(), "video refused: unexpected file service status");
            no_video().await
        }
        Err(e) => {
            tracing::info!(error = %e.kind(), "video refused: file service error");
            no_video().await
        }
    }
}

async fn video_of(
    State(content): State<Content>,
    UrlPath((course, episode)): UrlPath<(String, String)>,
    method: Method,
    headers: HeaderMap,
) -> Response {
    serve_media(content, course, episode, Media::Mp4, &method, &headers).await
}

async fn captions_of(
    State(content): State<Content>,
    UrlPath((course, episode)): UrlPath<(String, String)>,
    method: Method,
    headers: HeaderMap,
) -> Response {
    serve_media(content, course, episode, Media::Captions, &method, &headers).await
}

async fn poster_of(
    State(content): State<Content>,
    UrlPath((course, episode)): UrlPath<(String, String)>,
    method: Method,
    headers: HeaderMap,
) -> Response {
    serve_media(content, course, episode, Media::Poster, &method, &headers).await
}

/// The read only content routes: the episodes, their still figures, each
/// course's kitchen picture, and each course's roadmap and practice tests.
pub fn routes(content: Content) -> Router {
    Router::new()
        .route("/api/courses/{course}/roadmap", get(roadmap_of))
        .route("/api/courses/{course}/test", get(final_test_of))
        .route(
            "/api/courses/{course}/kitchen-picture",
            get(kitchen_picture_of),
        )
        .route("/api/courses/{course}/kitchen-picture/", get(no_figure))
        .route(
            "/api/courses/{course}/kitchen-picture/{*rest}",
            get(no_figure),
        )
        .route(
            "/api/courses/{course}/seasons/{season}/test",
            get(season_test_of),
        )
        .route("/api/courses/{course}/episodes/{episode}", get(episode))
        .route(
            "/api/courses/{course}/episodes/{episode}/figures/{file}",
            get(figure),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/figures",
            get(no_figure),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/figures/",
            get(no_figure),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/figures/{file}/{*rest}",
            get(no_figure),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/video",
            get(video_of),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/video/captions",
            get(captions_of),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/video/poster",
            get(poster_of),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/video/",
            get(no_video),
        )
        .route(
            "/api/courses/{course}/episodes/{episode}/video/{*rest}",
            get(no_video),
        )
        .with_state(content)
}
