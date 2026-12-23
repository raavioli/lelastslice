//! Le Last Slice server: catalogue loader and HTTP API.

use std::collections::HashMap;
use std::path::{Path, PathBuf};

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::sea_query::Expr;
use sea_orm::{DatabaseConnection, QueryOrder as _, Set, TransactionTrait as _};
use sea_orm::{DbErr, EntityTrait as _, LoaderTrait as _};
use serde::{Deserialize, Serialize};

pub mod auth;
pub mod concepts;
pub mod content;
pub mod database;
pub mod entities;
pub mod mail;
pub mod migration;
pub mod payments;
pub mod sync;

use entities::{course, course_prerequisite, episode, school, season};

/// The only format version this server understands, for campus.json and
/// every course.json.
const FORMAT_VERSION: i64 = 1;

/// Why loading the catalogue from `courses/` failed. Every variant that
/// concerns a file names its path.
#[derive(Debug, thiserror::Error)]
pub enum LoadError {
    /// A file or folder could not be read.
    #[error("cannot read {}: {source}", path.display())]
    Io {
        /// The file or folder that failed.
        path: PathBuf,
        /// The operating system error.
        source: std::io::Error,
    },
    /// A file is not valid JSON, or does not have the expected shape.
    #[error("cannot parse {}: {source}", path.display())]
    Parse {
        /// The file that failed.
        path: PathBuf,
        /// The parser error.
        source: serde_json::Error,
    },
    /// `formatVersion` is not the one this server understands.
    #[error("{}: unsupported formatVersion {found}, expected {FORMAT_VERSION}", path.display())]
    Version {
        /// The file that declares the version.
        path: PathBuf,
        /// The JSON value found, or `(missing)`.
        found: String,
    },
    /// The file parses but breaks a rule, such as a duplicate slug.
    #[error("{}: {reason}", path.display())]
    Invalid {
        /// The file that breaks the rule.
        path: PathBuf,
        /// Which rule.
        reason: String,
    },
    /// The database failed.
    #[error("database error: {0}")]
    Db(#[from] DbErr),
    /// The blocking task that read the files did not finish.
    #[error("the file reading task failed: {0}")]
    Task(String),
}

#[derive(Deserialize)]
struct CampusFile {
    schools: Vec<SchoolFile>,
}

/// A school of `campus.json`. Its slot is required and no other key is
/// read, so a file from before the slots (with `place`, or with no slot) is
/// refused by name instead of storing a school the campus cannot draw. A
/// slot the campus cannot draw is refused too, by `slot_refusal`.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)] // rule: import-refuses-unknown-school-key
struct SchoolFile {
    slug: String,
    title: String,
    slot: SlotFile, // rule: import-requires-slot
    /// Not drawn on the campus; the courses are still imported and served. Optional, false when absent.
    #[serde(default)] // rule: import-hidden-defaults-false
    hidden: bool,
    courses: Vec<String>,
}

/// A school's slot on the campus lattice, as in `campus.json` and the catalogue API.
#[derive(Deserialize, Serialize, Clone, Copy, PartialEq, Eq)]
struct SlotFile {
    i: i32,
    j: i32,
}

/// The slots held by islands that are not schools, each with its holder
/// (backlog/docs/specs/doc-5 - LLS-45-Campus-on-pizza-islands.md, "Lattice and slots"). The same list as
/// `RESERVED_SLOTS` in the course-format validator.
const RESERVED_SLOTS: [(SlotFile, &str); 2] = [
    (SlotFile { i: 0, j: 0 }, "hub"),
    (SlotFile { i: 1, j: 0 }, "sports island"),
];

/// Why the school at `index` cannot keep its slot, if it cannot: the slot
/// is reserved, or a school earlier in the list holds it. The campus
/// refuses to lay out either, so the import does too. The wording is that
/// of the validator rules `slot-reserved` and `slot-duplicate`.
fn slot_refusal(schools: &[SchoolFile], index: usize) -> Option<String> {
    let s = schools.get(index)?;
    let SlotFile { i, j } = s.slot;
    let reserved = RESERVED_SLOTS
        .iter()
        .find(|(slot, _)| *slot == s.slot)
        .map(|(_, holder)| format!("school {} is on {i}, {j}, the slot of the {holder}", s.slug));
    let shared = schools
        .iter()
        .take(index)
        .find(|o| o.slot == s.slot)
        .map(|o| {
            format!(
                "school {} shares slot {i}, {j} with school {}",
                s.slug, o.slug
            )
        });
    [
        reserved, // rule: import-refuses-reserved-slot
        shared,   // rule: import-refuses-shared-slot
    ]
    .into_iter()
    .flatten()
    .next()
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CourseFile {
    format_version: i32,
    slug: String,
    title: String,
    school: String,
    prerequisites: Vec<String>,
    /// The card fields, each absent when `course.json` omits it.
    code: Option<String>,
    summary: Option<String>,
    kitchen_picture: Option<PictureFile>,
    seasons: Vec<SeasonFile>,
}

/// A course card's picture as `course.json` holds it: an SVG file name in
/// the course's `figures/` folder and its alt text.
#[derive(Deserialize)]
#[serde(expecting = "an object with file and alt")]
struct PictureFile {
    file: String,
    alt: String,
}

/// Why a course's card fields cannot be stored, if they cannot: Postgres
/// refuses a NUL in text, which would stop the load with a database error
/// that names no file. The other card checks are the validator's.
fn card_refusal(c: &CourseFile) -> Option<String> {
    let fields = [
        ("code", c.code.as_deref()),
        ("summary", c.summary.as_deref()),
        (
            "kitchenPicture file",
            c.kitchen_picture.as_ref().map(|p| p.file.as_str()),
        ),
        (
            "kitchenPicture alt",
            c.kitchen_picture.as_ref().map(|p| p.alt.as_str()),
        ),
    ];
    fields
        .into_iter()
        .find(|(_, v)| v.is_some_and(|s| s.contains('\0')))
        .map(|(name, _)| format!("course {} has a NUL character in its {name}", c.slug))
}

#[derive(Deserialize)]
struct Named {
    slug: String,
    title: String,
    lesson: String,
}

#[derive(Deserialize)]
struct SeasonFile {
    slug: String,
    title: String,
    episodes: Vec<Named>,
}

/// Read a JSON file of format version 1. The version is checked before the
/// shape, so a file of another version is refused as such rather than as a
/// parse error. Every error names the file.
fn read_versioned<T: serde::de::DeserializeOwned>(path: &Path) -> Result<T, LoadError> {
    let text = std::fs::read_to_string(path).map_err(|source| LoadError::Io {
        path: path.to_path_buf(),
        source,
    })?;
    let parse = |source| LoadError::Parse {
        path: path.to_path_buf(),
        source,
    };
    let value: serde_json::Value = serde_json::from_str(&text).map_err(parse)?;
    match value
        .get("formatVersion")
        .and_then(serde_json::Value::as_i64)
    {
        Some(FORMAT_VERSION) => {}
        _ => {
            return Err(LoadError::Version {
                path: path.to_path_buf(),
                found: value
                    .get("formatVersion")
                    .map_or("(missing)".to_owned(), ToString::to_string),
            });
        }
    }
    serde_json::from_value(value).map_err(parse)
}

/// The parsed `campus.json` and every course file, each with the path of the
/// `course.json` it was read from, as read by `read_courses`.
struct Loaded {
    campus: CampusFile,
    courses: Vec<(PathBuf, CourseFile)>,
}

/// campus.json and every `<dir>/*/course.json` (folders without one are
/// skipped), checked against each other: a course names a school the campus
/// has and that lists it, the campus lists only courses that exist, every
/// prerequisite is a course, and every school has a slot of its own that is
/// not reserved. The course-format validator does the full
/// check (including loops); this keeps the rows consistent.
fn read_courses(dir: &Path) -> Result<Loaded, LoadError> {
    let io = |path: &Path| {
        let path = path.to_path_buf();
        move |source| LoadError::Io { path, source }
    };
    let campus_path = dir.join("campus.json");
    let campus: CampusFile = read_versioned(&campus_path)?;
    let mut folders = Vec::new();
    for entry in std::fs::read_dir(dir).map_err(io(dir))? {
        let path = entry.map_err(io(dir))?.path();
        if path.is_dir() {
            folders.push(path);
        }
    }
    folders.sort();
    let mut courses: Vec<(PathBuf, CourseFile)> = Vec::new();
    for folder in folders {
        let file = folder.join("course.json");
        if !file.is_file() {
            continue;
        }
        let course: CourseFile = read_versioned(&file)?;
        courses.push((file, course));
    }

    let invalid = |path: &Path, reason: String| LoadError::Invalid {
        path: path.to_path_buf(),
        reason,
    };
    for index in 0..campus.schools.len() {
        if let Some(reason) = slot_refusal(&campus.schools, index) {
            return Err(invalid(&campus_path, reason));
        }
    }
    for (file, c) in &courses {
        if let Some(reason) = card_refusal(c) {
            return Err(invalid(file, reason));
        }
        let Some(school) = campus.schools.iter().find(|s| s.slug == c.school) else {
            return Err(invalid(
                file,
                format!(
                    "course {} names school {}, which campus.json lacks",
                    c.slug, c.school
                ),
            ));
        };
        if !school.courses.contains(&c.slug) {
            return Err(invalid(
                file,
                format!(
                    "school {} does not list course {} in campus.json",
                    c.school, c.slug
                ),
            ));
        }
        for p in &c.prerequisites {
            if !courses.iter().any(|(_, o)| &o.slug == p) {
                return Err(invalid(
                    file,
                    format!(
                        "course {} has prerequisite {p}, which is not a course",
                        c.slug
                    ),
                ));
            }
        }
    }
    for s in &campus.schools {
        for listed in &s.courses {
            if !courses.iter().any(|(_, c)| &c.slug == listed) {
                return Err(invalid(
                    &campus_path,
                    format!(
                        "school {} lists course {listed}, which has no course.json",
                        s.slug
                    ),
                ));
            }
        }
    }
    Ok(Loaded { campus, courses })
}

/// A list index as the database's integer `position`; refused, not
/// wrapped, if a file somehow lists more entries than that holds.
fn db_position(dir: &Path, index: usize) -> Result<i32, LoadError> {
    i32::try_from(index).map_err(|_| LoadError::Invalid {
        path: dir.to_path_buf(),
        reason: format!("position {index} does not fit a database integer"),
    })
}

/// Rows per INSERT, to stay far below Postgres's bind parameter limit.
const CHUNK: usize = 1000;

/// Replace the whole catalogue with campus.json and the courses found under
/// `dir`, in one transaction. Returns the number of courses loaded.
///
/// # Errors
///
/// Returns [`LoadError`] when a file cannot be read or parsed, has another
/// format version, or contradicts another file; or when the database
/// refuses the rows.
pub async fn load_courses(db: &DatabaseConnection, dir: &Path) -> Result<usize, LoadError> {
    // The files are read with blocking `std::fs` calls, so they go to the
    // blocking pool and never stall the async worker threads.
    let owned = dir.to_path_buf();
    let loaded = tokio::task::spawn_blocking(move || read_courses(&owned))
        .await
        .map_err(|e| LoadError::Task(e.to_string()))??;
    store_catalogue(db, dir, loaded).await
}

/// [`load_courses`] and [`content::load_content`] from one read of `dir`:
/// every file is read and checked first, so a bad episode file leaves the
/// catalogue in the database as it was. Returns the number of courses and
/// the episode content.
///
/// # Errors
///
/// Returns [`LoadError`] as either of those does.
pub async fn load_courses_and_content(
    db: &DatabaseConnection,
    dir: &Path,
) -> Result<(usize, content::Content), LoadError> {
    let owned = dir.to_path_buf();
    let (loaded, content) = tokio::task::spawn_blocking(move || {
        let loaded = read_courses(&owned)?;
        let content = content::from_loaded(&loaded)?;
        Ok::<_, LoadError>((loaded, content))
    })
    .await
    .map_err(|e| LoadError::Task(e.to_string()))??;
    Ok((store_catalogue(db, dir, loaded).await?, content))
}

/// Write the read catalogue in one transaction, replacing what was there.
async fn store_catalogue(
    db: &DatabaseConnection,
    dir: &Path,
    loaded: Loaded,
) -> Result<usize, LoadError> {
    let Loaded { campus, courses } = loaded;
    let courses: Vec<CourseFile> = courses.into_iter().map(|(_, c)| c).collect();
    let tx = db.begin().await?;
    episode::Entity::delete_many().exec(&tx).await?;
    season::Entity::delete_many().exec(&tx).await?;
    course_prerequisite::Entity::delete_many().exec(&tx).await?;
    course::Entity::delete_many().exec(&tx).await?;
    school::Entity::delete_many().exec(&tx).await?;

    let school_rows: Vec<school::ActiveModel> = campus
        .schools
        .iter()
        .enumerate()
        .map(|(i, s)| {
            Ok(school::ActiveModel {
                slug: Set(s.slug.clone()),
                title: Set(s.title.clone()),
                position: Set(db_position(dir, i)?),
                slot_i: Set(Some(s.slot.i)),
                slot_j: Set(Some(s.slot.j)),
                hidden: Set(s.hidden),
            })
        })
        .collect::<Result<_, LoadError>>()?;
    let mut course_rows = Vec::new();
    let mut prerequisite_rows = Vec::new();
    let mut season_rows = Vec::new();
    let mut episode_rows = Vec::new();
    for c in &courses {
        // read_courses checked that the school lists the course.
        let position = campus
            .schools
            .iter()
            .find(|s| s.slug == c.school)
            .and_then(|s| s.courses.iter().position(|x| x == &c.slug))
            .unwrap_or(0);
        course_rows.push(course::ActiveModel {
            slug: Set(c.slug.clone()),
            title: Set(c.title.clone()),
            school_slug: Set(c.school.clone()),
            format_version: Set(c.format_version),
            position: Set(db_position(dir, position)?),
            code: Set(c.code.clone()),
            summary: Set(c.summary.clone()),
            kitchen_picture: Set(c.kitchen_picture.as_ref().map(|p| p.file.clone())),
            kitchen_picture_alt: Set(c.kitchen_picture.as_ref().map(|p| p.alt.clone())),
        });
        for p in &c.prerequisites {
            prerequisite_rows.push(course_prerequisite::ActiveModel {
                course_slug: Set(c.slug.clone()),
                prerequisite_slug: Set(p.clone()),
            });
        }
        for (si, s) in c.seasons.iter().enumerate() {
            season_rows.push(season::ActiveModel {
                course_slug: Set(c.slug.clone()),
                slug: Set(s.slug.clone()),
                title: Set(s.title.clone()),
                position: Set(db_position(dir, si)?),
            });
            for (ei, e) in s.episodes.iter().enumerate() {
                episode_rows.push(episode::ActiveModel {
                    course_slug: Set(c.slug.clone()),
                    season_slug: Set(s.slug.clone()),
                    slug: Set(e.slug.clone()),
                    title: Set(e.title.clone()),
                    lesson: Set(e.lesson.clone()),
                    position: Set(db_position(dir, ei)?),
                });
            }
        }
    }
    // Parents before children, so every foreign key is satisfied.
    for chunk in school_rows.chunks(CHUNK) {
        school::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in course_rows.chunks(CHUNK) {
        course::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in prerequisite_rows.chunks(CHUNK) {
        course_prerequisite::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in season_rows.chunks(CHUNK) {
        season::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in episode_rows.chunks(CHUNK) {
        episode::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    tx.commit().await?;
    Ok(courses.len())
}

#[derive(Serialize, Default)]
struct Catalogue {
    schools: Vec<School>,
}

#[derive(Serialize)]
struct School {
    slug: String,
    title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    slot: Option<SlotFile>,
    /// Present, as true, only on a hidden school.
    #[serde(skip_serializing_if = "is_false")] // rule: catalogue-serves-hidden-only-when-true
    hidden: bool,
    courses: Vec<Course>,
}

/// Whether a flag is false, for `skip_serializing_if`, which hands over a reference.
#[expect(
    clippy::trivially_copy_pass_by_ref,
    reason = "serde calls the predicate with a reference to the field"
)]
const fn is_false(flag: &bool) -> bool {
    !*flag
}

#[derive(Serialize)]
struct Course {
    slug: String,
    title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    summary: Option<String>,
    /// The course card's picture: its address, served by the content routes, and its alt text.
    #[serde(rename = "kitchenPicture", skip_serializing_if = "Option::is_none")]
    kitchen_picture: Option<Picture>,
    prerequisites: Vec<String>,
    seasons: Vec<Season>,
}

#[derive(Serialize)]
struct Picture {
    src: String,
    alt: String,
}

#[derive(Serialize)]
struct Season {
    slug: String,
    title: String,
    episodes: Vec<Episode>,
}

#[derive(Serialize)]
struct Episode {
    slug: String,
    title: String,
    lesson: String,
}

/// Five queries, whatever the size of the catalogue: schools in campus
/// order, courses in their schools' order, every prerequisite edge, then
/// every season of those courses, then every episode of those seasons.
async fn read_catalogue(db: &DatabaseConnection) -> Result<Catalogue, DbErr> {
    let schools = school::Entity::find()
        .order_by_asc(school::Column::Position)
        .order_by_asc(school::Column::Slug)
        .all(db)
        .await?;
    let all_courses = course::Entity::find()
        .order_by_asc(course::Column::Position)
        .order_by_asc(course::Column::Slug)
        .all(db)
        .await?;
    let edges = course_prerequisite::Entity::find()
        .order_by_asc(course_prerequisite::Column::CourseSlug)
        // By code unit on every cluster: the column has no collation of its own,
        // so a plain order follows the cluster locale (en_US.utf8 puts `abb`
        // before `ab-c`; the web fixture and "C" put `ab-c` first).
        .order_by_asc(Expr::cust(
            r#""course_prerequisites"."prerequisite_slug" COLLATE "C""#,
        ))
        .all(db)
        .await?;
    let mut prerequisites: HashMap<String, Vec<String>> = HashMap::new();
    for e in edges {
        prerequisites
            .entry(e.course_slug)
            .or_default()
            .push(e.prerequisite_slug);
    }

    // Courses grouped under their school, in school order.
    let mut by_school: HashMap<String, Vec<course::Model>> = HashMap::new();
    for c in all_courses {
        by_school.entry(c.school_slug.clone()).or_default().push(c);
    }
    let grouped: Vec<Vec<course::Model>> = schools
        .iter()
        .map(|s| by_school.remove(&s.slug).unwrap_or_default())
        .collect();
    let courses: Vec<course::Model> = grouped.iter().flatten().cloned().collect();

    let mut seasons = courses.load_many(season::Entity, db).await?;
    for list in &mut seasons {
        list.sort_by_key(|s| s.position);
    }
    let flat: Vec<season::Model> = seasons.iter().flatten().cloned().collect();
    let mut episodes = flat.load_many(episode::Entity, db).await?;
    for list in &mut episodes {
        list.sort_by_key(|e| e.position);
    }
    let mut episodes = episodes.into_iter();
    let mut seasons = seasons.into_iter();

    let mut out = Catalogue::default();
    for (s, school_courses) in schools.into_iter().zip(grouped) {
        let slot = match (s.slot_i, s.slot_j) {
            (Some(i), Some(j)) => Some(SlotFile { i, j }),
            _ => None,
        };
        let mut courses_out = Vec::new();
        for c in school_courses {
            let season_list = seasons.next().unwrap_or_default();
            let seasons_out = season_list
                .into_iter()
                .map(|se| Season {
                    slug: se.slug,
                    title: se.title,
                    episodes: episodes
                        .next()
                        .unwrap_or_default()
                        .into_iter()
                        .map(|e| Episode {
                            slug: e.slug,
                            title: e.title,
                            lesson: e.lesson,
                        })
                        .collect(),
                })
                .collect();
            courses_out.push(Course {
                prerequisites: prerequisites.remove(&c.slug).unwrap_or_default(),
                code: c.code,
                summary: c.summary,
                kitchen_picture: c
                    .kitchen_picture
                    .zip(c.kitchen_picture_alt)
                    .map(|(_, alt)| Picture {
                        src: content::kitchen_picture_address(&c.slug),
                        alt,
                    }),
                slug: c.slug,
                title: c.title,
                seasons: seasons_out,
            });
        }
        out.schools.push(School {
            slug: s.slug,
            title: s.title,
            slot,
            hidden: s.hidden,
            courses: courses_out,
        });
    }
    Ok(out)
}

async fn catalogue(State(db): State<DatabaseConnection>) -> Result<Json<Catalogue>, StatusCode> {
    read_catalogue(&db).await.map(Json).map_err(|e| {
        tracing::error!("catalogue query failed: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

/// Build the HTTP router around a database connection (a pool inside) and
/// the sign in configuration, with no payment provider.
pub fn app(db: DatabaseConnection, auth: auth::Auth) -> Router {
    app_with_payments(db, auth, payments::Payments::default())
}

/// [`app`], taking webhooks from the given payment providers.
pub fn app_with_payments(
    db: DatabaseConnection,
    auth: auth::Auth,
    payments: payments::Payments,
) -> Router {
    app_with_content(db, auth, payments, content::Content::default())
}

/// [`app_with_payments`], also serving the given episode content.
pub fn app_with_content(
    db: DatabaseConnection,
    auth: auth::Auth,
    payments: payments::Payments,
    content: content::Content,
) -> Router {
    app_with_content_and_embeddings(
        db,
        auth,
        payments,
        content,
        std::sync::Arc::new(concepts::retrieve::NoEmbeddings),
    )
}

/// [`app_with_content`], with `embeddings` scoring concept search's vector
/// list.
pub fn app_with_content_and_embeddings(
    db: DatabaseConnection,
    auth: auth::Auth,
    payments: payments::Payments,
    content: content::Content,
    embeddings: std::sync::Arc<dyn concepts::retrieve::EmbeddingScorer>,
) -> Router {
    let router = Router::new()
        .route("/healthz", get(|| async { "ok" }))
        .route("/api/catalogue", get(catalogue))
        .with_state(db.clone())
        .merge(content::routes(content))
        .merge(concepts::search::routes_with(
            db.clone(),
            embeddings,
            auth.clone(),
        ))
        .merge(sync::routes(db.clone()))
        .merge(auth::routes(db.clone(), auth.clone()))
        .merge(payments::routes(db, payments));
    auth::protect(router, auth)
}
