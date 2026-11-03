//! Le Last Slice server: catalogue loader and HTTP API.

use std::path::{Path, PathBuf};

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use sqlx::PgPool;

/// Embedded migrations from `server/migrations/`.
pub static MIGRATOR: sqlx::migrate::Migrator = sqlx::migrate!("./migrations");

/// The only course.json format version this slice understands.
const FORMAT_VERSION: i32 = 0;

#[derive(Debug, thiserror::Error)]
pub enum LoadError {
    #[error("cannot read {}: {source}", path.display())]
    Io {
        path: PathBuf,
        source: std::io::Error,
    },
    #[error("cannot parse {}: {source}", path.display())]
    Parse {
        path: PathBuf,
        source: serde_json::Error,
    },
    #[error("{}: unsupported formatVersion {found}, expected {FORMAT_VERSION}", path.display())]
    Version { path: PathBuf, found: i32 },
    #[error("database error: {0}")]
    Db(#[from] sqlx::Error),
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct CourseFile {
    format_version: i32,
    slug: String,
    title: String,
    school: Named,
    seasons: Vec<SeasonFile>,
}

#[derive(Deserialize)]
struct Named {
    slug: String,
    title: String,
}

#[derive(Deserialize)]
struct SeasonFile {
    slug: String,
    title: String,
    episodes: Vec<Named>,
}

/// Read every `<dir>/*/course.json`. Folders without one are skipped.
fn read_courses(dir: &Path) -> Result<Vec<CourseFile>, LoadError> {
    let io = |path: &Path| {
        let path = path.to_path_buf();
        move |source| LoadError::Io { path, source }
    };
    let mut folders = Vec::new();
    for entry in std::fs::read_dir(dir).map_err(io(dir))? {
        let path = entry.map_err(io(dir))?.path();
        if path.is_dir() {
            folders.push(path);
        }
    }
    folders.sort();
    let mut courses = Vec::new();
    for folder in folders {
        let file = folder.join("course.json");
        if !file.is_file() {
            continue;
        }
        let text = std::fs::read_to_string(&file).map_err(io(&file))?;
        let course: CourseFile =
            serde_json::from_str(&text).map_err(|source| LoadError::Parse {
                path: file.clone(),
                source,
            })?;
        if course.format_version != FORMAT_VERSION {
            return Err(LoadError::Version {
                path: file,
                found: course.format_version,
            });
        }
        courses.push(course);
    }
    Ok(courses)
}

/// Replace the whole catalogue with the courses found under `dir`, in one
/// transaction. Returns the number of courses loaded.
pub async fn load_courses(pool: &PgPool, dir: &Path) -> Result<usize, LoadError> {
    let courses = read_courses(dir)?;
    let mut tx = pool.begin().await?;
    sqlx::query("DELETE FROM episodes")
        .execute(&mut *tx)
        .await?;
    sqlx::query("DELETE FROM seasons").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM courses").execute(&mut *tx).await?;
    sqlx::query("DELETE FROM schools").execute(&mut *tx).await?;
    for c in &courses {
        sqlx::query(
            "INSERT INTO schools (slug, title) VALUES ($1, $2) ON CONFLICT (slug) DO NOTHING",
        )
        .bind(&c.school.slug)
        .bind(&c.school.title)
        .execute(&mut *tx)
        .await?;
        sqlx::query(
            "INSERT INTO courses (slug, title, school_slug, format_version) VALUES ($1, $2, $3, $4)",
        )
        .bind(&c.slug)
        .bind(&c.title)
        .bind(&c.school.slug)
        .bind(c.format_version)
        .execute(&mut *tx)
        .await?;
        for (si, s) in c.seasons.iter().enumerate() {
            sqlx::query(
                "INSERT INTO seasons (course_slug, slug, title, position) VALUES ($1, $2, $3, $4)",
            )
            .bind(&c.slug)
            .bind(&s.slug)
            .bind(&s.title)
            .bind(si as i32)
            .execute(&mut *tx)
            .await?;
            for (ei, e) in s.episodes.iter().enumerate() {
                sqlx::query(
                    "INSERT INTO episodes (course_slug, season_slug, slug, title, position) \
                     VALUES ($1, $2, $3, $4, $5)",
                )
                .bind(&c.slug)
                .bind(&s.slug)
                .bind(&e.slug)
                .bind(&e.title)
                .bind(ei as i32)
                .execute(&mut *tx)
                .await?;
            }
        }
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
    courses: Vec<Course>,
}

#[derive(Serialize)]
struct Course {
    slug: String,
    title: String,
    seasons: Vec<Season>,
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
}

async fn read_catalogue(pool: &PgPool) -> Result<Catalogue, sqlx::Error> {
    let schools: Vec<(String, String)> =
        sqlx::query_as("SELECT slug, title FROM schools ORDER BY title, slug")
            .fetch_all(pool)
            .await?;
    let courses: Vec<(String, String, String)> =
        sqlx::query_as("SELECT slug, title, school_slug FROM courses ORDER BY title, slug")
            .fetch_all(pool)
            .await?;
    let seasons: Vec<(String, String, String)> = sqlx::query_as(
        "SELECT course_slug, slug, title FROM seasons ORDER BY course_slug, position",
    )
    .fetch_all(pool)
    .await?;
    let episodes: Vec<(String, String, String, String)> = sqlx::query_as(
        "SELECT course_slug, season_slug, slug, title FROM episodes \
         ORDER BY course_slug, season_slug, position",
    )
    .fetch_all(pool)
    .await?;

    let mut out = Catalogue::default();
    for (slug, title) in schools {
        let mut school_courses = Vec::new();
        for (c_slug, c_title, _) in courses.iter().filter(|c| c.2 == slug) {
            let season_list = seasons
                .iter()
                .filter(|s| &s.0 == c_slug)
                .map(|(_, s_slug, s_title)| Season {
                    slug: s_slug.clone(),
                    title: s_title.clone(),
                    episodes: episodes
                        .iter()
                        .filter(|e| &e.0 == c_slug && &e.1 == s_slug)
                        .map(|e| Episode {
                            slug: e.2.clone(),
                            title: e.3.clone(),
                        })
                        .collect(),
                })
                .collect();
            school_courses.push(Course {
                slug: c_slug.clone(),
                title: c_title.clone(),
                seasons: season_list,
            });
        }
        out.schools.push(School {
            slug,
            title,
            courses: school_courses,
        });
    }
    Ok(out)
}

async fn catalogue(State(pool): State<PgPool>) -> Result<Json<Catalogue>, StatusCode> {
    read_catalogue(&pool).await.map(Json).map_err(|e| {
        tracing::error!("catalogue query failed: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

/// Build the HTTP router around a connection pool.
pub fn app(pool: PgPool) -> Router {
    Router::new()
        .route("/healthz", get(|| async { "ok" }))
        .route("/api/catalogue", get(catalogue))
        .with_state(pool)
}
