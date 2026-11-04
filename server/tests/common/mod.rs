//! Test setup shared by the integration tests: one throwaway database per
//! test, created and migrated through SeaORM, dropped when the test ends.

#![allow(dead_code)]

use std::sync::atomic::{AtomicUsize, Ordering};

use lelastslice_server::migration::{Migrator, MigratorTrait};
use sea_orm::{ConnectionTrait, Database, DatabaseConnection};

static NEXT: AtomicUsize = AtomicUsize::new(0);

/// Split `DATABASE_URL` into the part before the database name and the
/// query string (if any), so a sibling database can be addressed.
fn split_url(url: &str) -> (String, String) {
    let (base, query) = match url.split_once('?') {
        Some((b, q)) => (b, format!("?{q}")),
        None => (url, String::new()),
    };
    let (prefix, _db) = base.rsplit_once('/').expect("DATABASE_URL has no database");
    (format!("{prefix}/"), query)
}

pub struct TestDb {
    pub conn: DatabaseConnection,
    name: String,
    admin_url: String,
}

impl TestDb {
    /// A fresh database with no tables.
    pub async fn empty() -> Self {
        let url = std::env::var("DATABASE_URL").expect("DATABASE_URL must be set to run tests");
        let (prefix, query) = split_url(&url);
        let name = format!(
            "lls_test_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        );
        let admin_url = url.clone();
        let admin = Database::connect(&admin_url).await.unwrap();
        admin
            .execute_unprepared(&format!("CREATE DATABASE {name}"))
            .await
            .unwrap();
        admin.close().await.unwrap();
        let conn = Database::connect(format!("{prefix}{name}{query}"))
            .await
            .unwrap();
        TestDb {
            conn,
            name,
            admin_url,
        }
    }

    /// A fresh database with every migration applied.
    pub async fn migrated() -> Self {
        let db = Self::empty().await;
        Migrator::up(&db.conn, None).await.unwrap();
        db
    }
}

impl Drop for TestDb {
    fn drop(&mut self) {
        let name = self.name.clone();
        let admin_url = self.admin_url.clone();
        // Drop needs its own runtime: the test's runtime is busy unwinding.
        let _ = std::thread::spawn(move || {
            tokio::runtime::Builder::new_current_thread()
                .enable_all()
                .build()
                .unwrap()
                .block_on(async {
                    if let Ok(admin) = Database::connect(&admin_url).await {
                        let _ = admin
                            .execute_unprepared(&format!("DROP DATABASE {name} WITH (FORCE)"))
                            .await;
                    }
                });
        })
        .join();
    }
}
