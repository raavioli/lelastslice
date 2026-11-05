//! The `lelastslice-server` binary: serves the HTTP API, and runs the one
//! off commands `admin create`, `concepts index`, `check` and `reindex`, and
//! `db ensure` and `db drop`.
//! With no arguments it serves; an unknown command prints the usage text and
//! exits with status 2.

use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use lelastslice_server::auth::{AdminError, Auth, AuthConfig, create_first_admin, purge_expired};
use lelastslice_server::concepts::bundle::{dangling_links, read_bundle, write_indexes};
use lelastslice_server::concepts::index::{IndexError, default_rev, index_bundle};
use lelastslice_server::database::{EnsureError, Ensured, drop_preview_database, ensure_database};
use lelastslice_server::mail::{Mailer, SmtpConfig, SmtpMailer};
use lelastslice_server::migration::{Migrator, MigratorTrait as _};
use lelastslice_server::payments::Payments;
use lelastslice_server::{app_with_content, load_courses_and_content};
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
                                                      rebuild the knowledge graph index
       lelastslice-server concepts check [--dir DIR]  validate the concept bundle only
       lelastslice-server concepts reindex [--dir DIR]
                                                      write an index.md into every folder
       lelastslice-server db ensure                   make the DATABASE_URL database if missing
       lelastslice-server db drop                     remove the DATABASE_URL database, if it is a preview's";

enum Command {
    Serve,
    CreateAdmin(String),
    /// `concepts index`: rebuild the knowledge graph tables from the bundle.
    IndexConcepts(BundleArgs),
    /// `concepts check`: validate the bundle alone, with no database.
    CheckConcepts(BundleArgs),
    /// `concepts reindex`: write an index.md into every bundle folder.
    ReindexConcepts(BundleArgs),
    /// `db ensure`: make the database `DATABASE_URL` names, if it is missing.
    EnsureDb,
    /// `db drop`: remove the preview database `DATABASE_URL` names.
    DropDb,
}

#[derive(Debug, Default, PartialEq, Eq)]
struct BundleArgs {
    dir: Option<String>,
    rev: Option<String>,
}

fn parse(args: &[String]) -> Option<Command> {
    match args {
        [] => Some(Command::Serve),
        [a, c] if a == "db" && c == "ensure" => Some(Command::EnsureDb),
        [a, c] if a == "db" && c == "drop" => Some(Command::DropDb),
        [a, c, flag, email] if a == "admin" && c == "create" && flag == "--email" => {
            Some(Command::CreateAdmin(email.clone()))
        }
        [a, c, rest @ ..]
            if a == "concepts" && (c == "index" || c == "check" || c == "reindex") =>
        {
            let bundle = parse_bundle_args(rest)?;
            match c.as_str() {
                "index" => Some(Command::IndexConcepts(bundle)),
                // Only the index run records a revision.
                _ if bundle.rev.is_some() => None,
                "check" => Some(Command::CheckConcepts(bundle)),
                _ => Some(Command::ReindexConcepts(bundle)),
            }
        }
        _ => None,
    }
}

/// `[--dir DIR] [--rev REV]`, each at most once, in either order.
fn parse_bundle_args(args: &[String]) -> Option<BundleArgs> {
    let mut out = BundleArgs::default();
    let mut rest = args.iter();
    while let Some(flag) = rest.next() {
        let value = rest.next()?.clone();
        let slot = match flag.as_str() {
            "--dir" => &mut out.dir,
            "--rev" => &mut out.rev,
            _ => return None,
        };
        if slot.replace(value).is_some() {
            return None;
        }
    }
    Some(out)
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
    tracing_subscriber::fmt()
        .with_writer(std::io::stdout)
        .init();

    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(command) = parse(&args) else {
        err!("{USAGE}");
        std::process::exit(2);
    };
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
        Command::CheckConcepts(args) => {
            let dir = concepts_dir(&args);
            match read_bundle(&dir) {
                Ok(concepts) => {
                    for w in dangling_links(&concepts) {
                        err!("warning: {w}");
                    }
                    out!("ok: {} concepts in {}", concepts.len(), dir.display());
                    Ok(())
                }
                Err(e) => {
                    err!("refused:\n{e}");
                    std::process::exit(1);
                }
            }
        }
        Command::IndexConcepts(args) => {
            let dir = concepts_dir(&args);
            let rev = args.rev.clone().unwrap_or_else(|| default_rev(&dir));
            let db = connect().await?;
            match index_bundle(&db, &dir, &rev).await {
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
                    Ok(())
                }
                Err(e @ IndexError::Bundle(_)) => {
                    err!("refused, the index is unchanged:\n{e}");
                    std::process::exit(1);
                }
                Err(e) => Err(e.into()),
            }
        }
        Command::ReindexConcepts(args) => {
            let dir = concepts_dir(&args);
            match write_indexes(&dir) {
                Ok(n) => {
                    out!("wrote {n} index.md files in {}", dir.display());
                    Ok(())
                }
                Err(e) => {
                    err!("refused:\n{e}");
                    std::process::exit(1);
                }
            }
        }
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
        Command::Serve => serve().await,
    }
}

async fn serve() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let courses_dir =
        PathBuf::from(std::env::var("COURSES_DIR").unwrap_or_else(|_| "courses".into()));
    let bind_addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".into());
    let config = AuthConfig::from_env()?;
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

    let db = connect().await?;
    // One read of the courses; every file is checked before the database is written.
    let (n, content) = load_courses_and_content(&db, &courses_dir).await?;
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
        app_with_content(db, auth, payments, content)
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

    #[test]
    fn concepts_index_takes_optional_dir_and_rev() {
        let Some(Command::IndexConcepts(a)) = parse(&args(&["concepts", "index"])) else {
            panic!("not parsed");
        };
        assert_eq!(a, BundleArgs::default());
        let Some(Command::IndexConcepts(a)) = parse(&args(&[
            "concepts", "index", "--rev", "abc", "--dir", "bundle",
        ])) else {
            panic!("not parsed");
        };
        assert_eq!(a.dir.as_deref(), Some("bundle"));
        assert_eq!(a.rev.as_deref(), Some("abc"));
    }

    #[test]
    fn concepts_check_takes_only_a_dir() {
        let Some(Command::CheckConcepts(a)) = parse(&args(&["concepts", "check", "--dir", "b"]))
        else {
            panic!("not parsed");
        };
        assert_eq!(a.dir.as_deref(), Some("b"));
        assert!(parse(&args(&["concepts", "check", "--rev", "x"])).is_none());
    }

    #[test]
    fn concepts_reindex_takes_only_a_dir() {
        let Some(Command::ReindexConcepts(a)) =
            parse(&args(&["concepts", "reindex", "--dir", "b"]))
        else {
            panic!("not parsed");
        };
        assert_eq!(a.dir.as_deref(), Some("b"));
        assert!(parse(&args(&["concepts", "reindex", "--rev", "x"])).is_none());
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
        for a in [
            &["db"][..],
            &["db", "ensure", "x"],
            &["db", "drop", "x"],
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
