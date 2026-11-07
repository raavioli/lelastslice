//! The knowledge graph migration: the five ERD tables, the seeded trust
//! tiers, the full text search column and its GIN index. Checked against
//! `information_schema`, `pg_indexes` and by inserting rows the constraints must
//! refuse.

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

const TABLES: &str = "('trust_tier','concept','concept_link','concept_episode','concept_citation','concept_predicate')";

#[tokio::test]
async fn migration_creates_the_columns() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        &format!(
            "SELECT table_name::text AS t, column_name::text AS c, data_type::text AS d, \
             is_nullable::text AS n FROM information_schema.columns \
             WHERE table_schema = 'public' AND table_name IN {TABLES} ORDER BY 1, 2"
        ),
        &["t", "c", "d", "n"],
    )
    .await;
    let want = strs(&[
        &["concept", "body", "text", "NO"],
        &["concept", "bundle_rev", "text", "NO"],
        &["concept", "content_hash", "text", "NO"],
        &["concept", "description", "text", "YES"],
        &["concept", "embedding", "ARRAY", "YES"],
        &["concept", "id", "text", "NO"],
        &["concept", "search", "tsvector", "YES"],
        &["concept", "slug", "text", "NO"],
        &["concept", "stale_after", "date", "YES"],
        &["concept", "stale_reason", "text", "YES"],
        &["concept", "status", "text", "NO"],
        &["concept", "superseded_at", "date", "YES"],
        &["concept", "superseded_by", "text", "YES"],
        &["concept", "tags", "ARRAY", "NO"],
        &["concept", "title", "text", "NO"],
        &["concept", "trust_tier", "text", "NO"],
        &["concept", "type", "text", "NO"],
        &["concept_citation", "concept_id", "text", "NO"],
        &["concept_citation", "course_slug", "text", "YES"],
        &["concept_citation", "episode_slug", "text", "YES"],
        &["concept_citation", "fact_id", "text", "YES"],
        &["concept_citation", "n", "integer", "NO"],
        &["concept_citation", "source_id", "text", "YES"],
        &["concept_citation", "title", "text", "NO"],
        &["concept_citation", "url", "text", "NO"],
        &["concept_episode", "concept_id", "text", "NO"],
        &["concept_episode", "course_slug", "text", "NO"],
        &["concept_episode", "episode_slug", "text", "NO"],
        &["concept_episode", "relation", "text", "NO"],
        &["concept_link", "date", "date", "YES"],
        &["concept_link", "from_id", "text", "NO"],
        &["concept_link", "predicate", "text", "NO"],
        &["concept_link", "resolved", "boolean", "NO"],
        &["concept_link", "source", "integer", "YES"],
        &["concept_link", "to_id", "text", "NO"],
        &["concept_predicate", "inverse", "text", "YES"],
        &["concept_predicate", "meaning", "text", "NO"],
        &["concept_predicate", "predicate", "text", "NO"],
        &["concept_predicate", "single", "boolean", "NO"],
        &["concept_predicate", "weights", "jsonb", "NO"],
        &["trust_tier", "meaning", "text", "NO"],
        &["trust_tier", "rank", "integer", "NO"],
        &["trust_tier", "tier", "text", "NO"],
    ]);
    assert_eq!(got, want);
}

#[tokio::test]
async fn the_trust_tiers_are_seeded_in_order() {
    let db = TestDb::migrated().await;
    let got = rows(
        &db.conn,
        "SELECT tier, rank::text AS rank FROM trust_tier ORDER BY rank",
        &["tier", "rank"],
    )
    .await;
    assert_eq!(
        got,
        strs(&[
            &["human-reviewed", "0"],
            &["machine-confirmed", "1"],
            &["unverified", "2"],
        ])
    );
}

#[tokio::test]
async fn the_search_column_is_generated_and_gin_indexed() {
    let db = TestDb::migrated().await;
    db.conn
        .execute_unprepared(
            "INSERT INTO concept (id, type, title, body, trust_tier, status, bundle_rev, content_hash) \
             VALUES ('softmax', 'Concept', 'Softmax', 'Turns scores into probabilities.', \
             'unverified', 'current', 'r', 'h')",
        )
        .await
        .unwrap();
    let got = rows(
        &db.conn,
        "SELECT id FROM concept WHERE search @@ websearch_to_tsquery('english', 'probability')",
        &["id"],
    )
    .await;
    assert_eq!(got, strs(&[&["softmax"]]));
    let idx = rows(
        &db.conn,
        "SELECT indexdef FROM pg_indexes WHERE tablename = 'concept' AND indexdef LIKE '%gin%'",
        &["indexdef"],
    )
    .await;
    assert_eq!(idx.len(), 1, "{idx:?}");
    assert!(idx[0][0].contains("(search)"), "{idx:?}");
}

#[tokio::test]
async fn the_slug_is_the_last_path_segment_and_unique_across_folders() {
    let db = TestDb::migrated().await;
    let insert = |id: &str| {
        format!(
            "INSERT INTO concept (id, type, title, body, trust_tier, status, bundle_rev, \
             content_hash) VALUES ('{id}', 'Concept', 'T', '', 'unverified', 'current', 'r', 'h')"
        )
    };
    db.conn
        .execute_unprepared(&insert("language-models/softmax"))
        .await
        .unwrap();
    let got = rows(&db.conn, "SELECT slug FROM concept", &["slug"]).await;
    assert_eq!(got, strs(&[&["softmax"]]));
    // The same slug in another folder is refused; a different one is not.
    assert!(
        db.conn
            .execute_unprepared(&insert("statistics/softmax"))
            .await
            .is_err()
    );
    db.conn
        .execute_unprepared(&insert("statistics/logit"))
        .await
        .unwrap();
}

#[tokio::test]
async fn constraints_refuse_bad_rows() {
    let db = TestDb::migrated().await;
    let insert = |tier: &str, status: &str, sup: &str| {
        format!(
            "INSERT INTO concept (id, type, title, body, trust_tier, status, superseded_by, \
             bundle_rev, content_hash) VALUES ('a', 'Concept', 'A', '', '{tier}', '{status}', \
             {sup}, 'r', 'h')"
        )
    };
    // An unknown trust tier, an unknown status and a successor that does not
    // exist are all refused.
    assert!(
        db.conn
            .execute_unprepared(&insert("nonsense", "current", "NULL"))
            .await
            .is_err()
    );
    assert!(
        db.conn
            .execute_unprepared(&insert("unverified", "weird", "NULL"))
            .await
            .is_err()
    );
    assert!(
        db.conn
            .execute_unprepared(&insert("unverified", "superseded", "'ghost'"))
            .await
            .is_err()
    );
    // The same good row is accepted, so the refusals above were the
    // constraints and not a typo in the statement.
    db.conn
        .execute_unprepared(&insert("unverified", "current", "NULL"))
        .await
        .unwrap();
}

#[tokio::test]
async fn the_gist_migration_rolls_back_to_the_first_search_column_and_reapplies() {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let db = TestDb::migrated().await;
    let names: Vec<String> = Migrator::migrations()
        .iter()
        .map(|m| m.name().to_owned())
        .collect();
    let at = names
        .iter()
        .position(|n| n.ends_with("_knowledge_graph_gist"))
        .unwrap();
    let steps = u32::try_from(names.len() - at).unwrap();
    let columns = "SELECT count(*)::text AS n FROM information_schema.columns \
                   WHERE table_name = 'concept' AND column_name IN ('description', 'tags')";
    Migrator::down(&db.conn, Some(steps)).await.unwrap();
    assert_eq!(rows(&db.conn, columns, &["n"]).await, vec![vec!["0"]]);
    // The first search column is back and still works.
    db.conn
        .execute_unprepared(
            "INSERT INTO concept (id, type, title, body, trust_tier, status, bundle_rev, content_hash) \
             VALUES ('a', 'Concept', 'Zebra', 'b', 'unverified', 'current', 'r', 'h')",
        )
        .await
        .unwrap();
    let hit =
        "SELECT count(*)::text AS n FROM concept WHERE search @@ to_tsquery('english', 'zebra')";
    assert_eq!(rows(&db.conn, hit, &["n"]).await, vec![vec!["1"]]);
    db.conn
        .execute_unprepared("DELETE FROM concept")
        .await
        .unwrap();
    Migrator::up(&db.conn, None).await.unwrap();
    assert_eq!(rows(&db.conn, columns, &["n"]).await, vec![vec!["2"]]);
}

#[tokio::test]
async fn the_vectors_migration_rolls_back_and_reapplies() {
    use lelastslice_server::migration::{Migrator, MigratorTrait as _};
    let db = TestDb::migrated().await;
    let names: Vec<String> = Migrator::migrations()
        .iter()
        .map(|m| m.name().to_owned())
        .collect();
    let at = names
        .iter()
        .position(|n| n.ends_with("_concept_vectors"))
        .unwrap();
    let steps = u32::try_from(names.len() - at).unwrap();
    let table = "SELECT count(*)::text AS n FROM information_schema.tables WHERE table_name = 'concept_vector_space'";
    assert_eq!(rows(&db.conn, table, &["n"]).await, vec![vec!["1"]]);
    Migrator::down(&db.conn, Some(steps)).await.unwrap();
    assert_eq!(rows(&db.conn, table, &["n"]).await, vec![vec!["0"]]);
    Migrator::up(&db.conn, None).await.unwrap();
    assert_eq!(rows(&db.conn, table, &["n"]).await, vec![vec!["1"]]);
}
