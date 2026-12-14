//! Making and removing the database a connection URL names, for a local
//! preview that needs a database of its own (docs/specs/episode-pages.md,
//! "Previewing a draft"). Production databases are made by their host, not
//! by this. No error here holds the URL, which can carry a password.

use sea_orm::{ConnectOptions, ConnectionTrait as _, Database, DatabaseConnection};
use sea_orm::{DbBackend, DbErr, Statement};
use url::Url;

/// The query parameters a URL here may carry.
const QUERY_KEYS: [&str; 2] = ["sslmode", "application_name"];

/// The only databases `db drop` removes: those a preview made.
pub const PREVIEW_PREFIX: &str = "lls_preview_";

/// Why `db ensure` or `db drop` did nothing.
#[derive(Debug, thiserror::Error)]
pub enum EnsureError {
    /// `DATABASE_URL` is not a URL with a database path, or carries a query
    /// parameter other than `sslmode` and `application_name`.
    #[error(
        "DATABASE_URL is not a postgres URL naming a database, with no query but sslmode and application_name"
    )]
    BadUrl,
    /// The name is not lower case letters, digits and underscores starting
    /// with a letter or underscore, at most 63 bytes, which is all a preview
    /// needs and keeps the name safe to put in SQL.
    #[error("the database name {0:?} is not lower case letters, digits and underscores")]
    BadName(String),
    /// `db drop` was asked to remove a database a preview did not make.
    #[error("only a database named {PREVIEW_PREFIX}... is dropped, not {0:?}")]
    NotPreview(String),
    /// The database server refused.
    #[error("database error: {0}")]
    Db(#[from] DbErr),
}

/// What `db ensure` or `db drop` did.
#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub enum Ensured {
    /// It was missing and is now made.
    Created,
    /// It was there already; nothing changed.
    Exists,
    /// It was there and is now gone.
    Dropped,
    /// It was not there; nothing changed.
    Missing,
}

fn plain(name: &str) -> bool {
    let mut chars = name.chars();
    let first_ok = chars
        .next()
        .is_some_and(|c| c.is_ascii_lowercase() || c == '_');
    first_ok
        && name.len() <= 63
        && chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
}

/// The database name `url` names, checked plain, and the URL of the same
/// server's `postgres` database.
fn split(url: &str) -> Result<(String, Url), EnsureError> {
    let parsed = Url::parse(url).map_err(|_| EnsureError::BadUrl)?;
    // libpq style parameters such as host, dbname or user override the URL,
    // so only these two, which cannot change where it connects, are taken.
    if parsed
        .query_pairs()
        .any(|(k, _)| !QUERY_KEYS.contains(&k.as_ref()))
    {
        return Err(EnsureError::BadUrl);
    }
    let name = parsed.path().trim_start_matches('/');
    if name.is_empty() || name.contains('/') {
        return Err(EnsureError::BadUrl);
    }
    if !plain(name) {
        return Err(EnsureError::BadName(name.to_owned()));
    }
    let name = name.to_owned();
    let mut admin = parsed;
    admin.set_path("/postgres");
    Ok((name, admin))
}

async fn connect(admin: &Url) -> Result<DatabaseConnection, DbErr> {
    let mut options = ConnectOptions::new(admin.as_str());
    options.sqlx_logging(false);
    Database::connect(options).await
}

async fn exists(admin: &DatabaseConnection, name: &str) -> Result<bool, DbErr> {
    let found = admin
        .query_one_raw(Statement::from_sql_and_values(
            DbBackend::Postgres,
            "SELECT 1 FROM pg_database WHERE datname = $1",
            [name.into()],
        ))
        .await?;
    Ok(found.is_some())
}

/// Make the database that `url` names unless it exists, connecting to the
/// server's `postgres` database to do it.
///
/// # Errors
///
/// Returns [`EnsureError::BadUrl`] or [`EnsureError::BadName`] before
/// connecting; or the database error.
pub async fn ensure_database(url: &str) -> Result<(String, Ensured), EnsureError> {
    let (name, admin_url) = split(url)?;
    let admin = connect(&admin_url).await?;
    let made = if exists(&admin, &name).await? {
        Ensured::Exists
    } else {
        // The name is checked plain, so it is safe to quote here.
        admin
            .execute_unprepared(&format!("CREATE DATABASE \"{name}\""))
            .await?;
        Ensured::Created
    };
    admin.close().await?;
    Ok((name, made))
}

/// Remove the preview database that `url` names, if it is there; any other
/// database is refused.
///
/// # Errors
///
/// Returns [`EnsureError::BadUrl`], [`EnsureError::BadName`] or
/// [`EnsureError::NotPreview`] before connecting; or the database error.
pub async fn drop_preview_database(url: &str) -> Result<(String, Ensured), EnsureError> {
    let (name, admin_url) = split(url)?;
    if !name.starts_with(PREVIEW_PREFIX) {
        return Err(EnsureError::NotPreview(name));
    }
    let admin = connect(&admin_url).await?;
    let done = if exists(&admin, &name).await? {
        admin
            .execute_unprepared(&format!("DROP DATABASE \"{name}\" WITH (FORCE)"))
            .await?;
        Ensured::Dropped
    } else {
        Ensured::Missing
    };
    admin.close().await?;
    Ok((name, done))
}

/// Names of `lls_preview_*` and `lls_test_*` databases on the server `url`
/// names that have no connection in `pg_stat_activity` other than this one.
///
/// # Errors
///
/// Returns [`EnsureError::BadUrl`] or [`EnsureError::BadName`] before
/// connecting; or the database error.
pub async fn list_orphan_databases(url: &str) -> Result<Vec<String>, EnsureError> {
    let (_, admin_url) = split(url)?;
    let admin = connect(&admin_url).await?;
    let rows = admin
        .query_all_raw(Statement::from_sql_and_values(
            DbBackend::Postgres,
            "SELECT d.datname FROM pg_database d \
             WHERE (d.datname LIKE 'lls\\_preview\\_%' ESCAPE '\\' \
                OR d.datname LIKE 'lls\\_test\\_%' ESCAPE '\\') \
             AND NOT EXISTS ( \
               SELECT 1 FROM pg_stat_activity a \
               WHERE a.datname = d.datname AND a.pid <> pg_backend_pid() \
             ) \
             ORDER BY 1",
            [],
        ))
        .await?;
    let names = rows
        .into_iter()
        .map(|row| row.try_get::<String>("", "datname"))
        .collect::<Result<Vec<_>, _>>()?;
    admin.close().await?;
    Ok(names)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn splits_the_name_from_the_url_and_keeps_the_query() {
        let (name, admin) = split("postgres://u:p@h:5432/lls?sslmode=disable").unwrap();
        assert_eq!(name, "lls");
        assert_eq!(
            admin.as_str(),
            "postgres://u:p@h:5432/postgres?sslmode=disable"
        );
        for bad in [
            "postgres://h:5432",
            "postgres://h/",
            "postgres://h/a/b",
            "nope",
        ] {
            assert!(matches!(split(bad), Err(EnsureError::BadUrl)), "{bad}");
        }
    }

    #[test]
    fn refuses_a_query_that_could_send_the_connection_elsewhere() {
        // libpq style parameters override the URL's host, database and user.
        for key in [
            "host", "hostaddr", "port", "dbname", "user", "password", "options",
        ] {
            let url = format!("postgres://u:p@localhost:5432/lls?{key}=prod");
            assert!(matches!(split(&url), Err(EnsureError::BadUrl)), "{key}");
            let mixed = format!("postgres://u:p@localhost:5432/lls?sslmode=disable&{key}=prod");
            assert!(matches!(split(&mixed), Err(EnsureError::BadUrl)), "{key}");
        }
        let ok = split("postgres://u:p@localhost:5432/lls?sslmode=require&application_name=lls");
        assert!(ok.is_ok());
    }

    #[test]
    fn only_plain_lower_case_names_pass() {
        for ok in ["lls", "lls_preview_0a1b", "_x"] {
            assert!(plain(ok), "{ok}");
        }
        for bad in ["", "Lls", "a-b", "1a", "a\"b", "a;b", &"a".repeat(64)] {
            assert!(!plain(bad), "{bad}");
        }
    }
}
