use std::path::PathBuf;
use std::sync::Arc;
use std::time::Duration;

use lelastslice_server::auth::{AdminError, Auth, AuthConfig, create_first_admin, purge_expired};
use lelastslice_server::mail::{Mailer, SmtpConfig, SmtpMailer};
use lelastslice_server::migration::{Migrator, MigratorTrait};
use lelastslice_server::payments::Payments;
use lelastslice_server::{app_with_payments, load_courses};
use sea_orm::{ConnectOptions, Database, DatabaseConnection};

const USAGE: &str = "usage: lelastslice-server                        serve the API
       lelastslice-server admin create --email ADDR   create the first admin, once";

enum Command {
    Serve,
    CreateAdmin(String),
}

fn parse(args: &[String]) -> Option<Command> {
    match args {
        [] => Some(Command::Serve),
        [a, c, flag, email] if a == "admin" && c == "create" && flag == "--email" => {
            Some(Command::CreateAdmin(email.clone()))
        }
        _ => None,
    }
}

async fn connect() -> Result<DatabaseConnection, Box<dyn std::error::Error>> {
    let database_url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
    let mut options = ConnectOptions::new(database_url);
    options.sqlx_logging(false);
    let db = Database::connect(options).await?;
    Migrator::up(&db, None).await?;
    Ok(db)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stdout)
        .init();

    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(command) = parse(&args) else {
        eprintln!("{USAGE}");
        std::process::exit(2);
    };
    match command {
        Command::CreateAdmin(email) => {
            let db = connect().await?;
            match create_first_admin(&db, &email).await {
                Ok(id) => {
                    println!("admin created: user {id}");
                    Ok(())
                }
                Err(
                    e @ (AdminError::AdminExists | AdminError::BadEmail(_) | AdminError::Deleted),
                ) => {
                    eprintln!("refused: {e}");
                    std::process::exit(1);
                }
                Err(e) => Err(e.into()),
            }
        }
        Command::Serve => serve().await,
    }
}

async fn serve() -> Result<(), Box<dyn std::error::Error>> {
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
    let n = load_courses(&db, &courses_dir).await?;
    tracing::info!(courses = n, dir = %courses_dir.display(), "catalogue loaded");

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
        app_with_payments(db, auth, payments)
            .into_make_service_with_connect_info::<std::net::SocketAddr>(),
    )
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn args(a: &[&str]) -> Vec<String> {
        a.iter().map(|s| s.to_string()).collect()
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
