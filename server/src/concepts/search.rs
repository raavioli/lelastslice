//! The search endpoint: the retrieval pipeline of `retrieve` under the
//! endpoint's documented policy (every predicate weighs 1; superseded
//! concepts dropped, or listed last when asked for), with each result's
//! citations and episodes attached. Read only. Spec:
//! docs/specs/knowledge-graph.md, Retrieval.

use std::collections::HashMap;
use std::sync::Arc;

use axum::extract::{Query, State};
use axum::http::StatusCode;
use axum::routing::get;
use axum::{Json, Router};
use sea_orm::{ConnectionTrait as _, DatabaseConnection, DbErr, FromQueryResult};
use serde::Serialize;

use super::intent::Intent;
pub use super::retrieve::{
    EmbeddingScorer, HOP_DECAY, MAX_HOPS, MAX_QUERY_CHARS, NoEmbeddings, RRF_K, STALE_FACTOR, Via,
    fuse, query_is_acceptable, title_in_query,
};
use super::retrieve::{Policy, Superseded, placeholders, retrieve, stmt, strings};

/// Searches a client may make in a burst before the per minute rate applies.
pub const SEARCH_BURST: u32 = 20;
/// Searches a client may make per minute, after the burst.
pub const SEARCH_PER_MINUTE: u32 = 60;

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
    /// Whether vector search took part: `used`, `off`, `not_indexed`,
    /// `mismatch` or `unavailable`. Results come either way.
    pub vectors: &'static str,
    /// Seeds and neighbours together, best score first; superseded concepts
    /// last, ties by id.
    pub results: Vec<SearchResult>,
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
        vectors: "off",
        results: Vec::new(),
    };
    if !query_is_acceptable(q) {
        return Ok(response);
    }
    // The endpoint's documented policy: every predicate weighs the same, and
    // superseded concepts are dropped, or listed last when asked for.
    let policy = Policy {
        seeds: params.seeds,
        limit: params.limit,
        superseded: if params.include_superseded {
            Superseded::Last
        } else {
            Superseded::Drop
        },
        vocabulary: None,
        intent: Intent::General,
        today: chrono::Utc::now().date_naive(),
    };
    let found = retrieve(db, q, &policy, embeddings).await?;
    response.vectors = found.vectors.name();
    let ranked = found.hits;

    // Citations and episodes for exactly the concepts returned.
    let ids: Vec<&str> = ranked.iter().map(|h| h.id.as_str()).collect();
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
        .map(|h| SearchResult {
            citations: citations.remove(&h.id).unwrap_or_default(),
            episodes: episodes.remove(&h.id).unwrap_or_default(),
            id: h.id,
            title: h.title,
            kind: h.kind,
            trust_tier: h.trust_tier,
            status: h.status,
            stale_reason: h.stale_reason,
            superseded_by: h.superseded_by,
            hop: h.hop,
            score: h.score,
            via: h.via,
            body: h.body,
        })
        .collect();
    Ok(response)
}

#[derive(Clone)]
struct SearchState {
    db: DatabaseConnection,
    embeddings: Arc<dyn EmbeddingScorer>,
    /// The client address rule (and `TRUSTED_PROXIES`) of sign in.
    auth: crate::auth::Auth,
    limiter: Arc<governor::DefaultKeyedRateLimiter<std::net::IpAddr>>,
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
    parts: axum::http::request::Parts,
    Query(query): Query<HashMap<String, String>>,
) -> axum::response::Response {
    use axum::response::IntoResponse as _;
    use governor::clock::Clock as _;
    // Every search may cost a provider call, so each client is limited, as
    // magic links are; the client is keyed by the same address rule.
    let peer = parts
        .extensions
        .get::<axum::extract::ConnectInfo<std::net::SocketAddr>>()
        .map(|c| c.0);
    let ip = crate::auth::client_ip(&s.auth, &parts.headers, peer);
    if let Err(not_until) = s.limiter.check_key(&ip) {
        let wait = not_until.wait_time_from(governor::clock::DefaultClock::default().now());
        let secs = wait.as_secs_f64().ceil().max(1.0);
        return (
            StatusCode::TOO_MANY_REQUESTS,
            [("retry-after", format!("{secs:.0}"))],
            Json(serde_json::json!({ "error": "rate" })),
        )
            .into_response();
    }
    match search_inner(&s, &query).await {
        Ok(r) => r.into_response(),
        Err(e) => e.into_response(),
    }
}

async fn search_inner(
    s: &SearchState,
    query: &HashMap<String, String>,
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
        seeds: number(query, "seeds", 5, 1, 10)?,
        limit: number(query, "limit", 20, 1, 50)?,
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
pub fn routes(db: DatabaseConnection, auth: crate::auth::Auth) -> Router {
    routes_with(db, Arc::new(NoEmbeddings), auth)
}

/// `GET /api/concepts/search`, with `embeddings` scoring the vector list,
/// limited per client to [`SEARCH_PER_MINUTE`] after a burst of
/// [`SEARCH_BURST`].
pub fn routes_with(
    db: DatabaseConnection,
    embeddings: Arc<dyn EmbeddingScorer>,
    auth: crate::auth::Auth,
) -> Router {
    let per_minute =
        std::num::NonZeroU32::new(SEARCH_PER_MINUTE).unwrap_or(std::num::NonZeroU32::MIN);
    let burst = std::num::NonZeroU32::new(SEARCH_BURST).unwrap_or(std::num::NonZeroU32::MIN);
    let limiter = Arc::new(governor::RateLimiter::keyed(
        governor::Quota::per_minute(per_minute).allow_burst(burst),
    ));
    // Forget clients that have fully recovered, on the ten minute beat of the
    // sync and sign in limiters; the task ends once the router is dropped.
    if let Ok(rt) = tokio::runtime::Handle::try_current() {
        let weak = Arc::downgrade(&limiter);
        rt.spawn(async move {
            let mut tick = tokio::time::interval(std::time::Duration::from_secs(600));
            loop {
                tick.tick().await;
                let Some(l) = weak.upgrade() else { break };
                l.retain_recent();
                l.shrink_to_fit();
            }
        });
    }
    Router::new()
        .route("/api/concepts/search", get(search_handler))
        .with_state(SearchState {
            db,
            embeddings,
            auth,
            limiter,
        })
}
