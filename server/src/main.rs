use std::path::PathBuf;

use lelastslice_server::migration::{Migrator, MigratorTrait};
use lelastslice_server::{app, load_courses};
use sea_orm::{ConnectOptions, Database};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stdout)
        .init();

    let database_url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
    let courses_dir =
        PathBuf::from(std::env::var("COURSES_DIR").unwrap_or_else(|_| "courses".into()));
    let bind_addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".into());

    let mut options = ConnectOptions::new(database_url);
    options.sqlx_logging(false);
    let db = Database::connect(options).await?;
    Migrator::up(&db, None).await?;
    let n = load_courses(&db, &courses_dir).await?;
    tracing::info!(courses = n, dir = %courses_dir.display(), "catalogue loaded");

    let listener = tokio::net::TcpListener::bind(&bind_addr).await?;
    tracing::info!(addr = %bind_addr, "listening");
    axum::serve(listener, app(db)).await?;
    Ok(())
}
