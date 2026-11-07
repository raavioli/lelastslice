//! The retrieval core, shared by the search endpoint and `context_for`:
//! seeds from full text, exact title and the embeddings seam fused by
//! reciprocal rank (gist 6.1), a bounded walk over resolved links weighted by
//! predicate and question intent (6.2, 6.3), trust tier, status and
//! `stale_after` factors (6.4), supersession (7.7), and a confidence verdict
//! (10.4, 10.5). Read only. Spec: docs/specs/knowledge-graph.md.

use std::collections::{BTreeMap, HashMap};
use std::future::Future;
use std::pin::Pin;

use chrono::NaiveDate;
use sea_orm::{DatabaseConnection, DbBackend, DbErr, FromQueryResult, Statement, Value};
use serde::Serialize;

use super::intent::Intent;
use super::vocabulary::{Predicate, Vocabulary};

/// The furthest a result may sit from a seed.
pub const MAX_HOPS: u32 = 2;
/// A concept `h` hops from a seed keeps `HOP_DECAY^h` of the seed's score.
pub const HOP_DECAY: f64 = 0.5;
/// The reciprocal rank fusion constant, as in the gist.
pub const RRF_K: f64 = 60.0;
/// A stale concept keeps this share of its score.
pub const STALE_FACTOR: f64 = 0.5;
/// A superseded concept reached by a hop keeps this share (gist 7.7).
pub const SUPERSEDED_FACTOR: f64 = 0.15;
/// A text match is confident only above this share of the question's
/// content words found in the top match (gist 10.4).
pub const COVERAGE_MIN: f64 = 0.5;
/// The longest `superseded_by` chain followed to its end (gist 7.7).
pub const CHAIN_MAX: usize = 5;
/// The longest query accepted, in characters.
pub const MAX_QUERY_CHARS: usize = 500;
/// Seeds taken from each ranked list before fusion.
const CANDIDATES: usize = 50;

/// Whether the vector list took part, and if not, why.
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum VectorStatus {
    /// Embeddings are off: no provider is configured.
    Off,
    /// The index holds no vectors (never embedded, or the provider failed
    /// at index time): run `concepts index` with the provider up.
    NotIndexed,
    /// The configured provider or model is not the one the index was built
    /// with; vectors of two spaces are never compared.
    Mismatch(String),
    /// The provider failed or timed out for this question.
    Unavailable(String),
    /// The question was embedded and compared.
    Used,
}

impl VectorStatus {
    /// The status's name in a response: `off`, `not_indexed`, `mismatch`,
    /// `unavailable` or `used`.
    pub fn name(&self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::NotIndexed => "not_indexed",
            Self::Mismatch(_) => "mismatch",
            Self::Unavailable(_) => "unavailable",
            Self::Used => "used",
        }
    }
}

/// A scorer's answer: `(concept id, cosine)`, best first, and its status.
#[derive(Debug, Clone, PartialEq)]
pub struct Ranked {
    /// Concept ids with their cosine to the question, best first.
    pub hits: Vec<(String, f64)>,
    /// Whether the list is real, and if not, why.
    pub status: VectorStatus,
    /// The cosine from which the best hit alone makes retrieval confident;
    /// `None` when the model has no calibrated bar.
    pub confident_at: Option<f64>,
}

/// What an [`EmbeddingScorer`] returns.
pub type Scored<'a> = Pin<Box<dyn Future<Output = Result<Ranked, DbErr>> + Send + 'a>>;

/// The embeddings seam. An implementation returns concept ids with their
/// cosine similarity to the query, best first. `VectorScorer` is the real
/// one, over the provider the operator configures (nomic-embed-text v1.5
/// through Ollama by default; founder decision, 2026-11-06); `NoEmbeddings`
/// returns none, for embeddings off.
pub trait EmbeddingScorer: Send + Sync {
    /// Return `(concept id, cosine)` for `query`, best first, at most
    /// `limit`, with the status. A provider failure is a status, never an
    /// error: search goes on without vectors.
    ///
    /// # Errors
    ///
    /// Returns the [`DbErr`] if the implementation queries the database and that fails.
    fn rank<'a>(&'a self, db: &'a DatabaseConnection, query: &'a str, limit: usize) -> Scored<'a>;
}

/// No embeddings yet: contributes no ranking.
#[derive(Debug)]
pub struct NoEmbeddings;

impl EmbeddingScorer for NoEmbeddings {
    fn rank<'a>(
        &'a self,
        _db: &'a DatabaseConnection,
        _query: &'a str,
        _limit: usize,
    ) -> Scored<'a> {
        Box::pin(async {
            Ok(Ranked {
                hits: Vec::new(),
                status: VectorStatus::Off,
                confident_at: None,
            })
        })
    }
}

/// Question vectors kept, most recent last; the oldest goes first.
pub const QUERY_CACHE_CAPACITY: usize = 1024;
/// Provider calls in flight at once; past it a question runs on text.
pub const PROVIDER_CALLS: usize = 4;

/// A bounded cache of question vectors, first in first out.
#[derive(Debug, Default)]
struct QueryCache {
    capacity: usize,
    map: HashMap<String, Vec<f32>>,
    order: std::collections::VecDeque<String>,
}

impl QueryCache {
    fn get(&self, key: &str) -> Option<Vec<f32>> {
        self.map.get(key).cloned()
    }

    fn put(&mut self, key: String, v: Vec<f32>) {
        if self.capacity == 0 || self.map.contains_key(&key) {
            return;
        }
        while self.map.len() >= self.capacity {
            match self.order.pop_front() {
                Some(old) => {
                    self.map.remove(&old);
                }
                None => break,
            }
        }
        self.order.push_back(key.clone());
        self.map.insert(key, v);
    }
}

/// The scorer over a real provider: embeds the question with the model's
/// query prefix and compares it with the stored vectors of the same space.
/// A question already seen (same space, same text) comes from a bounded
/// cache; at most [`PROVIDER_CALLS`] provider calls run at once, and a
/// question past that runs on text at once rather than queueing.
#[derive(Debug, Clone)]
pub struct VectorScorer {
    embedder: std::sync::Arc<dyn super::embed::Embedder>,
    cache: std::sync::Arc<std::sync::Mutex<QueryCache>>,
    calls: std::sync::Arc<tokio::sync::Semaphore>,
}

impl VectorScorer {
    /// A scorer asking `embedder` for question vectors.
    pub fn new(embedder: std::sync::Arc<dyn super::embed::Embedder>) -> Self {
        Self::with_limits(embedder, QUERY_CACHE_CAPACITY, PROVIDER_CALLS)
    }

    /// A scorer with a cache of `cache` question vectors and at most
    /// `calls` provider calls at once.
    pub fn with_limits(
        embedder: std::sync::Arc<dyn super::embed::Embedder>,
        cache: usize,
        calls: usize,
    ) -> Self {
        Self {
            embedder,
            cache: std::sync::Arc::new(std::sync::Mutex::new(QueryCache {
                capacity: cache,
                ..QueryCache::default()
            })),
            calls: std::sync::Arc::new(tokio::sync::Semaphore::new(calls)),
        }
    }

    /// The question's vector: from the cache, or from the provider when a
    /// call slot is free.
    async fn question_vector(
        &self,
        space: &super::embed::Space,
        query: &str,
    ) -> Result<Vec<f32>, String> {
        // The exact question, only its surrounding whitespace trimmed: in
        // maths, case and punctuation carry meaning ("e^-x" is not "e^x").
        let query = query.trim();
        let key = format!(
            "{}\u{1f}{}\u{1f}{}\u{1f}{query}",
            space.provider, space.model, space.query_prefix
        );
        let cached = self.cache.lock().ok().and_then(|c| c.get(&key));
        if let Some(v) = cached {
            return Ok(v);
        }
        let Ok(_permit) = self.calls.try_acquire() else {
            return Err("busy: every provider call slot is taken".to_owned());
        };
        let question = [query.to_owned()];
        let v = self
            .embedder
            .embed(&question, super::embed::Task::Query)
            .await
            .map_err(|e| e.to_string())?
            .pop()
            .unwrap_or_default();
        if let Ok(mut c) = self.cache.lock() {
            c.put(key, v.clone());
        }
        Ok(v)
    }
}

#[derive(FromQueryResult)]
struct SpaceRow {
    provider: String,
    model: String,
    document_prefix: String,
    query_prefix: String,
    dimensions: i32,
}

#[derive(FromQueryResult)]
struct VectorRow {
    id: String,
    embedding: Vec<f32>,
}

/// The vector space the index was built in, if it holds vectors.
///
/// # Errors
///
/// Returns the database error if the query fails.
pub async fn indexed_space(db: &DatabaseConnection) -> Result<Option<super::embed::Space>, DbErr> {
    Ok(SpaceRow::find_by_statement(stmt(
        "SELECT provider, model, document_prefix, query_prefix, dimensions FROM concept_vector_space",
        vec![],
    ))
    .one(db)
    .await?
    .map(|r| super::embed::Space {
        provider: r.provider,
        model: r.model,
        document_prefix: r.document_prefix,
        query_prefix: r.query_prefix,
        dimensions: usize::try_from(r.dimensions).ok(),
    }))
}

/// The cosine of two vectors of one length; 0 when either is zero.
fn cosine(a: &[f32], b: &[f32]) -> f64 {
    let (mut dot, mut na, mut nb) = (0.0_f64, 0.0_f64, 0.0_f64);
    for (x, y) in a.iter().zip(b) {
        let (x, y) = (f64::from(*x), f64::from(*y));
        dot += x * y;
        na += x * x;
        nb += y * y;
    }
    if na == 0.0 || nb == 0.0 {
        0.0
    } else {
        dot / (na.sqrt() * nb.sqrt())
    }
}

impl EmbeddingScorer for VectorScorer {
    fn rank<'a>(&'a self, db: &'a DatabaseConnection, query: &'a str, limit: usize) -> Scored<'a> {
        Box::pin(async move {
            let none = |status| {
                Ok(Ranked {
                    hits: Vec::new(),
                    status,
                    confident_at: None,
                })
            };
            let Some(indexed) = indexed_space(db).await? else {
                return none(VectorStatus::NotIndexed);
            };
            let space = self.embedder.space();
            if let Some(why) = space.mismatch(&indexed) {
                tracing::warn!("vector search off until `concepts index` runs: {why}");
                return none(VectorStatus::Mismatch(why));
            }
            let q = match self.question_vector(&space, query).await {
                Ok(v) => v,
                Err(why) => {
                    tracing::warn!("vector search skipped for this question: {why}");
                    return none(VectorStatus::Unavailable(why));
                }
            };
            if Some(q.len()) != indexed.dimensions {
                let why = format!(
                    "the question vector has {} dimensions, the index {}",
                    q.len(),
                    indexed.dimensions.unwrap_or_default()
                );
                tracing::warn!("vector search off until `concepts index` runs: {why}");
                return none(VectorStatus::Mismatch(why));
            }
            let rows = VectorRow::find_by_statement(stmt(
                "SELECT id, embedding FROM concept WHERE embedding IS NOT NULL",
                vec![],
            ))
            .all(db)
            .await?;
            let mut hits: Vec<(String, f64)> = rows
                .into_iter()
                .filter(|r| r.embedding.len() == q.len())
                .map(|r| {
                    let c = cosine(&q, &r.embedding);
                    (r.id, c)
                })
                .collect();
            hits.sort_by(|a, b| b.1.total_cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
            hits.truncate(limit);
            Ok(Ranked {
                hits,
                status: VectorStatus::Used,
                confident_at: self.embedder.confident_cosine(),
            })
        })
    }
}

/// What happens to superseded concepts.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Superseded {
    /// Left out, and never walked through (the search endpoint's default).
    Drop,
    /// Kept, and sorted after every other result (`include_superseded=true`).
    Last,
    /// The gist (7.7): a superseded seed is replaced by the end of its
    /// `superseded_by` chain, unless the question is historical; a hop onto
    /// one keeps [`SUPERSEDED_FACTOR`] of its score and the walk goes on.
    Gist,
}

/// How one retrieval runs.
#[derive(Debug, Clone)]
pub struct Policy<'a> {
    /// How many top matches become seeds.
    pub seeds: usize,
    /// The most hits to return.
    pub limit: usize,
    /// The treatment of superseded concepts.
    pub superseded: Superseded,
    /// Predicate weights; `None` weighs every link 1.
    pub vocabulary: Option<&'a Vocabulary>,
    /// The question's intent, which picks the weights.
    pub intent: Intent,
    /// The date `stale_after` is compared with.
    pub today: NaiveDate,
}

/// How a hit was reached from the concept before it.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct Via {
    /// Id of the concept the link was followed from.
    pub from: String,
    /// The link type followed.
    pub predicate: String,
    /// `out` if `from` links to this concept, `in` if this concept links to
    /// `from`.
    pub direction: &'static str,
}

/// Whether the seeds can be trusted to be about the question.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
pub struct Confidence {
    /// A whole title appeared in the question.
    pub exact_title: bool,
    /// The share of the question's content words in the top text match.
    pub coverage: Option<f64>,
    /// The best cosine the embeddings seam returned.
    pub cosine: Option<f64>,
    /// Any of the three cleared its bar.
    pub confident: bool,
}

/// One concept found, seed or neighbour, with its final score.
#[derive(Debug, Clone, PartialEq)]
pub struct Hit {
    /// The concept id.
    pub id: String,
    /// The concept's title.
    pub title: String,
    /// The frontmatter `type`.
    pub kind: String,
    /// The searched body.
    pub body: String,
    /// The trust tier's name.
    pub trust_tier: String,
    /// The trust tier's rank, 0 best.
    pub trust_rank: i32,
    /// `current`, `stale` or `superseded`, as written.
    pub status: String,
    /// Why it is stale, when it is.
    pub stale_reason: Option<String>,
    /// The date from which it counts as stale.
    pub stale_after: Option<NaiveDate>,
    /// The successor, when superseded.
    pub superseded_by: Option<String>,
    /// When it was superseded.
    pub superseded_at: Option<NaiveDate>,
    /// Links from the nearest seed; 0 for a seed.
    pub hop: u32,
    /// Final score; higher is better.
    pub score: f64,
    /// How it was reached; `None` for a seed.
    pub via: Option<Via>,
    /// The date on the link it was reached by, if any.
    pub via_date: Option<NaiveDate>,
    /// The citation number on the link it was reached by, if any.
    pub via_source: Option<i32>,
    /// The superseded concept a seed stands in for, when it was resolved.
    pub resolved_from: Option<String>,
}

impl Hit {
    /// Whether it counts as stale on `today`: marked so, or past `stale_after`.
    pub fn is_stale(&self, today: NaiveDate) -> bool {
        self.status == "stale" || self.stale_after.is_some_and(|d| today >= d)
    }
}

/// A resolved link walked between two concepts that were both found.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Link {
    /// The subject: the concept whose file asserts the link.
    pub from: String,
    /// The predicate.
    pub predicate: String,
    /// The object.
    pub to: String,
    /// The date on the link, if any.
    pub date: Option<NaiveDate>,
    /// The subject's citation number for it, if any.
    pub source: Option<i32>,
}

/// What one retrieval found.
#[derive(Debug, Clone, PartialEq)]
pub struct Retrieval {
    /// The intent the weights were picked for.
    pub intent: Intent,
    /// Whether the seeds can be trusted.
    pub confidence: Confidence,
    /// Seeds and neighbours, best first, cut to the policy's limit.
    pub hits: Vec<Hit>,
    /// Every link walked whose two ends are both in `hits`, once each.
    pub links: Vec<Link>,
    /// Whether the vector list took part.
    pub vectors: VectorStatus,
}

/// Reciprocal rank fusion of ranked id lists, each with a weight. Best
/// first; ties by id.
pub fn fuse(lists: &[(&[String], f64)]) -> Vec<(String, f64)> {
    let mut scores: HashMap<&str, f64> = HashMap::new();
    for (list, weight) in lists {
        for (rank, id) in list.iter().enumerate() {
            *scores.entry(id.as_str()).or_default() += weight / (RRF_K + rank as f64 + 1.0);
        }
    }
    let mut out: Vec<(String, f64)> = scores
        .into_iter()
        .map(|(id, s)| (id.to_owned(), s))
        .collect();
    out.sort_by(|a, b| b.1.total_cmp(&a.1).then_with(|| a.0.cmp(&b.0)));
    out
}

/// Lower case, every run of non letters and digits as one space.
fn normalise(s: &str) -> String {
    let spaced: String = s
        .chars()
        .map(|c| {
            if c.is_alphanumeric() {
                c.to_lowercase().next().unwrap_or(c)
            } else {
                ' '
            }
        })
        .collect();
    spaced.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Whether the whole title appears in the query at word boundaries, ignoring
/// case and punctuation.
pub fn title_in_query(title: &str, query: &str) -> bool {
    let title = normalise(title);
    !title.is_empty() && format!(" {} ", normalise(query)).contains(&format!(" {title} "))
}

/// The ids whose whole title is in the query at word boundaries, longest
/// title first (ties by id). Where titles nest, the longest wins: a title
/// whose every occurrence lies wholly inside an occurrence of a longer
/// matched title ("Function" in "Sigmoid function") is part of that name,
/// not a match of its own; a title that also stands alone, or only
/// overlaps another ("Dot product" and "Product notation" in "dot product
/// notation"), keeps its match.
pub fn title_matches(query: &str, titles: &[(String, String)]) -> Vec<String> {
    let mut hits: Vec<&(String, String)> = titles
        .iter()
        .filter(|(_, t)| title_in_query(t, query))
        .collect();
    hits.sort_by(|a, b| b.1.len().cmp(&a.1.len()).then_with(|| a.0.cmp(&b.0)));
    let words: Vec<String> = normalise(query).split(' ').map(str::to_owned).collect();
    // Word spans `[start, end)` of the occurrences already kept.
    let mut taken: Vec<(usize, usize)> = Vec::new();
    let mut kept = Vec::new();
    for (id, title) in hits {
        let t: Vec<String> = normalise(title).split(' ').map(str::to_owned).collect();
        let own: Vec<(usize, usize)> = (0..=words.len().saturating_sub(t.len()))
            .filter(|&i| words.get(i..i + t.len()) == Some(t.as_slice()))
            .map(|i| (i, i + t.len()))
            .filter(|&(a, b)| !taken.iter().any(|&(x, y)| x <= a && b <= y))
            .collect();
        if !own.is_empty() {
            taken.extend(own);
            kept.push(id.clone());
        }
    }
    kept
}

/// Whether `q` (already trimmed) can be searched: not empty, no NUL byte
/// (Postgres text cannot hold one), and not so long that the database's
/// parser runs out of stack.
pub fn query_is_acceptable(q: &str) -> bool {
    !q.is_empty() && q.chars().count() <= MAX_QUERY_CHARS && !q.contains('\0')
}

pub(crate) fn stmt(sql: &str, values: Vec<Value>) -> Statement {
    Statement::from_sql_and_values(DbBackend::Postgres, sql, values)
}

/// `$from, $from+1, ...` for `n` bound values.
pub(crate) fn placeholders(n: usize, from: usize) -> String {
    (from..from + n)
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ")
}

pub(crate) fn strings(ids: &[&str]) -> Vec<Value> {
    ids.iter().map(|s| Value::from(s.to_string())).collect()
}

#[derive(FromQueryResult, Clone)]
struct Row {
    id: String,
    title: String,
    kind: String,
    body: String,
    trust_tier: String,
    trust_rank: i32,
    status: String,
    stale_reason: Option<String>,
    stale_after: Option<NaiveDate>,
    superseded_by: Option<String>,
    superseded_at: Option<NaiveDate>,
}

#[derive(FromQueryResult)]
struct IdTitle {
    id: String,
    title: String,
}

#[derive(FromQueryResult)]
struct Edge {
    from_id: String,
    predicate: String,
    to_id: String,
    date: Option<NaiveDate>,
    source: Option<i32>,
}

#[derive(FromQueryResult)]
struct PredicateRow {
    predicate: String,
    meaning: String,
    inverse: Option<String>,
    single: bool,
    weights: serde_json::Value,
}

/// The predicate vocabulary as the indexer stored it.
///
/// # Errors
///
/// Returns the database error if the query fails.
pub async fn load_vocabulary(db: &DatabaseConnection) -> Result<Vocabulary, DbErr> {
    let rows = PredicateRow::find_by_statement(stmt(
        "SELECT predicate, meaning, inverse, single, weights FROM concept_predicate",
        vec![],
    ))
    .all(db)
    .await?;
    let mut v = Vocabulary::default();
    for r in rows {
        let weights: BTreeMap<Intent, f64> = r
            .weights
            .as_object()
            .map(|m| {
                m.iter()
                    .filter_map(|(k, w)| Some((Intent::from_name(k)?, w.as_f64()?)))
                    .collect()
            })
            .unwrap_or_default();
        v.predicates.insert(
            r.predicate,
            Predicate {
                meaning: r.meaning,
                inverse: r.inverse,
                single: r.single,
                weights,
            },
        );
    }
    Ok(v)
}

async fn load_rows(db: &DatabaseConnection, ids: &[&str]) -> Result<HashMap<String, Row>, DbErr> {
    if ids.is_empty() {
        return Ok(HashMap::new());
    }
    let sql = format!(
        "SELECT c.id, c.title, c.type AS kind, c.body, c.trust_tier, t.rank AS trust_rank, \
         c.status, c.stale_reason, c.stale_after, c.superseded_by, c.superseded_at \
         FROM concept c JOIN trust_tier t ON t.tier = c.trust_tier WHERE c.id IN ({})",
        placeholders(ids.len(), 1)
    );
    let rows = Row::find_by_statement(stmt(&sql, strings(ids)))
        .all(db)
        .await?;
    Ok(rows.into_iter().map(|r| (r.id.clone(), r)).collect())
}

/// Concept ids whose text matches any word of the query, best first. The
/// query's words are joined with OR so a whole question can be asked; a
/// concept matching more of them, closer together, ranks higher.
async fn lexical(
    db: &DatabaseConnection,
    q: &str,
    include_superseded: bool,
) -> Result<Vec<String>, DbErr> {
    let rows = IdTitle::find_by_statement(stmt(
        // The query text is only a bag of words: to_tsvector drops every
        // operator, quote and negation, and stems and filters stop words as
        // the stored vectors were. The stemmed words are quoted and joined
        // with OR; 'simple' keeps them as they are.
        "WITH q AS (SELECT to_tsquery('simple', coalesce(string_agg(\
                 '''' || replace(replace(l, '\\', '\\\\'), '''', '''''') || '''', ' | '), '')) AS tsq \
             FROM unnest(tsvector_to_array(to_tsvector('english', $1))) AS l) \
         SELECT c.id, c.title FROM concept c, q \
         WHERE c.search @@ q.tsq AND ($2 OR c.status <> 'superseded') \
         ORDER BY ts_rank_cd(c.search, q.tsq) DESC, c.id LIMIT $3",
        vec![
            q.into(),
            include_superseded.into(),
            i64::try_from(CANDIDATES).unwrap_or(i64::MAX).into(),
        ],
    ))
    .all(db)
    .await?;
    Ok(rows.into_iter().map(|r| r.id).collect())
}

/// Concept ids whose whole title is in the query, longest title first.
async fn exact_titles(
    db: &DatabaseConnection,
    q: &str,
    include_superseded: bool,
) -> Result<Vec<String>, DbErr> {
    let rows = IdTitle::find_by_statement(stmt(
        "SELECT id, title FROM concept WHERE ($1 OR status <> 'superseded')",
        vec![include_superseded.into()],
    ))
    .all(db)
    .await?;
    let titles: Vec<(String, String)> = rows.into_iter().map(|r| (r.id, r.title)).collect();
    Ok(title_matches(q, &titles))
}

#[derive(FromQueryResult)]
struct Coverage {
    total: i64,
    hit: i64,
}

/// The share of the question's content words (Postgres's own English stems,
/// stop words dropped) that appear anywhere in concept `id`'s searched text.
/// `None` when the question has no content word.
async fn coverage(db: &DatabaseConnection, q: &str, id: &str) -> Result<Option<f64>, DbErr> {
    let row = Coverage::find_by_statement(stmt(
        "WITH w AS (SELECT DISTINCT l FROM unnest(tsvector_to_array(to_tsvector('english', $1))) AS l) \
         SELECT (SELECT count(*) FROM w) AS total, \
                (SELECT count(*) FROM w, concept c \
                  WHERE c.id = $2 AND w.l = ANY (tsvector_to_array(c.search))) AS hit",
        vec![q.into(), id.into()],
    ))
    .one(db)
    .await?;
    Ok(row.and_then(|r| (r.total > 0).then(|| r.hit as f64 / r.total as f64)))
}

/// The confidence verdict (gist 10.3 to 10.5): an exact title, or a top text
/// match covering more than [`COVERAGE_MIN`] of the question's content words,
/// or a vector match at or above the model's calibrated bar (none for an
/// uncalibrated model). Mere presence of a hit is not enough.
async fn confidence(
    db: &DatabaseConnection,
    q: &str,
    text: &[String],
    titles: &[String],
    semantic: &[(String, f64)],
    confident_at: Option<f64>,
) -> Result<Confidence, DbErr> {
    let exact_title = !titles.is_empty();
    let coverage = match text.first() {
        Some(top) => coverage(db, q, top).await?,
        None => None,
    };
    let cosine = semantic.iter().map(|(_, c)| *c).reduce(f64::max);
    Ok(Confidence {
        exact_title,
        coverage,
        cosine,
        confident: exact_title
            || coverage.is_some_and(|c| c > COVERAGE_MIN)
            || cosine.zip(confident_at).is_some_and(|(c, bar)| c >= bar),
    })
}

/// The weight of a link followed for this policy: the vocabulary's weight
/// for the question's intent, or 1 with no vocabulary.
fn link_weight(policy: &Policy<'_>, predicate: &str, backwards: bool) -> f64 {
    policy
        .vocabulary
        .map_or(1.0, |v| v.weight(predicate, backwards, policy.intent))
}

/// The status factor on `today`: stale by mark or by `stale_after`.
fn status_factor(row: &Row, today: NaiveDate) -> f64 {
    if row.status == "stale" || row.stale_after.is_some_and(|d| today >= d) {
        STALE_FACTOR
    } else {
        1.0
    }
}

/// The end of `row`'s `superseded_by` chain, followed at most [`CHAIN_MAX`]
/// links so an accidental loop cannot hang a query; `None` if the chain does
/// not end at a concept that is not superseded within that bound.
async fn successor(db: &DatabaseConnection, row: &Row) -> Result<Option<Row>, DbErr> {
    let mut next = row.superseded_by.clone();
    for _ in 0..CHAIN_MAX {
        let Some(id) = next else { return Ok(None) };
        let Some(r) = load_rows(db, &[id.as_str()]).await?.remove(&id) else {
            return Ok(None);
        };
        if r.status != "superseded" {
            return Ok(Some(r));
        }
        next = r.superseded_by.clone();
    }
    Ok(None)
}

fn trust_factor(rank: i32) -> f64 {
    1.0 - 0.2 * f64::from(rank)
}

struct Found {
    row: Row,
    hop: u32,
    /// The nearest seed's fused score times the weights of the links taken,
    /// before decay and the trust and status factors.
    base: f64,
    via: Option<Via>,
    via_date: Option<NaiveDate>,
    via_source: Option<i32>,
    resolved_from: Option<String>,
}

/// Retrieve the concepts for `q` under `policy`.
///
/// # Errors
///
/// Returns the database error if a query fails.
pub async fn retrieve(
    db: &DatabaseConnection,
    q: &str,
    policy: &Policy<'_>,
    embeddings: &dyn EmbeddingScorer,
) -> Result<Retrieval, DbErr> {
    let q = q.trim();
    let mut out = Retrieval {
        intent: policy.intent,
        confidence: Confidence::default(),
        hits: Vec::new(),
        links: Vec::new(),
        vectors: VectorStatus::Off,
    };
    let mut walked: Vec<Link> = Vec::new();
    if !query_is_acceptable(q) {
        return Ok(out);
    }
    let with_superseded = policy.superseded != Superseded::Drop;

    // Seeds: three ranked lists fused, the title list counted twice.
    let text = lexical(db, q, with_superseded).await?;
    let titles = exact_titles(db, q, with_superseded).await?;
    let ranked = embeddings.rank(db, q, CANDIDATES).await?;
    out.vectors = ranked.status;
    let ranked_bar = ranked.confident_at;
    let mut semantic = ranked.hits;
    // Dropped concepts leave the vector list too, before the verdict, so a
    // superseded concept's cosine cannot make retrieval confident.
    if policy.superseded == Superseded::Drop && !semantic.is_empty() {
        let ids: Vec<&str> = semantic.iter().map(|(id, _)| id.as_str()).collect();
        let rows = load_rows(db, &ids).await?;
        semantic.retain(|(id, _)| rows.get(id).is_some_and(|r| r.status != "superseded"));
    }
    out.confidence = confidence(db, q, &text, &titles, &semantic, ranked_bar).await?;
    let semantic_ids: Vec<String> = semantic.iter().map(|(id, _)| id.clone()).collect();
    let fused = fuse(&[(&text, 1.0), (&titles, 2.0), (&semantic_ids, 1.0)]);
    let candidate_ids: Vec<&str> = fused.iter().map(|(id, _)| id.as_str()).collect();
    let mut rows = load_rows(db, &candidate_ids).await?;

    let mut found: HashMap<String, Found> = HashMap::new();
    let mut frontier: Vec<String> = Vec::new();
    for (id, score) in fused {
        if frontier.len() == policy.seeds {
            break;
        }
        let Some(row) = rows.remove(&id) else {
            continue;
        };
        let (row, resolved_from) = if row.status != "superseded" {
            (row, None)
        } else {
            match policy.superseded {
                Superseded::Drop => continue,
                Superseded::Last => (row, None),
                // A question about the past may seed on the old concept itself.
                Superseded::Gist if policy.intent == Intent::Historical => (row, None),
                Superseded::Gist => match successor(db, &row).await? {
                    Some(end) => (end, Some(id.clone())),
                    None => continue,
                },
            }
        };
        if found.contains_key(&row.id) {
            continue;
        }
        frontier.push(row.id.clone());
        found.insert(
            row.id.clone(),
            Found {
                row,
                hop: 0,
                base: score,
                via: None,
                via_date: None,
                via_source: None,
                resolved_from,
            },
        );
    }

    // Expansion: resolved links, either direction, up to MAX_HOPS.
    for hop in 1..=MAX_HOPS {
        if frontier.is_empty() {
            break;
        }
        let near: Vec<&str> = frontier.iter().map(String::as_str).collect();
        let n = near.len();
        let mut values = strings(&near);
        values.extend(strings(&near));
        let edges = Edge::find_by_statement(stmt(
            &format!(
                "SELECT from_id, predicate, to_id, date, source FROM concept_link WHERE resolved \
                 AND (from_id IN ({}) OR to_id IN ({})) ORDER BY from_id, predicate, to_id",
                placeholders(n, 1),
                placeholders(n, n + 1)
            ),
            values,
        ))
        .all(db)
        .await?;

        let mut next: HashMap<String, (f64, Via, Option<NaiveDate>, Option<i32>)> = HashMap::new();
        for e in &edges {
            let link = Link {
                from: e.from_id.clone(),
                predicate: e.predicate.clone(),
                to: e.to_id.clone(),
                date: e.date,
                source: e.source,
            };
            if !walked.contains(&link) {
                walked.push(link);
            }
        }
        for e in edges {
            let sides = [(&e.from_id, &e.to_id, "out"), (&e.to_id, &e.from_id, "in")];
            for (here, far, direction) in sides {
                if !frontier.contains(here) || found.contains_key(far) {
                    continue;
                }
                let Some(here_base) = found.get(here).map(|f| f.base) else {
                    continue;
                };
                let base = here_base * link_weight(policy, &e.predicate, direction == "in");
                if next.get(far).is_none_or(|(b, ..)| base > *b) {
                    next.insert(
                        far.clone(),
                        (
                            base,
                            Via {
                                from: here.clone(),
                                predicate: e.predicate.clone(),
                                direction,
                            },
                            e.date,
                            e.source,
                        ),
                    );
                }
            }
        }
        let next_ids: Vec<&str> = next.keys().map(String::as_str).collect();
        let mut next_rows = load_rows(db, &next_ids).await?;
        frontier = Vec::new();
        for (id, (base, via, via_date, via_source)) in next {
            let Some(row) = next_rows.remove(&id) else {
                continue;
            };
            if row.status == "superseded" && policy.superseded == Superseded::Drop {
                continue;
            }
            frontier.push(id.clone());
            found.insert(
                id,
                Found {
                    row,
                    hop,
                    base,
                    via: Some(via),
                    via_date,
                    via_source,
                    resolved_from: None,
                },
            );
        }
    }

    let mut ranked: Vec<Hit> = found
        .into_values()
        .map(|f| {
            // Gist 7.7: the discount is for a hop onto a superseded concept;
            // a seed (a historical question) keeps its whole score.
            let superseded = if policy.superseded == Superseded::Gist
                && f.row.status == "superseded"
                && f.hop > 0
            {
                SUPERSEDED_FACTOR
            } else {
                1.0
            };
            let score = f.base
                * HOP_DECAY.powi(i32::try_from(f.hop).unwrap_or(i32::MAX))
                * trust_factor(f.row.trust_rank)
                * status_factor(&f.row, policy.today)
                * superseded;
            Hit {
                id: f.row.id,
                title: f.row.title,
                kind: f.row.kind,
                body: f.row.body,
                trust_tier: f.row.trust_tier,
                trust_rank: f.row.trust_rank,
                status: f.row.status,
                stale_reason: f.row.stale_reason,
                stale_after: f.row.stale_after,
                superseded_by: f.row.superseded_by,
                superseded_at: f.row.superseded_at,
                hop: f.hop,
                score,
                via: f.via,
                via_date: f.via_date,
                via_source: f.via_source,
                resolved_from: f.resolved_from,
            }
        })
        .collect();
    let last = policy.superseded == Superseded::Last;
    ranked.sort_by(|a, b| {
        let (sa, sb) = (
            last && a.status == "superseded",
            last && b.status == "superseded",
        );
        sa.cmp(&sb)
            .then_with(|| b.score.total_cmp(&a.score))
            .then_with(|| a.id.cmp(&b.id))
    });
    // Cut to the limit without ever dropping a seed: a strong seed's
    // neighbours can outscore a weak seed, so the seeds are kept first and
    // the rest of the room goes by score.
    // The limit stays a hard cap: past it, the best seeds are kept.
    let seeds_kept = ranked
        .iter()
        .filter(|h| h.hop == 0)
        .count()
        .min(policy.limit);
    let room = policy.limit - seeds_kept;
    let (mut seeds, mut others) = (0, 0);
    ranked.retain(|h| {
        let count = if h.hop == 0 { &mut seeds } else { &mut others };
        *count += 1;
        *count <= if h.hop == 0 { seeds_kept } else { room }
    });
    let kept: std::collections::HashSet<&str> = ranked.iter().map(|h| h.id.as_str()).collect();
    walked.retain(|l| kept.contains(l.from.as_str()) && kept.contains(l.to.as_str()));
    out.links = walked;
    out.hits = ranked;
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ids(v: &[&str]) -> Vec<String> {
        v.iter().map(ToString::to_string).collect()
    }

    #[test]
    fn fuse_adds_reciprocal_ranks_across_lists() {
        let a = ids(&["x", "y"]);
        let b = ids(&["y", "z"]);
        let got = fuse(&[(&a, 1.0), (&b, 1.0)]);
        let order: Vec<&str> = got.iter().map(|(i, _)| i.as_str()).collect();
        assert_eq!(order, ["y", "x", "z"]);
        let y = got[0].1;
        assert!((y - (1.0 / (RRF_K + 2.0) + 1.0 / (RRF_K + 1.0))).abs() < 1e-12);
    }

    #[test]
    fn fuse_weights_a_list() {
        let a = ids(&["x"]);
        let b = ids(&["y"]);
        let got = fuse(&[(&a, 1.0), (&b, 2.0)]);
        assert_eq!(got[0].0, "y");
        assert!((got[0].1 - 2.0 / (RRF_K + 1.0)).abs() < 1e-12);
    }

    #[test]
    fn fuse_breaks_ties_by_id_and_handles_no_lists() {
        let a = ids(&["b"]);
        let b = ids(&["a"]);
        let got = fuse(&[(&a, 1.0), (&b, 1.0)]);
        assert_eq!(got[0].0, "a");
        assert!(fuse(&[]).is_empty());
    }

    fn titles(v: &[(&str, &str)]) -> Vec<(String, String)> {
        v.iter()
            .map(|(i, t)| ((*i).to_owned(), (*t).to_owned()))
            .collect()
    }

    #[test]
    fn a_title_wholly_inside_a_longer_one_is_not_its_own_match() {
        let t = titles(&[("function", "Function"), ("sigmoid", "Sigmoid function")]);
        assert_eq!(title_matches("what is a sigmoid function", &t), ["sigmoid"]);
        assert_eq!(
            title_matches("the sigmoid function of a function", &t),
            ["sigmoid", "function"]
        );
        assert_eq!(title_matches("what is a function", &t), ["function"]);
    }

    #[test]
    fn overlapping_titles_both_keep_their_match() {
        let t = titles(&[
            ("dot", "Dot product"),
            ("notation", "Product notation"),
            ("product", "Product"),
        ]);
        // Neither two word title holds the other, so both match, whatever
        // their ids; "Product" lies inside both, so it does not.
        assert_eq!(
            title_matches("dot product notation", &t),
            ["notation", "dot"],
            "longest first"
        );
        let swapped = titles(&[("a-notation", "Product notation"), ("z-dot", "Dot product")]);
        assert_eq!(
            title_matches("dot product notation", &swapped),
            ["a-notation", "z-dot"]
        );
    }

    #[test]
    fn a_title_matches_only_at_word_boundaries() {
        assert!(title_in_query("Softmax", "what does softmax do"));
        assert!(title_in_query(
            "Dot product",
            "How is the DOT  product used?"
        ));
        assert!(title_in_query("A/A test", "run an a/a test first"));
        assert!(!title_in_query("AI", "please explain this"));
        assert!(!title_in_query("Go", "a while ago"));
        assert!(!title_in_query("Dot product", "dot and product"));
        assert!(!title_in_query("", "anything"));
    }
}
