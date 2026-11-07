//! The indexer: parse the bundle, then rebuild the four index tables from it
//! in one transaction. The bundle is the source of truth; nothing here is
//! ever edited in the database.

use std::collections::HashSet;
use std::path::Path;

use sea_orm::{
    ConnectionTrait as _, DatabaseConnection, EntityTrait as _, Set, TransactionTrait as _,
};

use super::bundle::{BundleError, load_bundle};
use crate::entities::{
    concept, concept_citation, concept_episode, concept_link, concept_predicate,
};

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
    /// Concepts given a vector.
    pub embedded: usize,
    /// Why no vectors were written, when an embedder was given and failed.
    pub embedding_error: Option<String>,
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

/// A checked ISO date (`YYYY-MM-DD`) as a date; the bundle check has already
/// refused any other shape.
fn day(s: &str) -> Option<chrono::NaiveDate> {
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").ok()
}

/// Texts per embeddings request.
const EMBED_BATCH: usize = 16;

/// One vector per concept, in order: its title, description and body,
/// embedded as documents. Every vector must have the same, nonzero length.
async fn embed_all(
    e: &dyn super::embed::Embedder,
    concepts: &[super::bundle::Concept],
) -> Result<Vec<Vec<f32>>, String> {
    let texts: Vec<String> = concepts
        .iter()
        .map(|c| {
            format!(
                "{}\n\n{}\n\n{}",
                c.title,
                c.description.as_deref().unwrap_or_default(),
                c.body
            )
        })
        .collect();
    let mut out = Vec::with_capacity(texts.len());
    for batch in texts.chunks(EMBED_BATCH) {
        // One retry: the first request may wait for a cold model to load.
        let vectors = match e.embed(batch, super::embed::Task::Document).await {
            Ok(v) => v,
            Err(first) => {
                tracing::warn!("embedding a batch failed ({first}); retrying once");
                e.embed(batch, super::embed::Task::Document)
                    .await
                    .map_err(|err| err.to_string())?
            }
        };
        out.extend(vectors);
    }
    let dims = out.first().map_or(0, Vec::len);
    if dims == 0 || out.iter().any(|v| v.len() != dims) {
        return Err(format!(
            "the provider returned vectors of mixed or zero length (first {dims})"
        ));
    }
    if let Some(want) = e.space().dimensions.filter(|d| *d != dims) {
        return Err(format!(
            "{dims} dimensions came back, {want} were configured"
        ));
    }
    Ok(out)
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
    index_bundle_with(db, dir, rev, None).await
}

/// [`index_bundle`], also embedding every concept with `embedder` when one
/// is given. A provider failure still rebuilds the index, with no vectors,
/// and says why in the report: search then runs on text alone.
///
/// # Errors
///
/// As [`index_bundle`].
pub async fn index_bundle_with(
    db: &DatabaseConnection,
    dir: &Path,
    rev: &str,
    embedder: Option<&dyn super::embed::Embedder>,
) -> Result<IndexReport, IndexError> {
    // `read_bundle` uses blocking `std::fs` calls: run it on the blocking
    // pool so it never stalls the async worker threads.
    let owned = dir.to_path_buf();
    let bundle = tokio::task::spawn_blocking(move || load_bundle(&owned))
        .await
        .map_err(|e| IndexError::Task(e.to_string()))??;
    let concepts = bundle.concepts;
    // Embeddings first, outside the transaction: a slow provider must not
    // hold the index lock. All or nothing: a failure leaves no vectors.
    let (vectors, embedding_error) = match embedder {
        None => (None, None),
        Some(e) => match embed_all(e, &concepts).await {
            Ok(v) => (Some(v), None),
            Err(why) => (None, Some(why)),
        },
    };
    let ids: HashSet<&str> = concepts.iter().map(|c| c.id.as_str()).collect();

    let mut report = IndexReport {
        concepts: concepts.len(),
        embedded: vectors.as_ref().map_or(0, Vec::len),
        embedding_error,
        ..IndexReport::default()
    };
    let mut vector_of = vectors.clone().map(Vec::into_iter);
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
            description: Set(c.description.clone()),
            tags: Set(c.tags.clone()),
            stale_after: Set(c.stale_after.as_deref().and_then(day)),
            superseded_at: Set(c.superseded_at.as_deref().and_then(day)),
            embedding: Set(vector_of.as_mut().and_then(Iterator::next)),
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
                date: Set(r.date.as_deref().and_then(day)),
                source: Set(r.source),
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
    let predicate_rows: Vec<concept_predicate::ActiveModel> = bundle
        .vocabulary
        .predicates
        .iter()
        .map(|(name, p)| concept_predicate::ActiveModel {
            predicate: Set(name.clone()),
            meaning: Set(p.meaning.clone()),
            inverse: Set(p.inverse.clone()),
            single: Set(p.single),
            weights: Set(serde_json::Value::Object(
                p.weights
                    .iter()
                    .map(|(i, w)| (i.name().to_owned(), serde_json::Value::from(*w)))
                    .collect(),
            )),
        })
        .collect();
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
    concept_predicate::Entity::delete_many().exec(&tx).await?;
    tx.execute_unprepared("DELETE FROM concept_vector_space")
        .await?;
    if !predicate_rows.is_empty() {
        concept_predicate::Entity::insert_many(predicate_rows)
            .exec(&tx)
            .await?;
    }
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
    if let (Some(e), Some(dims)) = (
        embedder,
        vectors.as_ref().and_then(|v| v.first()).map(Vec::len),
    ) {
        let space = e.space();
        tx.execute_raw(sea_orm::Statement::from_sql_and_values(
            sea_orm::DbBackend::Postgres,
            "INSERT INTO concept_vector_space (provider, model, document_prefix, query_prefix, dimensions, embedded) \
             VALUES ($1, $2, $3, $4, $5, $6)",
            [
                space.provider.into(),
                space.model.into(),
                space.document_prefix.into(),
                space.query_prefix.into(),
                i32::try_from(dims).unwrap_or(i32::MAX).into(),
                i32::try_from(report.embedded).unwrap_or(i32::MAX).into(),
            ],
        ))
        .await?;
    }
    tx.commit().await?;
    Ok(report)
}

/// How the index differs from the bundle on disk (gist 9.3): the index is a
/// cache of the files, and this says when the cache has gone stale.
#[derive(Debug, Default, PartialEq, Eq)]
pub struct Drift {
    /// Concepts on disk that the index lacks.
    pub added: Vec<String>,
    /// Concepts in the index that are no longer on disk.
    pub removed: Vec<String>,
    /// Concepts whose file no longer matches the indexed `content_hash`.
    pub changed: Vec<String>,
    /// Whether the predicate vocabulary differs from the indexed one.
    pub vocabulary_changed: bool,
    /// The revision the index was built from, if anything is indexed.
    pub indexed_rev: Option<String>,
    /// Why the vectors need a reindex, when they do.
    pub vectors: Option<String>,
}

impl Drift {
    /// True when the index matches the files exactly.
    pub fn is_clean(&self) -> bool {
        self.added.is_empty()
            && self.removed.is_empty()
            && self.changed.is_empty()
            && !self.vocabulary_changed
            && self.vectors.is_none()
    }
}

/// Compare the index with the bundle under `dir`, file by file.
///
/// # Errors
///
/// Returns [`IndexError`] when the bundle is invalid or a query fails.
pub async fn drift(
    db: &DatabaseConnection,
    dir: &Path,
    configured: Option<&super::embed::Space>,
) -> Result<Drift, IndexError> {
    use std::collections::BTreeMap;

    use sea_orm::QuerySelect as _;

    let owned = dir.to_path_buf();
    let bundle = tokio::task::spawn_blocking(move || load_bundle(&owned))
        .await
        .map_err(|e| IndexError::Task(e.to_string()))??;
    let on_disk: BTreeMap<&str, &str> = bundle
        .concepts
        .iter()
        .map(|c| (c.id.as_str(), c.content_hash.as_str()))
        .collect();
    let indexed: Vec<(String, String, String)> = concept::Entity::find()
        .select_only()
        .column(concept::Column::Id)
        .column(concept::Column::ContentHash)
        .column(concept::Column::BundleRev)
        .into_tuple()
        .all(db)
        .await?;
    let in_db: BTreeMap<&str, &str> = indexed
        .iter()
        .map(|(i, h, _)| (i.as_str(), h.as_str()))
        .collect();
    let mut d = Drift {
        indexed_rev: indexed.first().map(|(_, _, r)| r.clone()),
        ..Drift::default()
    };
    for (id, hash) in &on_disk {
        match in_db.get(id) {
            None => d.added.push((*id).to_owned()),
            Some(h) if h != hash => d.changed.push((*id).to_owned()),
            Some(_) => {}
        }
    }
    d.removed = in_db
        .keys()
        .filter(|id| !on_disk.contains_key(*id))
        .map(|id| (*id).to_owned())
        .collect();
    let stored = super::retrieve::load_vocabulary(db).await?;
    d.vocabulary_changed = stored.predicates != bundle.vocabulary.predicates;
    let indexed = super::retrieve::indexed_space(db).await?;
    d.vectors = match (configured, indexed) {
        (None, None) => None,
        (Some(c), None) => Some(format!(
            "{} {} is configured but the index holds no vectors; run `concepts index` with the provider up",
            c.provider, c.model
        )),
        (None, Some(i)) => Some(format!(
            "embeddings are off but the index holds vectors of {} {}; `concepts index` clears them",
            i.provider, i.model
        )),
        (Some(c), Some(i)) => c.mismatch(&i),
    };
    Ok(d)
}
