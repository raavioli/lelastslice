//! Episode content: the lecture, handout and deck of every episode the
//! catalogue lists, read once from the course folder and served whole by
//! `GET /api/courses/{course}/episodes/{episode}`. Spec:
//! docs/specs/episode-pages.md, "Content: one endpoint".

use std::collections::HashMap;
use std::path::Path;
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::{Path as UrlPath, State};
use axum::http::{StatusCode, header};
use axum::response::{IntoResponse as _, Response};
use axum::routing::get;
use axum::{Json, Router};
use serde_json::{Value, json};

use crate::{CourseFile, LoadError, Loaded, read_courses};

/// Every episode's answer, keyed by course slug then episode slug, each
/// already serialised. Cheap to clone; empty by default, which serves 404
/// for every episode.
#[derive(Clone, Default)]
pub struct Content {
    episodes: Arc<HashMap<String, HashMap<String, Bytes>>>,
}

impl std::fmt::Debug for Content {
    /// The episode count only; the bodies are large.
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("Content")
            .field("episodes", &self.episode_count())
            .finish()
    }
}

impl Content {
    /// How many episodes are held, across every course.
    pub fn episode_count(&self) -> usize {
        self.episodes.values().map(HashMap::len).sum()
    }

    fn get(&self, course: &str, episode: &str) -> Option<Bytes> {
        self.episodes.get(course)?.get(episode).cloned()
    }
}

/// An episode file as JSON, which must be an object; every error names
/// the file.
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
    let mut episodes: HashMap<String, HashMap<String, Bytes>> = HashMap::new();
    for (file, c) in &loaded.courses {
        let school = loaded
            .campus
            .schools
            .iter()
            .find(|s| s.slug == c.school)
            .map_or_else(String::new, |s| s.title.clone());
        // The folder the course.json was found in, checked above.
        let course_dir = file.parent().unwrap_or(file);
        let mut held = HashMap::new();
        for (si, s) in c.seasons.iter().enumerate() {
            for (ei, e) in s.episodes.iter().enumerate() {
                let folder = course_dir.join("episodes").join(&e.slug);
                let lecture = read_object(&folder.join("lecture.json"))?;
                let needs = resolve_needs(&lecture, &listed);
                let body = json!({
                    "school": {"slug": c.school, "title": school},
                    "course": {"slug": c.slug, "title": c.title},
                    "season": {"slug": s.slug, "title": s.title, "number": si + 1},
                    "episode": {"slug": e.slug, "title": e.title, "number": ei + 1},
                    "lecture": lecture,
                    "handout": read_object(&folder.join("handout.json"))?,
                    "deck": read_object(&folder.join("deck.json"))?,
                    "needs": needs,
                });
                held.insert(e.slug.clone(), Bytes::from(body.to_string()));
            }
        }
        episodes.insert(c.slug.clone(), held);
    }
    Ok(Content {
        episodes: Arc::new(episodes),
    })
}

/// Read the lecture, handout and deck of every episode that a `course.json`
/// under `dir` lists, after the same checks the catalogue load makes.
///
/// # Errors
///
/// Returns [`LoadError`] when the catalogue files are refused, or when an
/// episode file is missing, unreadable, not JSON, or not a JSON object.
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

/// The read only content route.
pub fn routes(content: Content) -> Router {
    Router::new()
        .route("/api/courses/{course}/episodes/{episode}", get(episode))
        .with_state(content)
}
