//! Retrieval: seed concepts by full text search plus exact title match
//! (plus embeddings, behind a seam, once a model is chosen), expand 2 hops
//! over resolved links, weight by trust tier and status, and attach each
//! result's citations. Read only. Spec: docs/specs/knowledge-graph.md.

use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::{
    ConnectionTrait as _, DatabaseConnection, DbBackend, DbErr, FromQueryResult, Statement, Value,
};
use serde::Serialize;

/// The furthest a result may sit from a seed.
pub const MAX_HOPS: u32 = 2;
/// A concept `h` hops from a seed keeps `HOP_DECAY^h` of the seed's score.
pub const HOP_DECAY: f64 = 0.5;
/// The reciprocal rank fusion constant, as in the gist.
pub const RRF_K: f64 = 60.0;
/// A stale concept keeps this share of its score.
pub const STALE_FACTOR: f64 = 0.5;

/// The embeddings seam. An implementation returns concept ids, best match
/// first, for a query. Today's `NoEmbeddings` returns none, so seeds come
/// from full text and exact title alone. Choosing a model is an open
/// decision (docs/specs/knowledge-graph.md).
pub trait EmbeddingScorer: Send + Sync {
    /// Return concept ids for `query`, best match first, at most `limit`.
    ///
    /// # Errors
    ///
    /// Returns the [`DbErr`] if the implementation queries the database and that fails.
    fn rank<'a>(
        &'a self,
        db: &'a DatabaseConnection,
        query: &'a str,
        limit: usize,
    ) -> Pin<Box<dyn Future<Output = Result<Vec<String>, DbErr>> + Send + 'a>>;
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
    ) -> Pin<Box<dyn Future<Output = Result<Vec<String>, DbErr>> + Send + 'a>> {
        Box::pin(async { Ok(Vec::new()) })
    }
}

/// A validated search request.
#[derive(Debug, Clone)]
pub struct SearchParams {
    /// The query text.
    pub q: String,
    /// How many top matches become seed concepts before the graph is expanded.
    pub seeds: usize,
    /// The most results to return.
    pub limit: usize,
    /// Whether superseded concepts may appear.
    pub include_superseded: bool,
}

/// How a result was reached from the concept before it, for results past a seed.
#[derive(Debug, Serialize, PartialEq)]
pub struct Via {
    /// Id of the concept the link was followed from.
    pub from: String,
    /// The link type followed.
    pub predicate: String,
    /// `out` if `from` links to this concept, `in` if this concept links to
    /// `from`.
    pub direction: &'static str,
}

/// A citation as returned by the search API.
#[derive(Debug, Serialize, PartialEq)]
pub struct CitationOut {
    /// The citation number as written: unique within the concept, not required
    /// to start at 1.
    pub n: i32,
    /// The citation text.
    pub title: String,
    /// The address cited.
    pub url: String,
}

/// An episode that teaches or uses a concept, as returned by the search API.
#[derive(Debug, Serialize, PartialEq)]
pub struct EpisodeOut {
    /// The course slug.
    pub course: String,
    /// The episode slug.
    pub episode: String,
    /// How the episode relates to the concept.
    pub relation: String,
}

/// One concept in a search response, seed or neighbour.
#[derive(Debug, Serialize, PartialEq)]
pub struct SearchResult {
    /// The concept id.
    pub id: String,
    /// The concept's title.
    pub title: String,
    /// The frontmatter `type`; serialised as `type`.
    #[serde(rename = "type")]
    pub kind: String,
    /// The concept's trust tier name.
    pub trust_tier: String,
    /// The concept's status: current, stale or superseded.
    pub status: String,
    /// Why it is stale, when it is.
    pub stale_reason: Option<String>,
    /// The successor's id, when superseded.
    pub superseded_by: Option<String>,
    /// Links followed from a seed: 0 for a seed, up to [`MAX_HOPS`] for a neighbour.
    pub hop: u32,
    /// Ranking score; higher is better, and stale concepts are discounted by [`STALE_FACTOR`].
    pub score: f64,
    /// How a neighbour was reached; `None` for a seed.
    pub via: Option<Via>,
    /// The concept body, without the citations section.
    pub body: String,
    /// The concept's citations, in order.
    pub citations: Vec<CitationOut>,
    /// Episodes that teach or use the concept.
    pub episodes: Vec<EpisodeOut>,
}

/// The body of a search reply.
#[derive(Debug, Serialize, PartialEq)]
pub struct SearchResponse {
    /// The query as searched.
    pub query: String,
    /// The bundle commit the index was built from; `None` when nothing is indexed.
    pub bundle_rev: Option<String>,
    /// Seeds and neighbours together, best score first; superseded concepts
    /// last, ties by id.
    pub results: Vec<SearchResult>,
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

/// The longest query accepted, in characters.
pub const MAX_QUERY_CHARS: usize = 500;

/// Whether `q` (already trimmed) can be searched: not empty, no NUL byte
/// (Postgres text cannot hold one), and not so long that the database's
/// parser runs out of stack.
pub fn query_is_acceptable(q: &str) -> bool {
    !q.is_empty() && q.chars().count() <= MAX_QUERY_CHARS && !q.contains('\0')
}

/// Seeds taken from each ranked list before fusion.
const CANDIDATES: usize = 50;

fn stmt(sql: &str, values: Vec<Value>) -> Statement {
    Statement::from_sql_and_values(DbBackend::Postgres, sql, values)
}

/// `$from, $from+1, ...` for `n` bound values.
fn placeholders(n: usize, from: usize) -> String {
    (from..from + n)
        .map(|i| format!("${i}"))
        .collect::<Vec<_>>()
        .join(", ")
}

fn strings(ids: &[&str]) -> Vec<Value> {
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
    superseded_by: Option<String>,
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
}

#[derive(FromQueryResult)]
struct CitationRow {
    concept_id: String,
    n: i32,
    title: String,
    url: String,
}

#[derive(FromQueryResult)]
struct EpisodeRow {
    concept_id: String,
    course_slug: String,
    episode_slug: String,
    relation: String,
}

async fn load_rows(db: &DatabaseConnection, ids: &[&str]) -> Result<HashMap<String, Row>, DbErr> {
    if ids.is_empty() {
        return Ok(HashMap::new());
    }
    let sql = format!(
        "SELECT c.id, c.title, c.type AS kind, c.body, c.trust_tier, t.rank AS trust_rank, \
         c.status, c.stale_reason, c.superseded_by \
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
    let mut hits: Vec<IdTitle> = rows
        .into_iter()
        .filter(|r| title_in_query(&r.title, q))
        .collect();
    hits.sort_by(|a, b| {
        b.title
            .len()
            .cmp(&a.title.len())
            .then_with(|| a.id.cmp(&b.id))
    });
    Ok(hits.into_iter().map(|r| r.id).collect())
}

struct Found {
    row: Row,
    hop: u32,
    /// The nearest seed's fused score, before decay and weighting.
    base: f64,
    via: Option<Via>,
}

fn trust_factor(rank: i32) -> f64 {
    1.0 - 0.2 * f64::from(rank)
}

fn status_factor(status: &str) -> f64 {
    if status == "stale" { STALE_FACTOR } else { 1.0 }
}

/// Search the index: lexical, title and embedding seeds fused, then expanded
/// along the links.
///
/// # Errors
///
/// Returns the database error if a query fails.
pub async fn search(
    db: &DatabaseConnection,
    params: &SearchParams,
    embeddings: &dyn EmbeddingScorer,
) -> Result<SearchResponse, DbErr> {
    let q = params.q.trim();
    let bundle_rev = db
        .query_one_raw(stmt("SELECT bundle_rev FROM concept LIMIT 1", vec![]))
        .await?
        .map(|r| r.try_get::<String>("", "bundle_rev"))
        .transpose()?;
    let mut response = SearchResponse {
        query: params.q.clone(),
        bundle_rev,
        results: Vec::new(),
    };
    if !query_is_acceptable(q) {
        return Ok(response);
    }

    // Seeds: three ranked lists fused, the title list counted twice.
    let text = lexical(db, q, params.include_superseded).await?;
    let titles = exact_titles(db, q, params.include_superseded).await?;
    let semantic = embeddings.rank(db, q, CANDIDATES).await?;
    let fused = fuse(&[(&text, 1.0), (&titles, 2.0), (&semantic, 1.0)]);
    let candidate_ids: Vec<&str> = fused.iter().map(|(id, _)| id.as_str()).collect();
    let mut rows = load_rows(db, &candidate_ids).await?;

    let mut found: HashMap<String, Found> = HashMap::new();
    let mut frontier: Vec<String> = Vec::new();
    for (id, score) in fused {
        if frontier.len() == params.seeds {
            break;
        }
        let Some(row) = rows.remove(&id) else {
            continue;
        };
        if row.status == "superseded" && !params.include_superseded {
            continue;
        }
        frontier.push(id.clone());
        found.insert(
            id,
            Found {
                row,
                hop: 0,
                base: score,
                via: None,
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
                "SELECT from_id, predicate, to_id FROM concept_link WHERE resolved \
                 AND (from_id IN ({}) OR to_id IN ({})) ORDER BY from_id, predicate, to_id",
                placeholders(n, 1),
                placeholders(n, n + 1)
            ),
            values,
        ))
        .all(db)
        .await?;

        let mut next: HashMap<String, (f64, Via)> = HashMap::new();
        for e in edges {
            let sides = [(&e.from_id, &e.to_id, "out"), (&e.to_id, &e.from_id, "in")];
            for (here, far, direction) in sides {
                if !frontier.contains(here) || found.contains_key(far) {
                    continue;
                }
                let Some(base) = found.get(here).map(|f| f.base) else {
                    continue;
                };
                if next.get(far).is_none_or(|(b, _)| base > *b) {
                    next.insert(
                        far.clone(),
                        (
                            base,
                            Via {
                                from: here.clone(),
                                predicate: e.predicate.clone(),
                                direction,
                            },
                        ),
                    );
                }
            }
        }
        let next_ids: Vec<&str> = next.keys().map(String::as_str).collect();
        let mut next_rows = load_rows(db, &next_ids).await?;
        frontier = Vec::new();
        for (id, (base, via)) in next {
            let Some(row) = next_rows.remove(&id) else {
                continue;
            };
            if row.status == "superseded" && !params.include_superseded {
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
                },
            );
        }
    }

    let mut ranked: Vec<(Found, f64)> = found
        .into_values()
        .map(|f| {
            let score = f.base
                * HOP_DECAY.powi(i32::try_from(f.hop).unwrap_or(i32::MAX))
                * trust_factor(f.row.trust_rank)
                * status_factor(&f.row.status);
            (f, score)
        })
        .collect();
    ranked.sort_by(|a, b| {
        let (sa, sb) = (
            a.0.row.status == "superseded",
            b.0.row.status == "superseded",
        );
        sa.cmp(&sb)
            .then_with(|| b.1.total_cmp(&a.1))
            .then_with(|| a.0.row.id.cmp(&b.0.row.id))
    });
    ranked.truncate(params.limit);

    // Citations and episodes for exactly the concepts returned.
    let ids: Vec<&str> = ranked.iter().map(|(f, _)| f.row.id.as_str()).collect();
    let mut citations: HashMap<String, Vec<CitationOut>> = HashMap::new();
    let mut episodes: HashMap<String, Vec<EpisodeOut>> = HashMap::new();
    if !ids.is_empty() {
        let in_list = placeholders(ids.len(), 1);
        for c in CitationRow::find_by_statement(stmt(
            &format!(
                "SELECT concept_id, n, title, url FROM concept_citation \
                 WHERE concept_id IN ({in_list}) ORDER BY concept_id, n"
            ),
            strings(&ids),
        ))
        .all(db)
        .await?
        {
            citations
                .entry(c.concept_id)
                .or_default()
                .push(CitationOut {
                    n: c.n,
                    title: c.title,
                    url: c.url,
                });
        }
        for e in EpisodeRow::find_by_statement(stmt(
            &format!(
                "SELECT concept_id, course_slug, episode_slug, relation FROM concept_episode \
                 WHERE concept_id IN ({in_list}) ORDER BY concept_id, course_slug, episode_slug"
            ),
            strings(&ids),
        ))
        .all(db)
        .await?
        {
            episodes.entry(e.concept_id).or_default().push(EpisodeOut {
                course: e.course_slug,
                episode: e.episode_slug,
                relation: e.relation,
            });
        }
    }

    response.results = ranked
        .into_iter()
        .map(|(f, score)| SearchResult {
            citations: citations.remove(&f.row.id).unwrap_or_default(),
            episodes: episodes.remove(&f.row.id).unwrap_or_default(),
            id: f.row.id,
            title: f.row.title,
            kind: f.row.kind,
            trust_tier: f.row.trust_tier,
            status: f.row.status,
            stale_reason: f.row.stale_reason,
            superseded_by: f.row.superseded_by,
            hop: f.hop,
            score,
            via: f.via,
            body: f.row.body,
        })
        .collect();
    Ok(response)
}

#[derive(Clone)]
struct SearchState {
    db: DatabaseConnection,
    embeddings: Arc<dyn EmbeddingScorer>,
}

fn bad(field: &'static str) -> (StatusCode, Json<serde_json::Value>) {
    (
        StatusCode::BAD_REQUEST,
        Json(serde_json::json!({ "error": field })),
    )
}

/// A whole number in `lo..=hi`, or `default` when the parameter is absent.
fn number(
    query: &HashMap<String, String>,
    name: &'static str,
    default: usize,
    lo: usize,
    hi: usize,
) -> Result<usize, (StatusCode, Json<serde_json::Value>)> {
    match query.get(name) {
        None => Ok(default),
        Some(v) => v
            .parse::<usize>()
            .ok()
            .filter(|n| (lo..=hi).contains(n))
            .ok_or_else(|| bad(name)),
    }
}

async fn search_handler(
    State(s): State<SearchState>,
    Query(query): Query<HashMap<String, String>>,
) -> Result<Json<SearchResponse>, (StatusCode, Json<serde_json::Value>)> {
    let q = query.get("q").map(|q| q.trim()).unwrap_or_default();
    if !query_is_acceptable(q) {
        return Err(bad("query"));
    }
    let include_superseded = match query.get("include_superseded").map(String::as_str) {
        None | Some("false") => false,
        Some("true") => true,
        Some(_) => return Err(bad("include_superseded")),
    };
    let params = SearchParams {
        q: q.to_owned(),
        seeds: number(&query, "seeds", 5, 1, 10)?,
        limit: number(&query, "limit", 20, 1, 50)?,
        include_superseded,
    };
    search(&s.db, &params, s.embeddings.as_ref())
        .await
        .map(Json)
        .map_err(|e| {
            tracing::error!("concept search failed: {e}");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(serde_json::json!({ "error": "internal" })),
            )
        })
}

/// `GET /api/concepts/search`, with no embeddings model.
pub fn routes(db: DatabaseConnection) -> Router {
    Router::new()
        .route("/api/concepts/search", get(search_handler))
        .with_state(SearchState {
            db,
            embeddings: Arc::new(NoEmbeddings),
        })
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
