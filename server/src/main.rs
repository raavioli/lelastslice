use std::path::PathBuf;

use lelastslice_server::{MIGRATOR, app, load_courses};
use sqlx::postgres::PgPoolOptions;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    tracing_subscriber::fmt()
        .with_writer(std::io::stdout)
        .init();

    let database_url = std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL is required")?;
    let courses_dir =
        PathBuf::from(std::env::var("COURSES_DIR").unwrap_or_else(|_| "courses".into()));
    let bind_addr = std::env::var("BIND_ADDR").unwrap_or_else(|_| "0.0.0.0:8080".into());

    let pool = PgPoolOptions::new().connect(&database_url).await?;
    MIGRATOR.run(&pool).await?;
    let n = load_courses(&pool, &courses_dir).await?;
    tracing::info!(courses = n, dir = %courses_dir.display(), "catalogue loaded");

    let listener = tokio::net::TcpListener::bind(&bind_addr).await?;
    tracing::info!(addr = %bind_addr, "listening");
    axum::serve(listener, app(pool)).await?;
    Ok(())
}
