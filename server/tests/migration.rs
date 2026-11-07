//! The migrations must create the catalogue tables, keys and foreign keys:
//! the four the old sqlx migration made, plus school order and place, course
//! order and the prerequisite table. Checked against `information_schema`.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use common::TestDb;
use sea_orm::{ConnectionTrait as _, DatabaseConnection, Statement};

async fn rows(db: &DatabaseConnection, sql: &str, cols: &[&str]) -> Vec<Vec<String>> {
    db.query_all_raw(Statement::from_string(
        db.get_database_backend(),
        sql.to_owned(),
    ))
    .await
    .unwrap()
    .iter()
    .map(|r| cols.iter().map(|c| r.try_get("", c).unwrap()).collect())
    .collect()
}

fn strs(rows: &[&[&str]]) -> Vec<Vec<String>> {
    rows.iter()
        .map(|r| r.iter().map(ToString::to_string).collect())
        .collect()
}

const OUR_TABLES: &str = "('schools','courses','seasons','episodes','course_prerequisites')";

#[tokio::test]
async fn migration_creates_the_five_tables() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT table_name::text AS t FROM information_schema.tables \
             WHERE table_schema = 'public' AND table_name IN {OUR_TABLES} ORDER BY 1"
        ),
        &["t"],
    )
    .await;
    assert_eq!(
        got,
        strs(&[
            &["course_prerequisites"],
            &["courses"],
            &["episodes"],
            &["schools"],
            &["seasons"]
        ])
    );
}

#[tokio::test]
async fn migration_creates_the_columns() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT table_name::text AS t, column_name::text AS c, data_type::text AS d, \
             is_nullable::text AS n FROM information_schema.columns \
             WHERE table_schema = 'public' AND table_name IN {OUR_TABLES} ORDER BY 1, 2"
        ),
        &["t", "c", "d", "n"],
    )
    .await;
    let want = strs(&[
        &["course_prerequisites", "course_slug", "text", "NO"],
        &["course_prerequisites", "prerequisite_slug", "text", "NO"],
        &["courses", "format_version", "integer", "NO"],
        &["courses", "position", "integer", "NO"],
        &["courses", "school_slug", "text", "NO"],
        &["courses", "slug", "text", "NO"],
        &["courses", "title", "text", "NO"],
        &["episodes", "course_slug", "text", "NO"],
        &["episodes", "lesson", "text", "NO"],
        &["episodes", "position", "integer", "NO"],
        &["episodes", "season_slug", "text", "NO"],
        &["episodes", "slug", "text", "NO"],
        &["episodes", "title", "text", "NO"],
        &["schools", "place_column", "integer", "YES"],
        &["schools", "place_columns", "integer", "YES"],
        &["schools", "place_row", "integer", "YES"],
        &["schools", "place_rows", "integer", "YES"],
        &["schools", "position", "integer", "NO"],
        &["schools", "slug", "text", "NO"],
        &["schools", "title", "text", "NO"],
        &["seasons", "course_slug", "text", "NO"],
        &["seasons", "position", "integer", "NO"],
        &["seasons", "slug", "text", "NO"],
        &["seasons", "title", "text", "NO"],
    ]);
    assert_eq!(got, want);
}

#[tokio::test]
async fn migration_creates_the_primary_keys() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT tc.table_name::text AS t, \
             string_agg(kcu.column_name::text, ',' ORDER BY kcu.ordinal_position) AS cols \
             FROM information_schema.table_constraints tc \
             JOIN information_schema.key_column_usage kcu \
               ON kcu.constraint_name = tc.constraint_name \
              AND kcu.constraint_schema = tc.constraint_schema \
              AND kcu.table_name = tc.table_name \
             WHERE tc.table_schema = 'public' AND tc.constraint_type = 'PRIMARY KEY' \
               AND tc.table_name IN {OUR_TABLES} \
             GROUP BY tc.table_name ORDER BY 1"
        ),
        &["t", "cols"],
    )
    .await;
    assert_eq!(
        got,
        strs(&[
            &["course_prerequisites", "course_slug,prerequisite_slug"],
            &["courses", "slug"],
            &["episodes", "course_slug,slug"],
            &["schools", "slug"],
            &["seasons", "course_slug,slug"],
        ])
    );
}

#[tokio::test]
async fn migration_creates_the_foreign_keys() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT kcu.table_name::text AS t, \
             string_agg(kcu.column_name::text, ',' ORDER BY kcu.ordinal_position) AS cols, \
             max(r.table_name::text) AS ref_table, \
             string_agg(r.column_name::text, ',' ORDER BY kcu.ordinal_position) AS ref_cols, \
             max(rc.delete_rule::text) AS on_delete \
             FROM information_schema.referential_constraints rc \
             JOIN information_schema.key_column_usage kcu \
               ON kcu.constraint_name = rc.constraint_name \
              AND kcu.constraint_schema = rc.constraint_schema \
             JOIN information_schema.key_column_usage r \
               ON r.constraint_name = rc.unique_constraint_name \
              AND r.constraint_schema = rc.unique_constraint_schema \
              AND r.ordinal_position = kcu.position_in_unique_constraint \
             WHERE kcu.table_schema = 'public' AND kcu.table_name IN {OUR_TABLES} \
             GROUP BY kcu.table_name, rc.constraint_name ORDER BY 1"
        ),
        &["t", "cols", "ref_table", "ref_cols", "on_delete"],
    )
    .await;
    assert_eq!(
        got,
        strs(&[
            &[
                "course_prerequisites",
                "course_slug",
                "courses",
                "slug",
                "CASCADE"
            ],
            &[
                "course_prerequisites",
                "prerequisite_slug",
                "courses",
                "slug",
                "CASCADE"
            ],
            &["courses", "school_slug", "schools", "slug", "NO ACTION"],
            &[
                "episodes",
                "course_slug,season_slug",
                "seasons",
                "course_slug,slug",
                "CASCADE"
            ],
            &["seasons", "course_slug", "courses", "slug", "CASCADE"],
        ])
    );
}

#[tokio::test]
async fn deleting_a_course_cascades_to_its_prerequisite_rows_on_both_ends() {
    let db = TestDb::migrated().await;
    let run = |sql: &'static str| {
        let conn = db.conn.clone();
        async move { conn.execute_unprepared(sql).await.unwrap() }
    };
    run("INSERT INTO schools (slug, title, position) VALUES ('s', 'S', 0)").await;
    run(
        "INSERT INTO courses (slug, title, school_slug, format_version, position) \
         VALUES ('a', 'A', 's', 1, 0), ('b', 'B', 's', 1, 1), ('c', 'C', 's', 1, 2)",
    )
    .await;
    run(
        "INSERT INTO course_prerequisites (course_slug, prerequisite_slug) \
         VALUES ('b', 'a'), ('c', 'a'), ('c', 'b')",
    )
    .await;
    // 'a' is the prerequisite end of two rows; 'c' is the course end of two.
    run("DELETE FROM courses WHERE slug = 'a'").await;
    let left = rows(
        &db.conn,
        "SELECT course_slug AS c, prerequisite_slug AS p FROM course_prerequisites ORDER BY 1, 2",
        &["c", "p"],
    )
    .await;
    assert_eq!(left, strs(&[&["c", "b"]]));
    run("DELETE FROM courses WHERE slug = 'c'").await;
    let left = rows(
        &db.conn,
        "SELECT course_slug AS c FROM course_prerequisites",
        &["c"],
    )
    .await;
    assert!(left.is_empty());
}

#[tokio::test]
async fn a_prerequisite_row_cannot_name_a_missing_course() {
    let db = TestDb::migrated().await;
    db.conn
        .execute_unprepared("INSERT INTO schools (slug, title, position) VALUES ('s', 'S', 0)")
        .await
        .unwrap();
    db.conn
        .execute_unprepared(
            "INSERT INTO courses (slug, title, school_slug, format_version, position) \
             VALUES ('a', 'A', 's', 1, 0)",
        )
        .await
        .unwrap();
    let err = db
        .conn
        .execute_unprepared(
            "INSERT INTO course_prerequisites (course_slug, prerequisite_slug) VALUES ('a', 'ghost')",
        )
        .await;
    assert!(err.is_err());
}

/// How many migrations come before the episode lesson one, counted from its
/// own place in the list so a later migration needs no edit here.
fn migrations_before_lesson() -> u32 {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let at = Migrator::migrations()
        .iter()
        .position(|m| m.name().ends_with("_episode_lesson"))
        .unwrap(); // a missing migration is the test failing
    u32::try_from(at).unwrap()
}

#[tokio::test]
async fn the_lesson_migration_fills_old_rows_with_empty_and_drops_the_default() {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let db = TestDb::empty().await;
    Migrator::up(&db.conn, Some(migrations_before_lesson()))
        .await
        .unwrap();
    // Before the migration the column does not exist yet.
    assert!(
        db.conn
            .execute_unprepared("SELECT lesson FROM episodes")
            .await
            .is_err()
    );
    db.conn
        .execute_unprepared(
            "INSERT INTO schools (slug, title, position) VALUES ('sch', 'School', 0); \
             INSERT INTO courses (slug, title, school_slug, format_version, position) \
               VALUES ('crs', 'Course', 'sch', 1, 0); \
             INSERT INTO seasons (course_slug, slug, title, position) \
               VALUES ('crs', 'season-1', 'Season', 0); \
             INSERT INTO episodes (course_slug, season_slug, slug, title, position) \
               VALUES ('crs', 'season-1', 'old-episode', 'Old', 0);",
        )
        .await
        .unwrap();

    Migrator::up(&db.conn, None).await.unwrap();

    // The row from before survived and its lesson is the empty string.
    assert_eq!(
        rows(
            &db.conn,
            "SELECT slug::text AS s, lesson::text AS l FROM episodes",
            &["s", "l"],
        )
        .await,
        strs(&[&["old-episode", ""]])
    );
    // The default was dropped: a new row without a lesson is refused.
    let refused = db
        .conn
        .execute_unprepared(
            "INSERT INTO episodes (course_slug, season_slug, slug, title, position) \
             VALUES ('crs', 'season-1', 'new-episode', 'New', 1)",
        )
        .await;
    assert!(refused.is_err(), "an episode without a lesson was accepted");
    assert_eq!(
        rows(
            &db.conn,
            "SELECT coalesce(column_default::text, 'none') AS d FROM information_schema.columns \
             WHERE table_name = 'episodes' AND column_name = 'lesson'",
            &["d"],
        )
        .await,
        strs(&[&["none"]])
    );
}
