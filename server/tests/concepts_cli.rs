//! `lelastslice-server concepts index` and `concepts check`, run as the
//! binary: exit codes, messages, and the database left as it should be.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::path::Path;
use std::process::Command;

use common::TestDb;
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::entities::concept;
use sea_orm::{EntityTrait as _, PaginatorTrait as _};

fn run_cli(db: &TestDb, args: &[&str]) -> std::process::Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(args)
        .env_clear()
        .env("DATABASE_URL", db.url())
        .output()
        .unwrap()
}

fn text(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

/// Write a concept file and refresh the index.md files (refused, and so
/// left stale, while a file does not parse).
fn write(dir: &Path, name: &str, body: &str) {
    std::fs::write(dir.join(name), body).unwrap();
    let _ = write_indexes(dir);
}

const GOOD: &str = "---\ntype: Concept\ntitle: T\n---\nBody.\n";

#[tokio::test]
async fn check_validates_without_a_database() {
    let db = TestDb::migrated().await;
    let dir = tempfile::tempdir().unwrap();
    write(dir.path(), "a.md", GOOD);
    let d = dir.path().to_str().unwrap();
    let ok = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert!(ok.status.success(), "{}", text(&ok.stderr));
    assert!(text(&ok.stdout).contains("ok: 1 concepts"));

    write(dir.path(), "bad.md", "---\ntitle: No type\n---\nB\n");
    let bad = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert_eq!(bad.status.code(), Some(1));
    assert!(
        text(&bad.stderr).contains("bad.md"),
        "{}",
        text(&bad.stderr)
    );
}

#[tokio::test]
async fn index_fills_the_tables_and_a_bad_bundle_changes_nothing() {
    let db = TestDb::migrated().await;
    let dir = tempfile::tempdir().unwrap();
    write(dir.path(), "a.md", GOOD);
    write(dir.path(), "b.md", GOOD);
    let d = dir.path().to_str().unwrap();
    let ok = run_cli(&db, &["concepts", "index", "--dir", d, "--rev", "r1"]);
    assert!(ok.status.success(), "{}", text(&ok.stderr));
    assert!(text(&ok.stdout).contains("indexed 2 concepts"));
    assert!(text(&ok.stdout).contains("revision r1"));
    assert_eq!(concept::Entity::find().count(&db.conn).await.unwrap(), 2);

    write(dir.path(), "bad.md", "no frontmatter");
    let bad = run_cli(&db, &["concepts", "index", "--dir", d, "--rev", "r2"]);
    assert_eq!(bad.status.code(), Some(1));
    assert!(
        text(&bad.stderr).contains("bad.md"),
        "{}",
        text(&bad.stderr)
    );
    assert_eq!(concept::Entity::find().count(&db.conn).await.unwrap(), 2);
}

#[tokio::test]
async fn the_folder_comes_from_the_environment_when_no_flag_is_given() {
    let db = TestDb::migrated().await;
    let dir = tempfile::tempdir().unwrap();
    write(dir.path(), "a.md", GOOD);
    let out = Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(["concepts", "index", "--rev", "r"])
        .env_clear()
        .env("DATABASE_URL", db.url())
        .env("CONCEPTS_DIR", dir.path())
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", text(&out.stderr));
    assert_eq!(concept::Entity::find().count(&db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn reindex_writes_the_index_files_that_check_demands() {
    let db = TestDb::migrated().await;
    let dir = tempfile::tempdir().unwrap();
    std::fs::write(dir.path().join("a.md"), GOOD).unwrap();
    let d = dir.path().to_str().unwrap();
    let before = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert_eq!(before.status.code(), Some(1));
    assert!(
        text(&before.stderr).contains("index.md"),
        "{}",
        text(&before.stderr)
    );

    let re = run_cli(&db, &["concepts", "reindex", "--dir", d]);
    assert!(re.status.success(), "{}", text(&re.stderr));
    assert!(
        text(&re.stdout).contains("wrote 1 index.md"),
        "{}",
        text(&re.stdout)
    );
    assert!(dir.path().join("index.md").is_file());
    let after = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert!(after.status.success(), "{}", text(&after.stderr));
}

#[tokio::test]
async fn check_warns_about_a_link_to_a_concept_not_written_yet_but_passes() {
    let db = TestDb::migrated().await;
    let dir = tempfile::tempdir().unwrap();
    write(
        dir.path(),
        "a.md",
        "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: needs, object: /future.md }\n---\nB\n",
    );
    let d = dir.path().to_str().unwrap();
    let out = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert!(out.status.success(), "{}", text(&out.stderr));
    assert!(
        text(&out.stderr).contains("warning:"),
        "{}",
        text(&out.stderr)
    );
    assert!(
        text(&out.stderr).contains("future"),
        "{}",
        text(&out.stderr)
    );
}

#[tokio::test]
async fn bad_arguments_are_a_usage_error() {
    let db = TestDb::migrated().await;
    let out = run_cli(&db, &["concepts", "index", "--dir"]);
    assert_eq!(out.status.code(), Some(2));
}
