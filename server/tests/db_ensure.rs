//! `lelastslice-server db ensure` and `db drop`, run as the binary: they make
//! the database that `DATABASE_URL` names when it is missing, and remove a
//! preview's database, for a preview of a draft
//! (docs/specs/episode-pages.md, "Previewing a draft").

#![expect(
    clippy::unwrap_used,
    clippy::expect_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

use std::process::{Command, Output};

use sea_orm::{ConnectionTrait as _, Database, DbBackend, Statement};

fn base_url() -> String {
    std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests")
}

/// `DATABASE_URL` with its database name replaced by `name`.
fn url_for(name: &str) -> String {
    let base = base_url();
    let (prefix, _) = base.rsplit_once('/').unwrap();
    format!("{prefix}/{name}")
}

fn db(command: &str, url: &str) -> Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(["db", command])
        .env_clear()
        .env("DATABASE_URL", url)
        .output()
        .unwrap()
}

fn ensure(url: &str) -> Output {
    db("ensure", url)
}

fn text(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

async fn exists(name: &str) -> bool {
    let admin = Database::connect(base_url()).await.unwrap();
    let row = admin
        .query_one_raw(Statement::from_sql_and_values(
            DbBackend::Postgres,
            "SELECT 1 FROM pg_database WHERE datname = $1",
            [name.into()],
        ))
        .await
        .unwrap();
    admin.close().await.unwrap();
    row.is_some()
}

/// Drop `name` if it is there, on a runtime of its own so it also runs from
/// `Drop` while a failed test unwinds.
fn drop_now(name: &str) {
    let name = name.to_owned();
    let url = base_url();
    std::thread::spawn(move || {
        tokio::runtime::Builder::new_current_thread()
            .enable_all()
            .build()
            .unwrap()
            .block_on(async {
                if let Ok(admin) = Database::connect(&url).await {
                    let _ = admin
                        .execute_unprepared(&format!(
                            "DROP DATABASE IF EXISTS \"{name}\" WITH (FORCE)"
                        ))
                        .await;
                }
            });
    })
    .join()
    .unwrap();
}

/// A database name for one test, dropped before it starts and again when the
/// test ends, pass or fail.
struct Scratch(String);

impl Scratch {
    fn new(stem: &str) -> Self {
        let name = format!("{stem}_{}", std::process::id());
        drop_now(&name);
        Self(name)
    }
}

impl Drop for Scratch {
    fn drop(&mut self) {
        drop_now(&self.0);
    }
}

#[tokio::test]
async fn makes_a_missing_database_once_and_then_leaves_it() {
    let s = Scratch::new("lls_test_ensure");
    let (name, url) = (&s.0, url_for(&s.0));

    let first = ensure(&url);
    assert!(first.status.success(), "{}", text(&first.stderr));
    assert_eq!(
        text(&first.stdout).trim(),
        format!("created database {name}")
    );
    let conn = Database::connect(&url).await.unwrap();
    conn.execute_unprepared("SELECT 1").await.unwrap();
    conn.close().await.unwrap();

    let again = ensure(&url);
    assert!(again.status.success(), "{}", text(&again.stderr));
    assert_eq!(
        text(&again.stdout).trim(),
        format!("database {name} exists")
    );
}

#[test]
fn refuses_a_name_that_is_not_plain_lower_case() {
    for name in ["Bad", "a-b", "x;drop", "1abc", ""] {
        let out = ensure(&url_for(name));
        assert_eq!(out.status.code(), Some(1), "{name}: {}", text(&out.stdout));
        assert!(
            text(&out.stderr).contains("refused"),
            "{name}: {}",
            text(&out.stderr)
        );
    }
}

#[test]
fn refuses_a_url_with_no_database_and_never_prints_the_password() {
    for url in [
        "postgres://u:sekret@localhost:55432",
        "postgres://u:sekret@localhost:55432/",
        "postgres://u:sekret@localhost:55432/Bad",
        "not a url sekret",
    ] {
        for command in ["ensure", "drop"] {
            let out = db(command, url);
            assert_eq!(out.status.code(), Some(1), "{command} {url}");
            let said = text(&out.stdout) + &text(&out.stderr);
            assert!(said.contains("refused"), "{command} {url}: {said}");
            assert!(!said.contains("sekret"), "{command} {url}: {said}");
        }
    }
}

#[test]
fn refuses_a_query_that_could_point_the_connection_elsewhere() {
    // The URL's own database is real, so only the query can be the reason.
    for query in [
        "host=elsewhere.example.com",
        "hostaddr=192.0.2.1",
        "dbname=lelastslice",
        "user=postgres",
        "options=-c%20search_path%3Dx",
    ] {
        for command in ["ensure", "drop"] {
            let url = format!("{}?{query}", url_for("lls_preview_query_check"));
            let out = db(command, &url);
            assert_eq!(out.status.code(), Some(1), "{command} {query}");
            assert!(text(&out.stderr).contains("refused"), "{command} {query}");
        }
    }
}

#[tokio::test]
async fn drop_removes_only_a_preview_database() {
    let s = Scratch::new("lls_preview_test");
    let (name, url) = (&s.0, url_for(&s.0));
    assert!(ensure(&url).status.success());
    assert!(exists(name).await);

    let out = db("drop", &url);
    assert!(out.status.success(), "{}", text(&out.stderr));
    assert_eq!(text(&out.stdout).trim(), format!("dropped database {name}"));
    assert!(!exists(name).await);
    let again = db("drop", &url);
    assert!(again.status.success(), "{}", text(&again.stderr));
    assert_eq!(
        text(&again.stdout).trim(),
        format!("database {name} does not exist")
    );

    // Any other database is refused and left alone.
    let other = Scratch::new("lls_test_keep");
    assert!(ensure(&url_for(&other.0)).status.success());
    let out = db("drop", &url_for(&other.0));
    assert_eq!(out.status.code(), Some(1));
    assert!(
        text(&out.stderr).contains("lls_preview_"),
        "{}",
        text(&out.stderr)
    );
    assert!(exists(&other.0).await);
}

#[tokio::test]
async fn drop_refuses_names_that_are_only_near_the_preview_prefix() {
    // An existing database under each near name, so a refusal is not just "missing".
    let near = Scratch::new("lls_previewx");
    assert!(ensure(&url_for(&near.0)).status.success());
    for name in [
        near.0.clone(),
        format!("LLS_PREVIEW_x_{}", std::process::id()),
        "lls_preview_x%22".to_owned(),
        "lls_preview_x%22%3B".to_owned(),
    ] {
        let out = db("drop", &url_for(&name));
        assert_eq!(out.status.code(), Some(1), "{name}: {}", text(&out.stdout));
        assert!(text(&out.stderr).contains("refused"), "{name}");
    }
    assert!(exists(&near.0).await);
}

#[tokio::test]
async fn drop_removes_a_preview_database_that_still_has_a_connection() {
    let s = Scratch::new("lls_preview_busy");
    let url = url_for(&s.0);
    assert!(ensure(&url).status.success());
    let held = Database::connect(&url).await.unwrap();
    held.execute_unprepared("SELECT 1").await.unwrap();

    let out = db("drop", &url);
    assert!(out.status.success(), "{}", text(&out.stderr));
    assert!(!exists(&s.0).await);
    // The connection was ended by the drop.
    assert!(held.execute_unprepared("SELECT 1").await.is_err());
}
