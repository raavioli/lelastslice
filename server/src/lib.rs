//! Le Last Slice server: catalogue loader and HTTP API.

use std::path::{Path, PathBuf};

use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::prelude::*;
use sea_orm::{DatabaseConnection, QueryOrder, Set, TransactionTrait};
use serde::{Deserialize, Serialize};

pub mod entities;
pub mod migration;

use entities::{course, episode, school, season};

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
    Db(#[from] sea_orm::DbErr),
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

/// Rows per INSERT, to stay far below Postgres's bind parameter limit.
const CHUNK: usize = 1000;

/// Replace the whole catalogue with the courses found under `dir`, in one
/// transaction. Returns the number of courses loaded.
pub async fn load_courses(db: &DatabaseConnection, dir: &Path) -> Result<usize, LoadError> {
    let courses = read_courses(dir)?;
    let tx = db.begin().await?;
    episode::Entity::delete_many().exec(&tx).await?;
    season::Entity::delete_many().exec(&tx).await?;
    course::Entity::delete_many().exec(&tx).await?;
    school::Entity::delete_many().exec(&tx).await?;

    // One row per school slug; the first title seen wins.
    let mut schools: Vec<school::ActiveModel> = Vec::new();
    let mut course_rows = Vec::new();
    let mut season_rows = Vec::new();
    let mut episode_rows = Vec::new();
    for c in &courses {
        if !schools.iter().any(|s| s.slug == Set(c.school.slug.clone())) {
            schools.push(school::ActiveModel {
                slug: Set(c.school.slug.clone()),
                title: Set(c.school.title.clone()),
            });
        }
        course_rows.push(course::ActiveModel {
            slug: Set(c.slug.clone()),
            title: Set(c.title.clone()),
            school_slug: Set(c.school.slug.clone()),
            format_version: Set(c.format_version),
        });
        for (si, s) in c.seasons.iter().enumerate() {
            season_rows.push(season::ActiveModel {
                course_slug: Set(c.slug.clone()),
                slug: Set(s.slug.clone()),
                title: Set(s.title.clone()),
                position: Set(si as i32),
            });
            for (ei, e) in s.episodes.iter().enumerate() {
                episode_rows.push(episode::ActiveModel {
                    course_slug: Set(c.slug.clone()),
                    season_slug: Set(s.slug.clone()),
                    slug: Set(e.slug.clone()),
                    title: Set(e.title.clone()),
                    position: Set(ei as i32),
                });
            }
        }
    }
    // Parents before children, so every foreign key is satisfied.
    for chunk in schools.chunks(CHUNK) {
        school::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in course_rows.chunks(CHUNK) {
        course::Entity::insert_many(chunk.to_vec())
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

/// Three queries, whatever the size of the catalogue: courses joined to
/// their school (ordered in SQL), then every season of those courses, then
/// every episode of those seasons.
async fn read_catalogue(db: &DatabaseConnection) -> Result<Catalogue, DbErr> {
    let rows: Vec<(course::Model, Option<school::Model>)> = course::Entity::find()
        .find_also_related(school::Entity)
        .order_by_asc(school::Column::Title)
        .order_by_asc(school::Column::Slug)
        .order_by_asc(course::Column::Title)
        .order_by_asc(course::Column::Slug)
        .all(db)
        .await?;
    let (courses, schools): (Vec<_>, Vec<_>) = rows.into_iter().unzip();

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

    let mut out = Catalogue::default();
    for ((c, school), season_list) in courses.into_iter().zip(schools).zip(seasons) {
        let school = school.expect("courses.school_slug is a non null foreign key");
        let seasons_out = season_list
            .into_iter()
            .map(|s| Season {
                slug: s.slug,
                title: s.title,
                episodes: episodes
                    .next()
                    .unwrap_or_default()
                    .into_iter()
                    .map(|e| Episode {
                        slug: e.slug,
                        title: e.title,
                    })
                    .collect(),
            })
            .collect();
        let course_out = Course {
            slug: c.slug,
            title: c.title,
            seasons: seasons_out,
        };
        match out.schools.last_mut() {
            Some(last) if last.slug == school.slug => last.courses.push(course_out),
            _ => out.schools.push(School {
                slug: school.slug,
                title: school.title,
                courses: vec![course_out],
            }),
        }
    }
    Ok(out)
}

async fn catalogue(State(db): State<DatabaseConnection>) -> Result<Json<Catalogue>, StatusCode> {
    read_catalogue(&db).await.map(Json).map_err(|e| {
        tracing::error!("catalogue query failed: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

/// Build the HTTP router around a database connection (a pool inside).
pub fn app(db: DatabaseConnection) -> Router {
    Router::new()
        .route("/healthz", get(|| async { "ok" }))
        .route("/api/catalogue", get(catalogue))
        .with_state(db)
}
