//! The indexer: parse the bundle, then rebuild the four index tables from it
//! in one transaction. The bundle is the source of truth; nothing here is
//! ever edited in the database.

use std::collections::HashSet;
use std::path::Path;

use sea_orm::{
    ConnectionTrait as _, DatabaseConnection, EntityTrait as _, Set, TransactionTrait as _,
};

use super::bundle::{BundleError, read_bundle};
use crate::entities::{concept, concept_citation, concept_episode, concept_link};

/// What one indexing run stored.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct IndexReport {
    /// Concept rows written.
    pub concepts: usize,
    /// Link rows written, resolved or not.
    pub links: usize,
    /// Links whose target is not in the bundle (stored, never followed).
    pub unresolved_links: usize,
    /// Episode rows written.
    pub episodes: usize,
    /// Citation rows written.
    pub citations: usize,
}

/// Why indexing failed; nothing is written when it does, because the rebuild is one transaction.
#[derive(Debug, thiserror::Error)]
pub enum IndexError {
    /// The bundle on disk broke a rule; carries every problem found.
    #[error("{0}")]
    Bundle(#[from] BundleError),
    /// Wraps the [`sea_orm::DbErr`] from the failed query or transaction.
    #[error("database error: {0}")]
    Db(#[from] sea_orm::DbErr),
    /// The blocking task that read the bundle did not finish.
    #[error("the bundle reading task failed: {0}")]
    Task(String),
}

/// The revision to record: `git rev-parse HEAD` run in `dir`, else `unknown`.
pub fn default_rev(dir: &Path) -> String {
    std::process::Command::new("git")
        .arg("-C")
        .arg(dir)
        .args(["rev-parse", "HEAD"])
        .output()
        .ok()
        .filter(|o| o.status.success())
        .and_then(|o| String::from_utf8(o.stdout).ok())
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| "unknown".to_owned())
}

/// Rows per INSERT, to stay far below Postgres's bind parameter limit.
const CHUNK: usize = 1000;

/// The advisory lock key every index run takes (the bytes of "`lls_kg`").
const INDEX_LOCK: i64 = 0x6c6c_735f_6b67;

/// Replace the whole index with the bundle under `dir`, stamped with `rev`.
/// The bundle is read and checked first; any problem refuses the run before
/// the database is touched. The delete and the inserts are one transaction.
///
/// # Errors
///
/// Returns [`IndexError`] when the bundle is unreadable or invalid, the
/// reading task fails, or the database refuses a statement.
pub async fn index_bundle(
    db: &DatabaseConnection,
    dir: &Path,
    rev: &str,
) -> Result<IndexReport, IndexError> {
    // `read_bundle` uses blocking `std::fs` calls: run it on the blocking
    // pool so it never stalls the async worker threads.
    let owned = dir.to_path_buf();
    let concepts = tokio::task::spawn_blocking(move || read_bundle(&owned))
        .await
        .map_err(|e| IndexError::Task(e.to_string()))??;
    let ids: HashSet<&str> = concepts.iter().map(|c| c.id.as_str()).collect();

    let mut report = IndexReport {
        concepts: concepts.len(),
        ..IndexReport::default()
    };
    let mut concept_rows = Vec::new();
    let mut link_rows = Vec::new();
    let mut episode_rows = Vec::new();
    let mut citation_rows = Vec::new();
    for c in &concepts {
        concept_rows.push(concept::ActiveModel {
            id: Set(c.id.clone()),
            kind: Set(c.kind.clone()),
            title: Set(c.title.clone()),
            body: Set(c.body.clone()),
            trust_tier: Set(c.trust_tier.clone()),
            status: Set(c.status.clone()),
            superseded_by: Set(c.superseded_by.clone()),
            stale_reason: Set(c.stale_reason.clone()),
            bundle_rev: Set(rev.to_owned()),
            content_hash: Set(c.content_hash.clone()),
        });
        for r in &c.relations {
            let resolved = ids.contains(r.to_id.as_str());
            report.links += 1;
            if !resolved {
                report.unresolved_links += 1;
            }
            link_rows.push(concept_link::ActiveModel {
                from_id: Set(c.id.clone()),
                predicate: Set(r.predicate.clone()),
                to_id: Set(r.to_id.clone()),
                resolved: Set(resolved),
            });
        }
        for e in &c.episodes {
            episode_rows.push(concept_episode::ActiveModel {
                concept_id: Set(c.id.clone()),
                course_slug: Set(e.course.clone()),
                episode_slug: Set(e.episode.clone()),
                relation: Set(e.relation.clone()),
            });
        }
        for n in &c.citations {
            citation_rows.push(concept_citation::ActiveModel {
                concept_id: Set(c.id.clone()),
                n: Set(n.n),
                title: Set(n.title.clone()),
                url: Set(n.url.clone()),
                course_slug: Set(None),
                episode_slug: Set(None),
                fact_id: Set(None),
                source_id: Set(None),
            });
        }
    }
    report.episodes = episode_rows.len();
    report.citations = citation_rows.len();

    let tx = db.begin().await?;
    // One index run at a time: a second run waits here until the first
    // commits, then replaces its result, instead of failing on duplicate keys.
    tx.execute_unprepared(&format!("SELECT pg_advisory_xact_lock({INDEX_LOCK})"))
        .await?;
    concept_citation::Entity::delete_many().exec(&tx).await?;
    concept_episode::Entity::delete_many().exec(&tx).await?;
    concept_link::Entity::delete_many().exec(&tx).await?;
    concept::Entity::delete_many().exec(&tx).await?;
    // Concepts before their children, so every foreign key is satisfied; the
    // superseded_by key is checked at commit.
    for chunk in concept_rows.chunks(CHUNK) {
        concept::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in link_rows.chunks(CHUNK) {
        concept_link::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in episode_rows.chunks(CHUNK) {
        concept_episode::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    for chunk in citation_rows.chunks(CHUNK) {
        concept_citation::Entity::insert_many(chunk.to_vec())
            .exec(&tx)
            .await?;
    }
    tx.commit().await?;
    Ok(report)
}
