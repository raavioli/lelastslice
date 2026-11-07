//! `lelastslice-server concepts index` and `concepts check`, run as the
//! binary: exit codes, messages, and the database left as it should be.

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "helper functions in this test file (the fake providers too): a failed unwrap or index is the test failing"
)]

mod common;

use std::path::Path;
use std::process::Command;
use std::sync::Arc;

use common::TestDb;
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::entities::concept;
use sea_orm::{EntityTrait as _, PaginatorTrait as _};

fn run_cli(db: &TestDb, args: &[&str]) -> std::process::Output {
    run_cli_with(db, args, &[("EMBEDDINGS", "off")])
}

/// `run_cli` with these environment variables, and no others but the database.
fn run_cli_with(db: &TestDb, args: &[&str], env: &[(&str, &str)]) -> std::process::Output {
    Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(args)
        .env_clear()
        .env("DATABASE_URL", db.url())
        .envs(env.iter().copied())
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
    let dir = common::bundle_dir();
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
    let dir = common::bundle_dir();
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
    let dir = common::bundle_dir();
    write(dir.path(), "a.md", GOOD);
    let out = Command::new(env!("CARGO_BIN_EXE_lelastslice-server"))
        .args(["concepts", "index", "--rev", "r"])
        .env_clear()
        .env("DATABASE_URL", db.url())
        .env("CONCEPTS_DIR", dir.path())
        .env("EMBEDDINGS", "off")
        .output()
        .unwrap();
    assert!(out.status.success(), "{}", text(&out.stderr));
    assert_eq!(concept::Entity::find().count(&db.conn).await.unwrap(), 1);
}

#[tokio::test]
async fn reindex_writes_the_index_files_that_check_demands() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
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
    let dir = common::bundle_dir();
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

const SOFTMAX: &str = "---\ntype: Concept\ntitle: Softmax\nrelations:\n  - { predicate: needs, object: /exponential.md }\n---\n\nTurns scores into probabilities.\n";
const EXPONENTIAL: &str =
    "---\ntype: Concept\ntitle: Exponential function\n---\n\nThe function e to the x.\n";

fn two(dir: &Path) {
    write(dir, "softmax.md", SOFTMAX);
    write(dir, "exponential.md", EXPONENTIAL);
}

#[tokio::test]
async fn reindex_seeds_the_eval_cases_once_and_index_runs_them_as_a_gate() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let re = run_cli(&db, &["concepts", "reindex", "--dir", d]);
    assert!(re.status.success(), "{}", text(&re.stderr));
    assert!(
        text(&re.stdout).contains("wrote 2 evaluation cases"),
        "{}",
        text(&re.stdout)
    );
    let cases = std::fs::read_to_string(dir.path().join("evaluate.json")).unwrap();
    assert!(cases.contains(r#""expectSeed": "softmax""#), "{cases}");
    // A second reindex leaves curated cases alone.
    std::fs::write(
        dir.path().join("evaluate.json"),
        r#"[{"question": "What is softmax?", "expectSeed": "softmax"}]"#,
    )
    .unwrap();
    let re = run_cli(&db, &["concepts", "reindex", "--dir", d]);
    assert!(
        !text(&re.stdout).contains("evaluation cases"),
        "{}",
        text(&re.stdout)
    );

    let ok = run_cli(&db, &["concepts", "index", "--dir", d, "--rev", "r1"]);
    assert!(
        ok.status.success(),
        "{}{}",
        text(&ok.stdout),
        text(&ok.stderr)
    );
    assert!(
        text(&ok.stdout).contains("evaluate: passed"),
        "{}",
        text(&ok.stdout)
    );

    // A case that fails the gate: the index is rebuilt, the run exits 1.
    std::fs::write(
        dir.path().join("evaluate.json"),
        r#"[{"question": "What is softmax?", "expectSeed": "exponential"}]"#,
    )
    .unwrap();
    let bad = run_cli(&db, &["concepts", "index", "--dir", d, "--rev", "r2"]);
    assert_eq!(bad.status.code(), Some(1), "{}", text(&bad.stdout));
    assert!(
        text(&bad.stderr).contains("evaluate failed"),
        "{}",
        text(&bad.stderr)
    );
    assert!(text(&bad.stdout).contains("FAIL"), "{}", text(&bad.stdout));
    let rev: Vec<String> = concept::Entity::find()
        .all(&db.conn)
        .await
        .unwrap()
        .into_iter()
        .map(|c| c.bundle_rev)
        .collect();
    assert!(rev.iter().all(|r| r == "r2"), "rebuilt anyway: {rev:?}");

    let ev = run_cli(&db, &["concepts", "evaluate", "--dir", d]);
    assert_eq!(ev.status.code(), Some(1));
}

#[tokio::test]
async fn query_prints_a_context_block_inside_the_budget() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    assert!(
        run_cli(&db, &["concepts", "index", "--dir", d])
            .status
            .success()
    );
    let out = run_cli(
        &db,
        &[
            "concepts", "query", "--budget", "400", "What", "is", "softmax?",
        ],
    );
    assert!(out.status.success(), "{}", text(&out.stderr));
    let block = text(&out.stdout);
    assert!(
        block.contains("- Softmax needs Exponential function"),
        "{block}"
    );
    assert!(block.trim_end().chars().count() <= 400, "{block}");
    let none = run_cli(&db, &["concepts", "query", "sourdough", "bread", "recipe"]);
    assert!(
        text(&none.stdout).starts_with("No confident match"),
        "{}",
        text(&none.stdout)
    );
}

#[tokio::test]
async fn lint_reports_findings_by_check_and_passes() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let out = run_cli(&db, &["concepts", "lint", "--dir", d]);
    assert!(out.status.success(), "{}", text(&out.stderr));
    let t = text(&out.stdout);
    assert!(t.contains("asymmetric-relation: softmax.md:"), "{t}");
    assert!(t.contains("orphan: softmax.md:"), "{t}");
    assert!(t.contains("findings: 2"), "{t}");
}

#[tokio::test]
async fn ingest_writes_inverses_rebuilds_evaluates_and_only_then_logs() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let out = run_cli(
        &db,
        &[
            "concepts",
            "ingest",
            "--dir",
            d,
            "--rev",
            "r1",
            "--only",
            "softmax",
            "--message",
            "softmax from source X",
        ],
    );
    assert!(
        out.status.success(),
        "{}{}",
        text(&out.stdout),
        text(&out.stderr)
    );
    let exp = std::fs::read_to_string(dir.path().join("exponential.md")).unwrap();
    assert!(
        exp.contains("{ predicate: needed_by, object: /softmax.md }"),
        "{exp}"
    );
    let log = std::fs::read_to_string(dir.path().join("log.md")).unwrap();
    assert!(log.contains("- softmax from source X"), "{log}");
    assert!(dir.path().join("evaluate.json").is_file());
    assert_eq!(concept::Entity::find().count(&db.conn).await.unwrap(), 2);
    let lint = run_cli(&db, &["concepts", "lint", "--dir", d]);
    assert!(
        !text(&lint.stdout).contains("asymmetric-relation"),
        "{}",
        text(&lint.stdout)
    );

    // A failing gate: rebuilt, but not logged.
    std::fs::write(
        dir.path().join("evaluate.json"),
        r#"[{"question": "What is softmax?", "expectSeed": "exponential"}]"#,
    )
    .unwrap();
    let out = run_cli(
        &db,
        &["concepts", "ingest", "--dir", d, "--message", "second"],
    );
    assert_eq!(out.status.code(), Some(1));
    assert!(
        !std::fs::read_to_string(dir.path().join("log.md"))
            .unwrap()
            .contains("second")
    );
}

#[tokio::test]
async fn drift_and_rebuild_candidates_report_and_exit_by_result() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    assert!(
        run_cli(&db, &["concepts", "index", "--dir", d])
            .status
            .success()
    );
    let clean = run_cli(&db, &["concepts", "drift", "--dir", d]);
    assert!(clean.status.success(), "{}", text(&clean.stdout));
    write(
        dir.path(),
        "exponential.md",
        &EXPONENTIAL.replace("e to the x", "exp"),
    );
    let dirty = run_cli(&db, &["concepts", "drift", "--dir", d]);
    assert_eq!(dirty.status.code(), Some(1));
    assert!(
        text(&dirty.stdout).contains("changed: exponential"),
        "{}",
        text(&dirty.stdout)
    );

    write(
        dir.path(),
        "m.md",
        "---\ntype: Concept\ntitle: M\n---\n\nM.\n\n# Citations\n\n[1] [Mirror](/references/p.pdf)\n",
    );
    let c = run_cli(&db, &["concepts", "rebuild-candidates", "--dir", d]);
    assert!(c.status.success(), "{}", text(&c.stderr));
    assert!(
        text(&c.stdout).contains("m.md: references/p.pdf"),
        "{}",
        text(&c.stdout)
    );
}

#[tokio::test]
async fn superseding_a_concept_is_caught_by_check_and_drift_until_reindex_and_index() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    assert!(
        run_cli(&db, &["concepts", "index", "--dir", d])
            .status
            .success()
    );
    // Exponential function is replaced by Softmax, by hand, with no reindex.
    std::fs::write(
        dir.path().join("exponential.md"),
        EXPONENTIAL.replace(
            "title: Exponential function\n",
            "title: Exponential function\nstatus: superseded\nsuperseded_by: softmax\n",
        ),
    )
    .unwrap();
    std::fs::write(
        dir.path().join("softmax.md"),
        SOFTMAX.replace(
            "title: Softmax\n",
            "title: Softmax\nsupersedes: [exponential]\n",
        ),
    )
    .unwrap();
    let check = run_cli(&db, &["concepts", "check", "--dir", d]);
    assert_eq!(check.status.code(), Some(1));
    assert!(
        text(&check.stderr).contains("superseded by"),
        "{}",
        text(&check.stderr)
    );
    let drift = run_cli(&db, &["concepts", "drift", "--dir", d]);
    assert_eq!(drift.status.code(), Some(1), "{}", text(&drift.stdout));

    assert!(
        run_cli(&db, &["concepts", "reindex", "--dir", d])
            .status
            .success()
    );
    let index = std::fs::read_to_string(dir.path().join("index.md")).unwrap();
    assert!(
        index.contains("(superseded by [Softmax](/softmax.md))"),
        "{index}"
    );
    assert!(
        run_cli(&db, &["concepts", "check", "--dir", d])
            .status
            .success()
    );
    assert!(
        run_cli(&db, &["concepts", "index", "--dir", d])
            .status
            .success()
    );
    let clean = run_cli(&db, &["concepts", "drift", "--dir", d]);
    assert!(clean.status.success(), "{}", text(&clean.stdout));
}

/// A fake Ollama: a text's vector counts "softmax" and "exponential" in
/// it, plus a small constant, so unrelated questions are far from both.
async fn fake_ollama() -> String {
    let app = axum::Router::new().route(
        "/api/embed",
        axum::routing::post(|body: axum::body::Bytes| async move {
            let req: serde_json::Value = serde_json::from_slice(&body).unwrap();
            let embeddings: Vec<Vec<f32>> = req["input"]
                .as_array()
                .unwrap()
                .iter()
                .map(|t| {
                    let t = t.as_str().unwrap().to_lowercase();
                    vec![
                        t.matches("softmax").count() as f32,
                        t.matches("exponential").count() as f32,
                        0.01,
                    ]
                })
                .collect();
            axum::Json(serde_json::json!({ "embeddings": embeddings }))
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    format!("http://{addr}")
}

// Multi thread: the child process is awaited synchronously, and the fake
// provider must keep answering on another worker meanwhile.
#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn index_embeds_with_the_configured_provider_and_drift_catches_a_model_change() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let url = fake_ollama().await;
    let env = [("EMBEDDINGS_URL", url.as_str())];
    let ix = run_cli_with(&db, &["concepts", "index", "--dir", d], &env);
    assert!(
        ix.status.success(),
        "{}{}",
        text(&ix.stdout),
        text(&ix.stderr)
    );
    assert!(
        text(&ix.stdout).contains("embedded 2 concepts with ollama nomic-embed-text:v1.5"),
        "{}",
        text(&ix.stdout)
    );
    let q = run_cli_with(&db, &["concepts", "query", "softmax"], &env);
    assert!(q.status.success(), "{}", text(&q.stderr));
    assert!(
        text(&q.stderr).contains("vectors: used"),
        "{}",
        text(&q.stderr)
    );
    assert!(
        run_cli_with(&db, &["concepts", "drift", "--dir", d], &env)
            .status
            .success()
    );

    let other = [
        ("EMBEDDINGS_URL", url.as_str()),
        ("EMBEDDINGS_MODEL", "other-model"),
    ];
    let drift = run_cli_with(&db, &["concepts", "drift", "--dir", d], &other);
    assert_eq!(drift.status.code(), Some(1));
    assert!(
        text(&drift.stdout)
            .contains("vectors: the index holds vectors of ollama nomic-embed-text:v1.5"),
        "{}",
        text(&drift.stdout)
    );
    let q = run_cli_with(&db, &["concepts", "query", "softmax"], &other);
    assert!(q.status.success(), "{}", text(&q.stderr));
    assert!(
        text(&q.stderr).contains("vectors: mismatch"),
        "{}",
        text(&q.stderr)
    );
    assert!(
        text(&q.stdout).contains("Softmax"),
        "text search still answers: {}",
        text(&q.stdout)
    );

    // The provider down at index time: the index is rebuilt on text alone,
    // and the run fails loudly, since embeddings are on and no vector was
    // stored; drift says so too.
    let down = [
        ("EMBEDDINGS_URL", "http://127.0.0.1:9"),
        ("EMBEDDINGS_TIMEOUT_MS", "300"),
    ];
    let ix = run_cli_with(&db, &["concepts", "index", "--dir", d], &down);
    assert_eq!(ix.status.code(), Some(1), "{}", text(&ix.stdout));
    assert!(
        text(&ix.stderr).contains("no vectors were stored"),
        "{}",
        text(&ix.stderr)
    );
    assert!(
        text(&ix.stdout).contains("indexed 2 concepts"),
        "the text index is still rebuilt"
    );
    let drift = run_cli_with(&db, &["concepts", "drift", "--dir", d], &env);
    assert_eq!(drift.status.code(), Some(1));
}

#[tokio::test]
async fn evaluate_details_prints_every_case_with_its_signals() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    std::fs::write(
        dir.path().join("evaluate.json"),
        r#"[{"question": "What is softmax?", "expectSeed": "softmax"}, {"question": "Sourdough?", "expectNoMatch": true}]"#,
    )
    .unwrap();
    let d = dir.path().to_str().unwrap();
    assert!(
        run_cli(&db, &["concepts", "index", "--dir", d])
            .status
            .success()
    );
    let out = run_cli(&db, &["concepts", "evaluate", "--details", "--dir", d]);
    assert!(out.status.success(), "{}", text(&out.stderr));
    let t = text(&out.stdout);
    assert!(t.contains("case pass seed softmax first softmax title true coverage 1.000 cosine none: What is softmax?"), "{t}");
    assert!(
        t.contains(
            "case pass nomatch first none title false coverage none cosine none: Sourdough?"
        ),
        "{t}"
    );
    assert_eq!(
        t.lines().filter(|l| l.starts_with("canary ")).count(),
        6,
        "{t}"
    );
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_gate_names_the_vector_status_and_fails_when_embeddings_fell_back_to_text() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let url = fake_ollama().await;
    let up = [("EMBEDDINGS_URL", url.as_str())];
    let ix = run_cli_with(&db, &["concepts", "index", "--dir", d], &up);
    assert!(ix.status.success(), "{}", text(&ix.stderr));
    assert!(
        text(&ix.stdout).contains("vectors used for 6 of 6 cases"),
        "{}",
        text(&ix.stdout)
    );

    // Embeddings on, but the provider is gone: the cases ran on text alone.
    let down = [
        ("EMBEDDINGS_URL", "http://127.0.0.1:9"),
        ("EMBEDDINGS_TIMEOUT_MS", "300"),
    ];
    let ev = run_cli_with(&db, &["concepts", "evaluate", "--dir", d], &down);
    assert_eq!(ev.status.code(), Some(1), "{}", text(&ev.stdout));
    assert!(
        text(&ev.stdout).contains("vectors used for 0 of 6 cases (unavailable 6)"),
        "{}",
        text(&ev.stdout)
    );
    assert!(
        text(&ev.stderr).contains("fell back to text"),
        "{}",
        text(&ev.stderr)
    );

    // Embeddings off: text alone is what was asked for, so the gate passes.
    let off = run_cli(&db, &["concepts", "evaluate", "--dir", d]);
    assert!(off.status.success(), "{}", text(&off.stderr));
    assert!(
        text(&off.stdout).contains("vectors off"),
        "{}",
        text(&off.stdout)
    );
}

/// The word based fake, its first `slow` requests taking a second each.
async fn fake_ollama_slow_start(slow: usize) -> String {
    let served = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let app = axum::Router::new().route(
        "/api/embed",
        axum::routing::post(move |body: axum::body::Bytes| {
            let served = served.clone();
            async move {
                if served.fetch_add(1, std::sync::atomic::Ordering::SeqCst) < slow {
                    tokio::time::sleep(std::time::Duration::from_secs(1)).await;
                }
                let req: serde_json::Value = serde_json::from_slice(&body).unwrap();
                let embeddings: Vec<Vec<f32>> = req["input"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|t| {
                        let t = t.as_str().unwrap().to_lowercase();
                        vec![
                            t.matches("softmax").count() as f32,
                            t.matches("exponential").count() as f32,
                            0.01,
                        ]
                    })
                    .collect();
                axum::Json(serde_json::json!({ "embeddings": embeddings }))
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    format!("http://{addr}")
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn the_gate_warms_a_cold_model_before_its_questions() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    two(dir.path());
    let d = dir.path().to_str().unwrap();
    let fast = fake_ollama().await;
    assert!(
        run_cli_with(
            &db,
            &["concepts", "index", "--dir", d],
            &[("EMBEDDINGS_URL", fast.as_str())]
        )
        .status
        .success()
    );
    // A cold provider: its first two answers take a second, past the
    // learner timeout of 300 ms, so a retry alone cannot save the first
    // question; the warm up, on the index timeout, takes the first one.
    let cold = fake_ollama_slow_start(2).await;
    let env = [
        ("EMBEDDINGS_URL", cold.as_str()),
        ("EMBEDDINGS_TIMEOUT_MS", "300"),
    ];
    let ev = run_cli_with(&db, &["concepts", "evaluate", "--dir", d], &env);
    assert!(
        ev.status.success(),
        "{}{}",
        text(&ev.stdout),
        text(&ev.stderr)
    );
    assert!(
        text(&ev.stdout).contains("vectors used for 6 of 6 cases"),
        "{}",
        text(&ev.stdout)
    );
}
