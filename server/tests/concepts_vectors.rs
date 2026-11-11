//! Embeddings end to end against a fake Ollama: vectors stored at index
//! time, a question embedded at query time and fused by RRF, and every way
//! the vector list can be missing (embeddings off, nothing indexed, another
//! model configured, the provider down or slow) degrading to text search
//! within the timeout, saying so, and never failing the request.

#![expect(
    clippy::unwrap_used,
    clippy::indexing_slicing,
    reason = "helper functions in this test file (the fake providers too): a failed unwrap or index is the test failing"
)]

mod common;

use std::sync::Arc;
use std::time::{Duration, Instant};

use axum::http::StatusCode;
use common::{Harness, TestDb};
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::concepts::embed::{EmbedConfig, HttpEmbedder};
use lelastslice_server::concepts::index::index_bundle_with;
use lelastslice_server::concepts::intent::detect;
use lelastslice_server::concepts::retrieve::{
    Policy, Superseded, VectorScorer, VectorStatus, retrieve,
};

/// Keyword groups: a text's vector counts the words of each group it holds,
/// plus a small constant so no vector is zero.
const GROUPS: [&[&str]; 3] = [
    &["housing", "lodging", "lodgings", "apartment"],
    &["zebra", "stripe"],
    &["number", "float"],
];

fn vector_of(text: &str) -> Vec<f32> {
    let lower = text.to_lowercase();
    let words: Vec<&str> = lower.split(|c: char| !c.is_alphanumeric()).collect();
    let mut v: Vec<f32> = GROUPS
        .iter()
        .map(|g| words.iter().filter(|w| g.contains(w)).count() as f32)
        .collect();
    v.push(0.01);
    v
}

/// A fake Ollama `POST /api/embed` on a free port, answering after `delay`.
async fn fake_ollama(delay: Duration) -> String {
    fake_ollama_cut(delay, usize::MAX).await
}

/// [`fake_ollama`], its vectors cut to their first `keep` numbers.
async fn fake_ollama_cut(delay: Duration, keep: usize) -> String {
    let app = axum::Router::new().route(
        "/api/embed",
        axum::routing::post(move |body: axum::body::Bytes| async move {
            tokio::time::sleep(delay).await;
            let req: serde_json::Value = serde_json::from_slice(&body).unwrap();
            let inputs: Vec<String> = req["input"]
                .as_array()
                .unwrap()
                .iter()
                .map(|s| s.as_str().unwrap().to_owned())
                .collect();
            let embeddings: Vec<Vec<f32>> = inputs
                .iter()
                .map(|t| vector_of(t).into_iter().take(keep).collect())
                .collect();
            axum::Json(serde_json::json!({ "model": req["model"], "embeddings": embeddings }))
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    format!("http://{addr}")
}

fn embedder(url: &str, model: &str) -> Arc<HttpEmbedder> {
    let config = EmbedConfig::from_lookup(|k| match k {
        "EMBEDDINGS_URL" => Some(url.to_owned()),
        "EMBEDDINGS_MODEL" => Some(model.to_owned()),
        "EMBEDDINGS_TIMEOUT_MS" => Some("300".to_owned()),
        _ => None,
    })
    .unwrap()
    .unwrap();
    Arc::new(HttpEmbedder::new(config).unwrap())
}

async fn indexed(url: &str) -> TestDb {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    for (id, title, body) in [
        (
            "housing",
            "Housing",
            "Where people live: an apartment in the city.",
        ),
        ("zebra", "Zebra", "An animal with a stripe pattern."),
        (
            "number",
            "Floating point number",
            "A float stores a number.",
        ),
    ] {
        std::fs::write(
            dir.path().join(format!("{id}.md")),
            format!("---\ntype: Concept\ntitle: {title}\n---\n\n{body}\n"),
        )
        .unwrap();
    }
    write_indexes(dir.path()).unwrap();
    let e = embedder(url, "nomic-embed-text:v1.5");
    let r = index_bundle_with(&db.conn, dir.path(), "r", Some(e.as_ref()))
        .await
        .unwrap();
    assert_eq!(r.embedded, 3, "{r:?}");
    db
}

fn policy(q: &str) -> Policy<'static> {
    Policy {
        seeds: 5,
        limit: 20,
        superseded: Superseded::Gist,
        vocabulary: None,
        intent: detect(q),
        today: chrono::NaiveDate::parse_from_str("2026-11-06", "%Y-%m-%d").unwrap(),
    }
}

/// No word in common with any concept: only the vectors can find it.
const PARAPHRASE: &str = "lodgings downtown";

#[tokio::test]
async fn a_paraphrase_with_no_shared_word_is_found_by_its_vector() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let scorer = VectorScorer::new(embedder(&url, "nomic-embed-text:v1.5"));
    let r = retrieve(&db.conn, PARAPHRASE, &policy(PARAPHRASE), &scorer)
        .await
        .unwrap();
    assert_eq!(r.vectors, VectorStatus::Used);
    assert_eq!(r.hits[0].id, "housing");
    assert!(r.confidence.cosine.unwrap() > 0.99, "{:?}", r.confidence);
    assert!(r.confidence.confident);
}

#[tokio::test]
async fn another_configured_model_is_never_compared_with_the_index() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let scorer = VectorScorer::new(embedder(&url, "some-other-model"));
    let r = retrieve(&db.conn, PARAPHRASE, &policy(PARAPHRASE), &scorer)
        .await
        .unwrap();
    assert!(
        matches!(&r.vectors, VectorStatus::Mismatch(why) if why.contains("some-other-model")),
        "{:?}",
        r.vectors
    );
    assert!(r.hits.is_empty() && r.confidence.cosine.is_none());
    // Text search still works.
    let r = retrieve(&db.conn, "zebra", &policy("zebra"), &scorer)
        .await
        .unwrap();
    assert_eq!(r.hits[0].id, "zebra");
}

#[tokio::test]
async fn a_provider_that_is_down_or_slow_degrades_to_text_search_in_time() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let slow = fake_ollama(Duration::from_secs(5)).await;
    for target in ["http://127.0.0.1:9".to_owned(), slow] {
        let scorer = VectorScorer::new(embedder(&target, "nomic-embed-text:v1.5"));
        let started = Instant::now();
        let r = retrieve(&db.conn, "zebra stripe", &policy("zebra stripe"), &scorer)
            .await
            .unwrap();
        assert!(
            started.elapsed() < Duration::from_secs(2),
            "{target}: {:?}",
            started.elapsed()
        );
        assert!(
            matches!(r.vectors, VectorStatus::Unavailable(_)),
            "{target}: {:?}",
            r.vectors
        );
        assert_eq!(r.hits[0].id, "zebra", "{target}");
    }
}

#[tokio::test]
async fn an_index_without_vectors_says_so() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = TestDb::migrated().await;
    let scorer = VectorScorer::new(embedder(&url, "nomic-embed-text:v1.5"));
    let r = retrieve(&db.conn, "zebra", &policy("zebra"), &scorer)
        .await
        .unwrap();
    assert_eq!(r.vectors, VectorStatus::NotIndexed);
}

#[tokio::test]
async fn the_endpoint_answers_200_and_names_the_vector_status_when_the_provider_is_down() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let h = Harness::with_embeddings(
        db,
        Arc::new(VectorScorer::new(embedder(
            "http://127.0.0.1:9",
            "nomic-embed-text:v1.5",
        ))),
    )
    .await;
    let r = h.client().get("/api/concepts/search?q=zebra").await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(r.json()["vectors"], "unavailable");
    assert_eq!(r.json()["results"][0]["id"], "zebra");
}

#[tokio::test]
async fn the_model_profile_sets_the_confidence_bar_and_an_uncalibrated_model_never_confirms() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    // The fake's paraphrase scores about 1.0, so the nomic bar is met.
    let scorer = VectorScorer::new(embedder(&url, "nomic-embed-text:v1.5"));
    let r = retrieve(&db.conn, PARAPHRASE, &policy(PARAPHRASE), &scorer)
        .await
        .unwrap();
    assert!(r.confidence.confident);
    // The same vectors under a bar of 1.01 that nothing can reach.
    let strict = EmbedConfig::from_lookup(|k| match k {
        "EMBEDDINGS_URL" => Some(url.clone()),
        "EMBEDDINGS_CONFIDENT_COSINE" => Some("1".to_owned()),
        _ => None,
    })
    .unwrap()
    .unwrap();
    let mut strict = strict;
    strict.profile.confident_cosine = Some(1.01);
    let r = retrieve(
        &db.conn,
        PARAPHRASE,
        &policy(PARAPHRASE),
        &VectorScorer::new(Arc::new(HttpEmbedder::new(strict).unwrap())),
    )
    .await
    .unwrap();
    assert_eq!(r.hits[0].id, "housing", "the vector still ranks");
    assert!(
        !r.confidence.confident,
        "but does not confirm: {:?}",
        r.confidence
    );
}

#[tokio::test]
async fn a_question_vector_of_another_length_than_the_index_is_a_mismatch() {
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    // Same provider, model and prefixes, but its vectors come back shorter.
    let short = fake_ollama_cut(Duration::ZERO, 2).await;
    let scorer = VectorScorer::new(embedder(&short, "nomic-embed-text:v1.5"));
    let r = retrieve(&db.conn, PARAPHRASE, &policy(PARAPHRASE), &scorer)
        .await
        .unwrap();
    assert!(
        matches!(&r.vectors, VectorStatus::Mismatch(why) if why.contains("2 dimensions")),
        "{:?}",
        r.vectors
    );
    assert!(r.hits.is_empty());
}

#[tokio::test]
async fn the_scorer_returns_at_most_the_limit_it_is_asked_for() {
    use lelastslice_server::concepts::retrieve::EmbeddingScorer as _;
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let scorer = VectorScorer::new(embedder(&url, "nomic-embed-text:v1.5"));
    let r = scorer.rank(&db.conn, PARAPHRASE, 1).await.unwrap();
    assert_eq!(r.hits.len(), 1);
    assert_eq!(r.hits[0].0, "housing");
    assert_eq!(
        scorer
            .rank(&db.conn, PARAPHRASE, 50)
            .await
            .unwrap()
            .hits
            .len(),
        3
    );
}

/// A fake Ollama like [`fake_ollama`] that counts the requests it serves.
async fn counting_ollama(delay: Duration) -> (String, Arc<std::sync::atomic::AtomicUsize>) {
    let calls = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let seen = calls.clone();
    let app = axum::Router::new().route(
        "/api/embed",
        axum::routing::post(move |body: axum::body::Bytes| {
            let seen = seen.clone();
            async move {
                seen.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                tokio::time::sleep(delay).await;
                let req: serde_json::Value = serde_json::from_slice(&body).unwrap();
                let embeddings: Vec<Vec<f32>> = req["input"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .map(|t| vector_of(t.as_str().unwrap()))
                    .collect();
                axum::Json(serde_json::json!({ "embeddings": embeddings }))
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    (format!("http://{addr}"), calls)
}

#[tokio::test]
async fn a_repeated_question_is_embedded_once_and_the_cache_is_bounded() {
    use lelastslice_server::concepts::retrieve::EmbeddingScorer as _;
    use std::sync::atomic::Ordering;
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let (counted, calls) = counting_ollama(Duration::ZERO).await;
    let scorer = VectorScorer::with_limits(embedder(&counted, "nomic-embed-text:v1.5"), 2, 4);
    scorer.rank(&db.conn, "zebra stripes", 5).await.unwrap();
    // The same question with spaces around it: from the cache.
    let again = scorer
        .rank(&db.conn, "  zebra stripes \n", 5)
        .await
        .unwrap();
    assert_eq!(again.status, VectorStatus::Used);
    assert_eq!(calls.load(Ordering::SeqCst), 1);
    // Two more questions push the first out of a cache of two.
    scorer.rank(&db.conn, "housing", 5).await.unwrap();
    scorer.rank(&db.conn, "float", 5).await.unwrap();
    scorer.rank(&db.conn, "zebra stripes", 5).await.unwrap();
    assert_eq!(calls.load(Ordering::SeqCst), 4);
}

#[tokio::test]
async fn questions_that_differ_only_in_notation_or_case_are_not_one_cache_entry() {
    use lelastslice_server::concepts::retrieve::EmbeddingScorer as _;
    use std::sync::atomic::Ordering;
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let (counted, calls) = counting_ollama(Duration::ZERO).await;
    let scorer = VectorScorer::with_limits(embedder(&counted, "nomic-embed-text:v1.5"), 16, 4);
    // Maths notation carries meaning: nomic gives these pairs different
    // vectors (cosines 0.914 and 0.983), so each needs its own.
    for q in ["log(a*b)", "log a b", "e^-x", "e^x", "Zebra", "zebra"] {
        scorer.rank(&db.conn, q, 5).await.unwrap();
    }
    assert_eq!(calls.load(Ordering::SeqCst), 6);
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn past_the_cap_on_provider_calls_a_question_runs_on_text_at_once() {
    use lelastslice_server::concepts::retrieve::EmbeddingScorer as _;
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let (slow, _) = counting_ollama(Duration::from_millis(800)).await;
    let config = EmbedConfig::from_lookup(|k| match k {
        "EMBEDDINGS_URL" => Some(slow.clone()),
        _ => None,
    })
    .unwrap()
    .unwrap();
    let scorer = Arc::new(VectorScorer::with_limits(
        Arc::new(HttpEmbedder::new(config).unwrap()),
        16,
        1,
    ));
    let (a, b) = (scorer.clone(), scorer.clone());
    let (ca, cb) = (db.conn.clone(), db.conn.clone());
    let first = tokio::spawn(async move { a.rank(&ca, "zebra", 5).await.unwrap() });
    tokio::time::sleep(Duration::from_millis(100)).await;
    let started = Instant::now();
    let second = b.rank(&cb, "housing", 5).await.unwrap();
    assert!(
        started.elapsed() < Duration::from_millis(300),
        "no queueing: {:?}",
        started.elapsed()
    );
    assert!(
        matches!(&second.status, VectorStatus::Unavailable(why) if why.contains("busy")),
        "{:?}",
        second.status
    );
    assert_eq!(first.await.unwrap().status, VectorStatus::Used);
}

#[tokio::test]
async fn the_endpoint_limits_each_client_and_says_when_to_retry() {
    use lelastslice_server::concepts::search::{SEARCH_BURST, SEARCH_PER_MINUTE};
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    let h = Harness::with_embeddings(
        db,
        Arc::new(VectorScorer::new(embedder(&url, "nomic-embed-text:v1.5"))),
    )
    .await;
    let mut a = h.client_from("198.51.100.7");
    // The limiter gives a token back every second, so a burst that takes a
    // while to answer is limited later than the twenty first request.
    let (admitted, limited) = a
        .until_limited(
            "/api/concepts/search?q=zebra",
            SEARCH_BURST,
            common::per_minute_refill(SEARCH_PER_MINUTE),
            Duration::ZERO,
        )
        .await;
    assert!(
        admitted.iter().all(|s| *s == StatusCode::OK),
        "{admitted:?}"
    );
    assert_eq!(limited.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(limited.json()["error"], "rate");
    let retry: u64 = limited.headers["retry-after"]
        .to_str()
        .unwrap()
        .parse()
        .unwrap();
    assert!(retry >= 1, "{retry}");
    // Another client is not held back.
    assert_eq!(
        h.client_from("198.51.100.8")
            .get("/api/concepts/search?q=zebra")
            .await
            .status,
        StatusCode::OK
    );
}

/// A fake provider that counts requests and answers `status` with an empty
/// body after `delay`.
async fn counting_failure(
    status: u16,
    delay: Duration,
) -> (String, Arc<std::sync::atomic::AtomicUsize>) {
    let calls = Arc::new(std::sync::atomic::AtomicUsize::new(0));
    let seen = calls.clone();
    let app = axum::Router::new().route(
        "/api/embed",
        axum::routing::post(move || {
            let seen = seen.clone();
            async move {
                seen.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
                tokio::time::sleep(delay).await;
                StatusCode::from_u16(status).unwrap()
            }
        }),
    );
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
    (format!("http://{addr}"), calls)
}

#[tokio::test]
async fn a_failed_or_timed_out_call_gives_its_slot_back() {
    use lelastslice_server::concepts::retrieve::EmbeddingScorer as _;
    use std::sync::atomic::Ordering;
    let url = fake_ollama(Duration::ZERO).await;
    let db = indexed(&url).await;
    for (status, delay) in [(500, Duration::ZERO), (200, Duration::from_secs(5))] {
        let (target, calls) = counting_failure(status, delay).await;
        // Four slots, timeout 300 ms (see `embedder`).
        let scorer = VectorScorer::with_limits(embedder(&target, "nomic-embed-text:v1.5"), 0, 4);
        for i in 0..4 {
            let r = scorer
                .rank(&db.conn, &format!("question {i}"), 5)
                .await
                .unwrap();
            assert!(
                matches!(r.status, VectorStatus::Unavailable(_)),
                "{status}: {:?}",
                r.status
            );
        }
        // Were the slots kept, this one would be refused as busy without a call.
        let fifth = scorer.rank(&db.conn, "question 5", 5).await.unwrap();
        assert!(
            matches!(&fifth.status, VectorStatus::Unavailable(why) if !why.contains("busy")),
            "{status}: {:?}",
            fifth.status
        );
        assert_eq!(
            calls.load(Ordering::SeqCst),
            5,
            "{status}: the fifth call reached the provider"
        );
    }
}
