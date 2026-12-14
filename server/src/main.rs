//! The `lelastslice-server` binary: serves the HTTP API, and runs the one
//! off commands `admin create`, `concepts index`, `check` and `reindex`, and
//! `db ensure`, `db drop` and `db orphans`.
//! With no arguments it serves; an unknown command prints the usage text and
//! exits with status 2.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use lelastslice_server::auth::{AdminError, Auth, AuthConfig, create_first_admin, purge_expired};
use lelastslice_server::concepts::bundle::{dangling_links, read_bundle, write_indexes};
use lelastslice_server::concepts::context::context_for;
use lelastslice_server::concepts::embed::{EmbedConfig, Embedder, HttpEmbedder};
use lelastslice_server::concepts::evaluate::{evaluate, read_cases, write_seed_cases_if_missing};
use lelastslice_server::concepts::index::{IndexError, default_rev, drift, index_bundle_with};
use lelastslice_server::concepts::ingest::{append_log, rebuild_candidates, write_inverses};
use lelastslice_server::concepts::lint::lint;
use lelastslice_server::concepts::retrieve::{EmbeddingScorer, NoEmbeddings, VectorScorer};
use lelastslice_server::database::{
    EnsureError, Ensured, drop_preview_database, ensure_database, list_orphan_databases,
};
use lelastslice_server::mail::{Mailer, SmtpConfig, SmtpMailer};
use lelastslice_server::migration::{Migrator, MigratorTrait as _};
use lelastslice_server::payments::Payments;
use lelastslice_server::{app_with_content_and_embeddings, load_courses_and_content};
use sea_orm::{ConnectOptions, Database, DatabaseConnection};

/// The one place this command line tool writes to the terminal. Everything
/// else goes through the `out!` and `err!` macros, so the print lints stay on
/// for the rest of the program.
mod output {
    use std::fmt::Arguments;

    #[expect(
        clippy::print_stdout,
        reason = "this is a command line tool; its results are the output"
    )]
    pub(crate) fn out(args: Arguments<'_>) {
        println!("{args}");
    }

    #[expect(
        clippy::print_stderr,
        reason = "this is a command line tool; refusals and warnings belong on stderr"
    )]
    pub(crate) fn err(args: Arguments<'_>) {
        eprintln!("{args}");
    }
}

macro_rules! out {
    ($($arg:tt)*) => {
        output::out(format_args!($($arg)*))
    };
}

macro_rules! err {
    ($($arg:tt)*) => {
        output::err(format_args!($($arg)*))
    };
}

const USAGE: &str = "usage: lelastslice-server                        serve the API
       lelastslice-server admin create --email ADDR   create the first admin, once
       lelastslice-server concepts index [--dir DIR] [--rev REV]
                                                      rebuild the knowledge graph index, then evaluate
       lelastslice-server concepts check [--dir DIR]  validate the concept bundle only
       lelastslice-server concepts reindex [--dir DIR]
                                                      write every index.md, and evaluate.json if missing
       lelastslice-server concepts lint [--dir DIR]   report the bundle's health findings
       lelastslice-server concepts evaluate [--dir DIR]
                                                      measure retrieval against the cases and canaries
       lelastslice-server concepts query [--budget CHARS] QUESTION...
                                                      print the context block for a question
       lelastslice-server concepts inverses [--dir DIR] [--only ID]...
                                                      write every missing inverse relation
       lelastslice-server concepts ingest --message TEXT [--dir DIR] [--rev REV] [--only ID]...
                                                      inverses, index files, rebuild, evaluate, then log
       lelastslice-server concepts drift [--dir DIR]  compare the index with the bundle files
       lelastslice-server concepts rebuild-candidates [--dir DIR]
                                                      list concepts drawn from references/
       lelastslice-server db ensure                   make the DATABASE_URL database if missing
       lelastslice-server db drop                     remove the DATABASE_URL database, if it is a preview's
       lelastslice-server db orphans                  list idle lls_preview_* and lls_test_* databases";

/// The default context budget of `concepts query`, in characters.
const DEFAULT_BUDGET: usize = 4000;

enum Command {
    Serve,
    CreateAdmin(String),
    /// `concepts ...`: the knowledge graph commands.
    Concepts(ConceptCmd, BundleArgs),
    /// `db ensure`: make the database `DATABASE_URL` names, if it is missing.
    EnsureDb,
    /// `db drop`: remove the preview database `DATABASE_URL` names.
    DropDb,
    /// `db orphans`: list preview and test databases with no other connection.
    OrphanDb,
}

/// A `concepts` subcommand.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum ConceptCmd {
    /// Rebuild the knowledge graph tables from the bundle, then evaluate.
    Index,
    /// Validate the bundle alone, with no database.
    Check,
    /// Write an index.md into every folder, and evaluate.json if missing.
    Reindex,
    /// Report the bundle's health findings.
    Lint,
    /// Measure retrieval against the cases and the canaries.
    Evaluate,
    /// Print the context block for a question.
    Query,
    /// Write every missing inverse relation.
    Inverses,
    /// Inverses, index files, rebuild, evaluate, then a log entry.
    Ingest,
    /// Compare the index with the bundle files.
    Drift,
    /// List the concepts drawn from a mirrored source.
    RebuildCandidates,
}

impl ConceptCmd {
    fn from_name(name: &str) -> Option<Self> {
        Some(match name {
            "index" => Self::Index,
            "check" => Self::Check,
            "reindex" => Self::Reindex,
            "lint" => Self::Lint,
            "evaluate" => Self::Evaluate,
            "query" => Self::Query,
            "inverses" => Self::Inverses,
            "ingest" => Self::Ingest,
            "drift" => Self::Drift,
            "rebuild-candidates" => Self::RebuildCandidates,
            _ => return None,
        })
    }

    /// The flags it takes, each followed by a value.
    fn flags(self) -> &'static [&'static str] {
        match self {
            Self::Index => &["--dir", "--rev"],
            Self::Query => &["--budget"],
            Self::Inverses => &["--dir", "--only"],
            Self::Ingest => &["--dir", "--rev", "--message", "--only"],
            Self::Check
            | Self::Reindex
            | Self::Lint
            | Self::Evaluate
            | Self::Drift
            | Self::RebuildCandidates => &["--dir"],
        }
    }
}

#[derive(Debug, Default, PartialEq, Eq)]
struct BundleArgs {
    dir: Option<String>,
    rev: Option<String>,
    budget: Option<usize>,
    message: Option<String>,
    only: Vec<String>,
    /// The question of `concepts query`, word by word.
    words: Vec<String>,
    /// `concepts evaluate --details`: one line per case.
    details: bool,
}

fn parse(args: &[String]) -> Option<Command> {
    match args {
        [] => Some(Command::Serve),
        [a, c] if a == "db" && c == "ensure" => Some(Command::EnsureDb),
        [a, c] if a == "db" && c == "drop" => Some(Command::DropDb),
        [a, c] if a == "db" && c == "orphans" => Some(Command::OrphanDb),
        [a, c, flag, email] if a == "admin" && c == "create" && flag == "--email" => {
            Some(Command::CreateAdmin(email.clone()))
        }
        [a, c, rest @ ..] if a == "concepts" => {
            let cmd = ConceptCmd::from_name(c)?;
            Some(Command::Concepts(cmd, parse_bundle_args(cmd, rest)?))
        }
        _ => None,
    }
}

/// The flags `cmd` takes, each once except `--only`, in any order; for
/// `query`, the words of the question. A missing value, an unknown flag, a
/// repeated one, a budget that is not a positive number, `query` with no
/// question or `ingest` with no message is a usage error.
fn parse_bundle_args(cmd: ConceptCmd, args: &[String]) -> Option<BundleArgs> {
    let mut out = BundleArgs::default();
    let mut rest = args.iter();
    while let Some(arg) = rest.next() {
        if arg == "--details" && cmd == ConceptCmd::Evaluate && !out.details {
            out.details = true;
            continue;
        }
        if !arg.starts_with("--") {
            if cmd != ConceptCmd::Query {
                return None;
            }
            out.words.push(arg.clone());
            continue;
        }
        if !cmd.flags().contains(&arg.as_str()) {
            return None;
        }
        let value = rest.next()?.clone();
        let once = |slot: &mut Option<String>| slot.replace(value.clone()).is_none();
        let fresh = match arg.as_str() {
            "--dir" => once(&mut out.dir),
            "--rev" => once(&mut out.rev),
            "--message" => once(&mut out.message),
            "--only" => {
                out.only.push(value);
                true
            }
            _ => {
                let n: usize = value.parse().ok().filter(|n| *n > 0)?;
                out.budget.replace(n).is_none()
            }
        };
        if !fresh {
            return None;
        }
    }
    match cmd {
        ConceptCmd::Query if out.words.is_empty() => None,
        ConceptCmd::Ingest if out.message.as_deref().is_none_or(|m| m.trim().is_empty()) => None,
        _ => Some(out),
    }
}

fn concepts_dir(args: &BundleArgs) -> PathBuf {
    PathBuf::from(
        args.dir
            .clone()
            .or_else(|| std::env::var("CONCEPTS_DIR").ok())
            .unwrap_or_else(|| "concepts".into()),
    )
}

async fn connect() -> Result<DatabaseConnection, Box<dyn std::error::Error + Send + Sync>> {
    let database_url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
    let mut options = ConnectOptions::new(database_url);
    options.sqlx_logging(false);
    let db = Database::connect(options).await?;
    Migrator::up(&db, None).await?;
    Ok(db)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(command) = parse(&args) else {
        err!("{USAGE}");
        std::process::exit(2);
    };
    // The server logs to stdout; a one off command's stdout is its result
    // (a context block, a report), so its logs go to stderr.
    if matches!(command, Command::Serve) {
        tracing_subscriber::fmt()
            .with_writer(std::io::stdout)
            .init();
    } else {
        tracing_subscriber::fmt()
            .with_writer(std::io::stderr)
            .init();
    }
    match command {
        Command::CreateAdmin(email) => {
            let db = connect().await?;
            match create_first_admin(&db, &email).await {
                Ok(id) => {
                    out!("admin created: user {id}");
                    Ok(())
                }
                Err(
                    e @ (AdminError::AdminExists | AdminError::BadEmail(_) | AdminError::Deleted),
                ) => {
                    err!("refused: {e}");
                    std::process::exit(1);
                }
                Err(e) => Err(e.into()),
            }
        }
        Command::Concepts(cmd, args) => concepts(cmd, &args).await,
        Command::EnsureDb | Command::DropDb => {
            let url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
            let done = if matches!(command, Command::EnsureDb) {
                ensure_database(&url).await
            } else {
                drop_preview_database(&url).await
            };
            match done {
                Ok((name, Ensured::Created)) => out!("created database {name}"),
                Ok((name, Ensured::Exists)) => out!("database {name} exists"),
                Ok((name, Ensured::Dropped)) => out!("dropped database {name}"),
                Ok((name, Ensured::Missing)) => out!("database {name} does not exist"),
                Err(
                    e
                    @ (EnsureError::BadUrl | EnsureError::BadName(_) | EnsureError::NotPreview(_)),
                ) => {
                    err!("refused: {e}");
                    std::process::exit(1);
                }
                Err(e) => return Err(e.into()),
            }
            Ok(())
        }
        Command::OrphanDb => {
            let url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
            match list_orphan_databases(&url).await {
                Ok(names) => {
                    for name in names {
                        out!("{name}");
                    }
                    Ok(())
                }
                Err(e @ (EnsureError::BadUrl | EnsureError::BadName(_))) => {
                    err!("refused: {e}");
                    std::process::exit(1);
                }
                Err(EnsureError::Db(e)) => {
                    err!("database error: {e}");
                    std::process::exit(1);
                }
                Err(EnsureError::NotPreview(_)) => unreachable!("orphans does not check the name"),
            }
        }
        Command::Serve => serve().await,
    }
}

/// The embeddings provider the environment configures (`EMBEDDINGS` and
/// friends, docs/specs/knowledge-graph.md); `None` when it is off.
fn embedder_from_env() -> Result<Option<Arc<dyn Embedder>>, Box<dyn std::error::Error + Send + Sync>>
{
    Ok(match EmbedConfig::from_lookup(|k| std::env::var(k).ok())? {
        None => None,
        Some(c) => Some(Arc::new(HttpEmbedder::new(c)?)),
    })
}

/// The scorer for the vector list: the provider's, or none.
fn scorer(embedder: Option<&Arc<dyn Embedder>>) -> Arc<dyn EmbeddingScorer> {
    match embedder {
        Some(e) => Arc::new(VectorScorer::new(e.clone())),
        None => Arc::new(NoEmbeddings),
    }
}

/// Run blocking file work (reading or writing the bundle) on the blocking
/// pool, so it never stalls the async workers (docs/rust-practices.md).
async fn blocking<T: Send + 'static>(
    f: impl FnOnce() -> T + Send + 'static,
) -> Result<T, Box<dyn std::error::Error + Send + Sync>> {
    Ok(tokio::task::spawn_blocking(f).await?)
}

fn today() -> chrono::NaiveDate {
    chrono::Utc::now().date_naive()
}

/// Run the evaluate gate and print its report: each failure, then one
/// summary line. True when every case passed.
async fn evaluate_gate(
    db: &DatabaseConnection,
    dir: &std::path::Path,
    scorer: &dyn EmbeddingScorer,
    details: bool,
    embedder: Option<&Arc<dyn Embedder>>,
) -> Result<bool, Box<dyn std::error::Error + Send + Sync>> {
    let vectors_on = embedder.is_some();
    // Warm a cold model with one call on the index timeout, so the first
    // question is not the one that waits for it to load.
    if let Some(e) = embedder {
        let warm = ["warm up".to_owned()];
        if let Err(why) = e
            .embed(&warm, lelastslice_server::concepts::embed::Task::Document)
            .await
        {
            err!("warning: warming the embeddings model failed: {why}");
        }
    }
    let owned = dir.to_path_buf();
    let cases = match blocking(move || read_cases(&owned)).await? {
        Ok(Some(c)) => c,
        Ok(None) => {
            err!(
                "warning: no evaluate.json in {}; only the canaries run (`concepts reindex` writes one)",
                dir.display()
            );
            Vec::new()
        }
        Err(problems) => {
            for p in problems {
                err!("refused: {p}");
            }
            return Ok(false);
        }
    };
    let r = evaluate(db, &cases, today(), scorer).await?;
    let num = |v: Option<f64>| v.map_or("none".to_owned(), |c| format!("{c:.3}"));
    for x in &r.results {
        let kind = if x.canary { "canary" } else { "case" };
        if details {
            let expect = x
                .expected
                .as_deref()
                .map_or("nomatch".to_owned(), |e| format!("seed {e}"));
            out!(
                "{kind} {} {expect} first {} title {} coverage {} cosine {}: {}",
                if x.passed { "pass" } else { "FAIL" },
                x.got.as_deref().unwrap_or("none"),
                x.confidence.exact_title,
                num(x.confidence.coverage),
                num(x.confidence.cosine),
                x.question
            );
        } else if !x.passed {
            out!("FAIL {kind}: {}: {}", x.question, x.note);
        }
    }
    // With embeddings on, every case must have used the vectors: a run that
    // fell back to text would pass the gate on text alone by accident.
    let total = r.results.len();
    let used = r.results.iter().filter(|x| x.vectors == "used").count();
    let mut other: std::collections::BTreeMap<&str, usize> = std::collections::BTreeMap::new();
    for x in r.results.iter().filter(|x| x.vectors != "used") {
        *other.entry(x.vectors).or_default() += 1;
    }
    let vector_line = if vectors_on {
        let breakdown: Vec<String> = other.iter().map(|(k, n)| format!("{k} {n}")).collect();
        if breakdown.is_empty() {
            format!("vectors used for {used} of {total} cases")
        } else {
            format!(
                "vectors used for {used} of {total} cases ({})",
                breakdown.join(", ")
            )
        }
    } else {
        "vectors off".to_owned()
    };
    let fell_back = vectors_on && used < total;
    out!(
        "evaluate: {}, {} cases; {}/{} seeded first with confidence (mean reciprocal rank {:.3}); \
         {}/{} outside the bundle declined; {vector_line}",
        if r.passed() && !fell_back {
            "passed"
        } else {
            "FAILED"
        },
        r.results.len(),
        r.seed_hits,
        r.seed_cases,
        r.mrr,
        r.no_match_passed,
        r.no_match_cases
    );
    if fell_back {
        err!(
            "refused: embeddings are on but {} of {total} cases fell back to text; the gate does not \
             pass on text alone (check the provider, then `concepts drift`)",
            total - used
        );
    }
    Ok(r.passed() && !fell_back)
}

/// Refuse with the bundle's problems and exit 1.
fn refuse(e: &dyn std::fmt::Display) -> ! {
    err!("refused:\n{e}");
    std::process::exit(1);
}

/// The `concepts` subcommands.
async fn concepts(
    cmd: ConceptCmd,
    args: &BundleArgs,
) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let dir = concepts_dir(args);
    let embedder = match cmd {
        ConceptCmd::Index
        | ConceptCmd::Ingest
        | ConceptCmd::Evaluate
        | ConceptCmd::Query
        | ConceptCmd::Drift => embedder_from_env()?,
        _ => None,
    };
    let vectors = scorer(embedder.as_ref());
    let only: std::collections::BTreeSet<String> = args.only.iter().cloned().collect();
    let only_set = (!only.is_empty()).then(|| only.clone());
    let d = dir.clone();
    match cmd {
        ConceptCmd::Check => match blocking(move || read_bundle(&d)).await? {
            Ok(concepts) => {
                for w in dangling_links(&concepts) {
                    err!("warning: {w}");
                }
                out!("ok: {} concepts in {}", concepts.len(), dir.display());
            }
            Err(e) => refuse(&e),
        },
        ConceptCmd::Reindex => match blocking(move || write_indexes(&d)).await? {
            Ok(n) => {
                out!("wrote {n} index.md files in {}", dir.display());
                let d = dir.clone();
                if let Some(k) = blocking(move || write_seed_cases_if_missing(&d)).await?? {
                    out!(
                        "wrote {k} evaluation cases to {}",
                        dir.join("evaluate.json").display()
                    );
                }
            }
            Err(e) => refuse(&e),
        },
        ConceptCmd::Index | ConceptCmd::Ingest => {
            if cmd == ConceptCmd::Ingest {
                let (d, o) = (dir.clone(), only_set.clone());
                let written = blocking(move || write_inverses(&d, o.as_ref()))
                    .await?
                    .unwrap_or_else(|e| refuse(&e));
                for w in &written {
                    out!("wrote {}: {} {}", w.file, w.predicate, w.object);
                }
                let d = dir.clone();
                blocking(move || write_indexes(&d))
                    .await?
                    .unwrap_or_else(|e| refuse(&e));
                let d = dir.clone();
                if let Some(k) = blocking(move || write_seed_cases_if_missing(&d)).await?? {
                    out!(
                        "wrote {k} evaluation cases to {}",
                        dir.join("evaluate.json").display()
                    );
                }
            }
            let rev = match args.rev.clone() {
                Some(r) => r,
                None => {
                    let d = dir.clone();
                    blocking(move || default_rev(&d)).await?
                }
            };
            let db = connect().await?;
            match index_bundle_with(&db, &dir, &rev, embedder.as_deref()).await {
                Ok(r) => {
                    out!(
                        "indexed {} concepts, {} links ({} unresolved), {} episodes, {} citations; \
                         revision {rev}",
                        r.concepts,
                        r.links,
                        r.unresolved_links,
                        r.episodes,
                        r.citations
                    );
                    match (&embedder, &r.embedding_error) {
                        (Some(e), None) => {
                            let s = e.space();
                            out!(
                                "embedded {} concepts with {} {}",
                                r.embedded,
                                s.provider,
                                s.model
                            );
                        }
                        (Some(_), Some(why)) => {
                            // Embeddings are on and nothing was stored: a
                            // deploy would run on text alone, so refuse.
                            err!(
                                "refused: embeddings are on but no vectors were stored ({why}); the text index \
                                 is rebuilt, search runs on text alone until `concepts index` succeeds{}",
                                if cmd == ConceptCmd::Ingest {
                                    ", and nothing is logged"
                                } else {
                                    ""
                                }
                            );
                            std::process::exit(1);
                        }
                        (None, _) => out!("embeddings are off (EMBEDDINGS=off); no vectors"),
                    }
                }
                Err(e @ IndexError::Bundle(_)) => {
                    err!("refused, the index is unchanged:\n{e}");
                    std::process::exit(1);
                }
                Err(e) => return Err(e.into()),
            }
            if !evaluate_gate(&db, &dir, vectors.as_ref(), args.details, embedder.as_ref()).await? {
                err!(
                    "refused: evaluate failed; the index is rebuilt, but the change is not done \
                     until it passes{}",
                    if cmd == ConceptCmd::Ingest {
                        ", and nothing is logged"
                    } else {
                        ""
                    }
                );
                std::process::exit(1);
            }
            if let Some(message) = args
                .message
                .as_deref()
                .filter(|_| cmd == ConceptCmd::Ingest)
            {
                let entry = if only.is_empty() {
                    message.to_owned()
                } else {
                    let ids: Vec<&str> = only.iter().map(String::as_str).collect();
                    format!("{message} (concepts: {})", ids.join(", "))
                };
                let (d, e) = (dir.clone(), entry.clone());
                blocking(move || append_log(&d, &today().to_string(), &e)).await??;
                out!("logged in {}: {entry}", dir.join("log.md").display());
            }
        }
        ConceptCmd::Lint => {
            let findings = blocking(move || lint(&d, today()))
                .await?
                .unwrap_or_else(|e| refuse(&e));
            for f in &findings {
                out!("{}: {}: {}", f.check, f.file, f.message);
            }
            out!("findings: {}", findings.len());
        }
        ConceptCmd::Evaluate => {
            let db = connect().await?;
            if !evaluate_gate(&db, &dir, vectors.as_ref(), args.details, embedder.as_ref()).await? {
                std::process::exit(1);
            }
        }
        ConceptCmd::Query => {
            let db = connect().await?;
            let question = args.words.join(" ");
            let budget = args.budget.unwrap_or(DEFAULT_BUDGET);
            let c = context_for(&db, &question, budget, today(), vectors.as_ref()).await?;
            err!("vectors: {}", c.vectors.name());
            out!("{}", c.text.trim_end());
        }
        ConceptCmd::Inverses => {
            let written = blocking(move || write_inverses(&d, only_set.as_ref()))
                .await?
                .unwrap_or_else(|e| refuse(&e));
            for w in &written {
                out!("wrote {}: {} {}", w.file, w.predicate, w.object);
            }
            out!("wrote {} inverse relations", written.len());
        }
        ConceptCmd::Drift => {
            let db = connect().await?;
            let configured = embedder.as_ref().map(|e| e.space());
            let d = match drift(&db, &dir, configured.as_ref()).await {
                Ok(d) => d,
                Err(e @ IndexError::Bundle(_)) => refuse(&e),
                Err(e) => return Err(e.into()),
            };
            for (what, ids) in [
                ("added", &d.added),
                ("removed", &d.removed),
                ("changed", &d.changed),
            ] {
                for id in ids {
                    out!("{what}: {id}");
                }
            }
            if d.vocabulary_changed {
                out!("changed: vocabulary.yaml");
            }
            if let Some(why) = &d.vectors {
                out!("vectors: {why}");
            }
            let rev = d.indexed_rev.as_deref().unwrap_or("nothing indexed");
            if d.is_clean() {
                out!("drift: none; the index matches the files (revision {rev})");
            } else {
                out!("drift: the index (revision {rev}) is behind the files; run `concepts index`");
                std::process::exit(1);
            }
        }
        ConceptCmd::RebuildCandidates => {
            let concepts = blocking(move || read_bundle(&d))
                .await?
                .unwrap_or_else(|e| refuse(&e));
            let found = rebuild_candidates(&concepts);
            for (id, refs) in &found {
                out!("{id}.md: {}", refs.join(", "));
            }
            out!("candidates: {}", found.len());
        }
    }
    Ok(())
}

async fn serve() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let courses_dir =
        PathBuf::from(std::env::var("COURSES_DIR").unwrap_or_else(|_| "courses".into()));
    let media_dir = PathBuf::from(std::env::var("MEDIA_DIR").unwrap_or_else(|_| "media".into()));
    let bind_addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".into());
    let config = AuthConfig::from_env()?;
    match config.invite_count() {
        Some(entries) => tracing::info!(
            entries,
            "pilot invite list is on: only invited emails may sign in"
        ),
        None => tracing::info!("pilot invite list is off: anyone may sign in"),
    }
    let mailer: Option<Arc<dyn Mailer>> = match SmtpConfig::from_lookup(|k| std::env::var(k).ok())?
    {
        Some(c) => Some(Arc::new(SmtpMailer::new(c)?)),
        None => {
            tracing::warn!("SMTP_HOST is not set: sign in by email is off");
            None
        }
    };
    let auth = Auth::new(config, mailer)?;
    let payments = Payments::from_lookup(|k| std::env::var(k).ok())?;

    let embedder = embedder_from_env()?;
    match &embedder {
        Some(e) => {
            let s = e.space();
            tracing::info!(provider = %s.provider, model = %s.model, "concept search embeds questions");
        }
        None => tracing::warn!("EMBEDDINGS=off: concept search runs on text alone"),
    }
    let vectors = scorer(embedder.as_ref());
    let db = connect().await?;
    // One read of the courses; every file is checked before the database is written.
    let (n, content) = load_courses_and_content(&db, &courses_dir).await?;
    let content = content.with_media_dir(media_dir);
    tracing::info!(
        courses = n,
        episodes = content.episode_count(),
        dir = %courses_dir.display(),
        "catalogue and episode content loaded"
    );

    // Every ten minutes: forget recovered rate limit keys and delete expired
    // sessions, links and challenges.
    let (hk_auth, hk_db) = (auth.clone(), db.clone());
    tokio::spawn(async move {
        let mut tick = tokio::time::interval(Duration::from_secs(600));
        loop {
            tick.tick().await;
            hk_auth.housekeeping();
            if let Err(e) = purge_expired(&hk_db).await {
                tracing::error!(error = %e, "purging expired sign in rows failed");
            }
        }
    });

    let listener = tokio::net::TcpListener::bind(&bind_addr).await?;
    tracing::info!(addr = %bind_addr, "listening");
    axum::serve(
        listener,
        app_with_content_and_embeddings(db, auth, payments, content, vectors)
            .into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(a: &[&str]) -> Vec<String> {
        a.iter().map(ToString::to_string).collect()
    }

    #[test]
    fn no_arguments_serves() {
        assert!(matches!(parse(&args(&[])), Some(Command::Serve)));
    }

    #[test]
    fn admin_create_takes_an_email() {
        let Some(Command::CreateAdmin(e)) = parse(&args(&["admin", "create", "--email", "a@b.co"]))
        else {
            panic!("not parsed");
        };
        assert_eq!(e, "a@b.co");
    }

    fn concepts(a: &[&str]) -> Option<(ConceptCmd, BundleArgs)> {
        match parse(&args(a))? {
            Command::Concepts(c, b) => Some((c, b)),
            _ => None,
        }
    }

    #[test]
    fn concepts_index_takes_optional_dir_and_rev() {
        let (c, a) = concepts(&["concepts", "index"]).unwrap();
        assert_eq!((c, a), (ConceptCmd::Index, BundleArgs::default()));
        let (_, a) = concepts(&["concepts", "index", "--rev", "abc", "--dir", "bundle"]).unwrap();
        assert_eq!(a.dir.as_deref(), Some("bundle"));
        assert_eq!(a.rev.as_deref(), Some("abc"));
    }

    #[test]
    fn the_bundle_commands_take_only_a_dir() {
        for name in [
            "check",
            "reindex",
            "lint",
            "evaluate",
            "drift",
            "rebuild-candidates",
        ] {
            let (_, a) = concepts(&["concepts", name, "--dir", "b"]).unwrap();
            assert_eq!(a.dir.as_deref(), Some("b"), "{name}");
            assert!(
                concepts(&["concepts", name, "--rev", "x"]).is_none(),
                "{name}"
            );
            assert!(concepts(&["concepts", name, "stray"]).is_none(), "{name}");
        }
    }

    #[test]
    fn evaluate_takes_a_details_switch() {
        let (_, a) = concepts(&["concepts", "evaluate", "--details", "--dir", "b"]).unwrap();
        assert!(a.details);
        assert_eq!(a.dir.as_deref(), Some("b"));
        let (_, a) = concepts(&["concepts", "evaluate"]).unwrap();
        assert!(!a.details);
        assert!(concepts(&["concepts", "index", "--details"]).is_none());
    }

    #[test]
    fn query_takes_a_budget_and_the_question_words() {
        let (c, a) = concepts(&[
            "concepts", "query", "--budget", "800", "what", "is", "a", "log",
        ])
        .unwrap();
        assert_eq!(c, ConceptCmd::Query);
        assert_eq!(a.budget, Some(800));
        assert_eq!(a.words, ["what", "is", "a", "log"]);
        for bad in [
            &["concepts", "query"][..],
            &["concepts", "query", "--budget", "0", "q"],
            &["concepts", "query", "--budget", "many", "q"],
            &["concepts", "query", "--dir", "d", "q"],
        ] {
            assert!(concepts(bad).is_none(), "{bad:?}");
        }
    }

    #[test]
    fn ingest_needs_a_message_and_takes_repeated_only() {
        let (c, a) = concepts(&[
            "concepts",
            "ingest",
            "--message",
            "m",
            "--only",
            "a",
            "--only",
            "b",
        ])
        .unwrap();
        assert_eq!(c, ConceptCmd::Ingest);
        assert_eq!(a.only, ["a", "b"]);
        assert!(concepts(&["concepts", "ingest", "--only", "a"]).is_none());
        assert!(concepts(&["concepts", "ingest", "--message", " "]).is_none());
        let (_, a) = concepts(&["concepts", "inverses", "--only", "a"]).unwrap();
        assert_eq!(a.only, ["a"]);
    }

    #[test]
    fn concepts_with_bad_arguments_is_a_usage_error() {
        for a in [
            &["concepts"][..],
            &["concepts", "delete"],
            &["concepts", "index", "--dir"],
            &["concepts", "index", "--dir", "a", "--dir", "b"],
            &["concepts", "index", "--other", "x"],
            &["concepts", "index", "stray"],
        ] {
            assert!(parse(&args(a)).is_none(), "{a:?}");
        }
    }

    #[test]
    fn db_ensure_takes_no_arguments() {
        assert!(matches!(
            parse(&args(&["db", "ensure"])),
            Some(Command::EnsureDb)
        ));
        assert!(matches!(
            parse(&args(&["db", "drop"])),
            Some(Command::DropDb)
        ));
        assert!(matches!(
            parse(&args(&["db", "orphans"])),
            Some(Command::OrphanDb)
        ));
        for a in [
            &["db"][..],
            &["db", "ensure", "x"],
            &["db", "drop", "x"],
            &["db", "orphans", "x"],
            &["db", "create"],
        ] {
            assert!(parse(&args(a)).is_none(), "{a:?}");
        }
    }

    #[test]
    fn anything_else_is_a_usage_error() {
        for a in [
            &["admin"][..],
            &["admin", "create"],
            &["admin", "create", "a@b.co"],
            &["admin", "create", "--email"],
            &["admin", "delete", "--email", "a@b.co"],
            &["serve", "now"],
        ] {
            assert!(parse(&args(a)).is_none(), "{a:?}");
        }
    }
}
