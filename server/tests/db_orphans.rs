//! `lelastslice-server db orphans`: idle `lls_preview_*` and `lls_test_*`
//! databases on the server `DATABASE_URL` names.

#![expect(
    clippy::unwrap_used,
    clippy::expect_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

use std::process::{Command, Output};

use sea_orm::{ConnectionTrait as _, Database};

fn base_url() -> String {
    std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests")
}

fn url_for(name: &str) -> String {
    let base = base_url();
    let (prefix, _) = base.rsplit_once('/').unwrap();
    format!("{prefix}/{name}")
}

fn orphans(url: &str) -> Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(["db", "orphans"])
        .env_clear()
        .env("DATABASE_URL", url)
        .output()
        .unwrap()
}

fn ensure(name: &str) -> Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(["db", "ensure"])
        .env_clear()
        .env("DATABASE_URL", url_for(name))
        .output()
        .unwrap()
}

fn text(b: &[u8]) -> String {
    String::from_utf8_lossy(b).into_owned()
}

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
async fn lists_only_idle_test_databases() {
    let idle = Scratch::new("lls_test_orphan_idle");
    let busy = Scratch::new("lls_test_orphan_busy");
    assert!(ensure(&idle.0).status.success());
    assert!(ensure(&busy.0).status.success());
    let held = Database::connect(&url_for(&busy.0)).await.unwrap();
    held.execute_unprepared("SELECT 1").await.unwrap();

    let admin_url = url_for("lelastslice");
    let out = orphans(&admin_url);
    assert!(out.status.success(), "{}", text(&out.stderr));
    let stdout = text(&out.stdout);
    let lines: Vec<_> = stdout.lines().filter(|l| !l.is_empty()).collect();
    assert!(
        lines.iter().any(|l| l == &idle.0),
        "missing idle: {lines:?}"
    );
    assert!(
        !lines.iter().any(|l| l == &busy.0),
        "busy listed: {lines:?}"
    );
}

#[tokio::test]
async fn underscore_in_the_prefix_is_not_a_wildcard() {
    let lookalike = Scratch::new("llsxpreview");
    let admin = Database::connect(&base_url()).await.unwrap();
    admin
        .execute_unprepared(&format!("CREATE DATABASE \"{}\"", lookalike.0))
        .await
        .unwrap();
    let out = orphans(&url_for("lelastslice"));
    assert!(out.status.success(), "{}", text(&out.stderr));
    let stdout = text(&out.stdout);
    assert!(
        !stdout.lines().any(|l| l == lookalike.0),
        "lookalike listed: {stdout}"
    );
}
