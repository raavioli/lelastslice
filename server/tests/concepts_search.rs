//! Retrieval: seeds from full text and exact title, 2 hop expansion over
//! resolved links, trust tier and status weighting, citations on every
//! result, and the HTTP endpoint around it.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::path::Path;
use std::time::Duration;

use axum::http::StatusCode;
use common::{Harness, TestDb};
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::concepts::index::index_bundle;
use lelastslice_server::concepts::retrieve::Scored;
use lelastslice_server::concepts::search::{
    EmbeddingScorer, NoEmbeddings, SearchParams, SearchResponse, search,
};
use sea_orm::{ConnectionTrait as _, DatabaseConnection};

/// One concept file. `extra` is more frontmatter lines.
struct C {
    id: &'static str,
    title: &'static str,
    body: &'static str,
    extra: String,
}

fn c(id: &'static str, title: &'static str, body: &'static str) -> C {
    C {
        id,
        title,
        body,
        extra: String::new(),
    }
}

fn with(mut c: C, extra: impl Into<String>) -> C {
    c.extra = extra.into();
    c
}

fn needs(to: &str) -> String {
    format!("relations:\n  - {{ predicate: needs, object: /{to}.md }}\n")
}

async fn indexed(concepts: &[C]) -> TestDb {
    let db = TestDb::migrated().await;
    index(&db.conn, concepts).await;
    db
}

async fn index(conn: &DatabaseConnection, concepts: &[C]) {
    let dir = common::bundle_dir();
    for k in concepts {
        let text = format!(
            "---\ntype: Concept\ntitle: {}\n{}---\n\n{}\n",
            k.title, k.extra, k.body
        );
        let path = dir.path().join(format!("{}.md", k.id));
        std::fs::write(path, text).unwrap();
    }
    write_indexes(dir.path()).unwrap();
    index_bundle(conn, Path::new(dir.path()), "rev1")
        .await
        .unwrap();
}

fn params(q: &str) -> SearchParams {
    SearchParams {
        q: q.to_owned(),
        seeds: 5,
        limit: 50,
        include_superseded: false,
    }
}

async fn run(db: &TestDb, p: &SearchParams) -> SearchResponse {
    search(&db.conn, p, &NoEmbeddings).await.unwrap()
}

fn ids(r: &SearchResponse) -> Vec<&str> {
    r.results.iter().map(|x| x.id.as_str()).collect()
}

#[tokio::test]
async fn full_text_finds_a_concept_by_a_word_in_its_body() {
    let db = indexed(&[
        c("softmax", "Softmax", "Turns scores into probabilities."),
        c("tensor", "Tensor", "A grid of numbers."),
    ])
    .await;
    let r = run(&db, &params("probability")).await;
    assert_eq!(ids(&r), ["softmax"]);
    assert_eq!(r.results[0].hop, 0);
    assert!(r.results[0].via.is_none());
    assert_eq!(r.bundle_rev.as_deref(), Some("rev1"));
    assert!(r.results[0].body.contains("probabilities"));
}

#[tokio::test]
async fn a_natural_question_with_extra_words_still_finds_the_concept() {
    let db = indexed(&[
        c(
            "dot-product",
            "Dot product",
            "Sum of products of entries of two vectors.",
        ),
        c("tensor", "Tensor", "A grid of numbers."),
    ])
    .await;
    // The title is not in the question, and words like "quickly" are in no
    // concept: only an OR over the words can find it.
    let r = run(
        &db,
        &params("how do I quickly compute the sum of products of two vectors"),
    )
    .await;
    assert_eq!(ids(&r).first().copied(), Some("dot-product"));
}

#[tokio::test]
async fn a_query_of_stop_words_or_nothing_returns_nothing() {
    let db = indexed(&[c("a", "Alpha", "The first letter.")]).await;
    assert!(run(&db, &params("the")).await.results.is_empty());
    assert!(run(&db, &params("   ")).await.results.is_empty());
}

#[tokio::test]
async fn an_exact_title_beats_a_page_that_merely_mentions_the_words() {
    // "Learning rate" repeats the query words many times; "Gradient descent"
    // is the page the question is about.
    let db = indexed(&[
        c(
            "learning-rate",
            "Learning rate",
            "gradient descent explained gradient descent explained gradient descent explained \
             gradient descent explained gradient descent explained gradient descent explained",
        ),
        c("gradient-descent", "Gradient descent", "Walks downhill."),
    ])
    .await;
    let mut p = params("Gradient descent explained");
    p.seeds = 2;
    let r = run(&db, &p).await;
    assert_eq!(ids(&r)[0], "gradient-descent", "{:?}", ids(&r));
}

#[tokio::test]
async fn expansion_stops_at_two_hops() {
    // a needs b, b needs c, c needs d, d needs e. Only a matches the query.
    let db = indexed(&[
        with(
            c("a", "Alpha", "zebra"),
            "relations:\n  - { predicate: needs, object: /b.md }\n",
        ),
        with(
            c("b", "Bravo", "x"),
            "relations:\n  - { predicate: needs, object: /c.md }\n",
        ),
        with(
            c("c", "Charlie", "x"),
            "relations:\n  - { predicate: needs, object: /d.md }\n",
        ),
        with(
            c("d", "Delta", "x"),
            "relations:\n  - { predicate: needs, object: /e.md }\n",
        ),
        c("e", "Echo", "x"),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    let got: Vec<(&str, u32)> = r.results.iter().map(|x| (x.id.as_str(), x.hop)).collect();
    assert_eq!(got, [("a", 0), ("b", 1), ("c", 2)]);
}

#[tokio::test]
async fn scores_decay_with_each_hop() {
    let db = indexed(&[
        with(
            c("a", "Alpha", "zebra"),
            "relations:\n  - { predicate: needs, object: /b.md }\n",
        ),
        with(
            c("b", "Bravo", "x"),
            "relations:\n  - { predicate: needs, object: /c.md }\n",
        ),
        c("c", "Charlie", "x"),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    let s: Vec<f64> = r.results.iter().map(|x| x.score).collect();
    assert!((s[1] / s[0] - 0.5).abs() < 1e-9, "{s:?}");
    assert!((s[2] / s[0] - 0.25).abs() < 1e-9, "{s:?}");
}

#[tokio::test]
async fn expansion_follows_links_in_both_directions_and_says_which() {
    // Only b matches. a needs b (a links in), b needs c (b links out).
    let db = indexed(&[
        with(
            c("a", "Alpha", "x"),
            "relations:\n  - { predicate: needs, object: /b.md }\n",
        ),
        with(
            c("b", "Bravo", "zebra"),
            "relations:\n  - { predicate: needs, object: /c.md }\n",
        ),
        c("c", "Charlie", "x"),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    let a = r.results.iter().find(|x| x.id == "a").unwrap();
    let cc = r.results.iter().find(|x| x.id == "c").unwrap();
    let via_a = a.via.as_ref().unwrap();
    assert_eq!(
        (
            via_a.from.as_str(),
            via_a.predicate.as_str(),
            via_a.direction
        ),
        ("b", "needs", "in")
    );
    let via_c = cc.via.as_ref().unwrap();
    assert_eq!(
        (
            via_c.from.as_str(),
            via_c.predicate.as_str(),
            via_c.direction
        ),
        ("b", "needs", "out")
    );
}

#[tokio::test]
async fn an_unresolved_link_is_never_followed() {
    let db = indexed(&[
        with(
            c("a", "Alpha", "zebra"),
            "relations:\n  - { predicate: needs, object: /ghost.md }\n",
        ),
        c("z", "Zulu", "x"),
    ])
    .await;
    // Make a stored link point at a real concept but stay unresolved, as it
    // would be if the target were written after the last index run.
    db.conn
        .execute_unprepared("UPDATE concept_link SET to_id = 'z', resolved = false")
        .await
        .unwrap();
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["a"]);
}

#[tokio::test]
async fn a_higher_trust_tier_ranks_above_a_lower_one_on_equal_text() {
    // Ids sort the other way round, so a tie would put "a-low" first.
    let db = indexed(&[
        with(
            c("a-low", "Same words", "zebra"),
            "trust_tier: unverified\n",
        ),
        with(
            c("b-mid", "Same words", "zebra"),
            "trust_tier: machine-confirmed\nverified: { by: \"agent/check\", at: \"2026-11-05\" }\n",
        ),
        with(
            c("c-high", "Same words", "zebra"),
            "trust_tier: human-reviewed\nverified: { by: \"human:reviewer\", at: \"2026-11-05\" }\n",
        ),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["c-high", "b-mid", "a-low"]);
}

#[tokio::test]
async fn a_stale_concept_is_demoted_and_says_why() {
    let db = indexed(&[
        with(
            c("a-stale", "Same words", "zebra"),
            "status: stale\nstale_reason: the source moved\n",
        ),
        c("b-current", "Same words", "zebra"),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["b-current", "a-stale"]);
    assert_eq!(r.results[1].status, "stale");
    assert_eq!(
        r.results[1].stale_reason.as_deref(),
        Some("the source moved")
    );
    assert_eq!(r.results[0].stale_reason, None);
}

fn old_and_new() -> Vec<C> {
    vec![
        with(
            c("old", "Zebra", "zebra zebra zebra zebra"),
            "status: superseded\nsuperseded_by: new\n",
        ),
        c("new", "Newer", "zebra"),
    ]
}

#[tokio::test]
async fn a_superseded_concept_is_left_out_by_default() {
    let db = indexed(&old_and_new()).await;
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["new"]);
}

#[tokio::test]
async fn expansion_does_not_walk_through_a_superseded_concept() {
    let db = indexed(&[
        with(c("a", "Alpha", "zebra"), "relations:\n  - { predicate: needs, object: /old.md }\n"),
        with(
            c("old", "Old", "x"),
            "status: superseded\nsuperseded_by: new\nrelations:\n  - { predicate: needs, object: /c.md }\n",
        ),
        c("new", "New", "x"),
        c("c", "Charlie", "x"),
    ])
    .await;
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["a"]);
}

#[tokio::test]
async fn superseded_concepts_come_last_when_asked_for_and_name_their_successor() {
    // "old" matches the query far better than "new" does, yet comes after it.
    let db = indexed(&old_and_new()).await;
    let mut p = params("zebra");
    p.include_superseded = true;
    let r = run(&db, &p).await;
    assert_eq!(ids(&r), ["new", "old"]);
    assert_eq!(r.results[1].status, "superseded");
    assert_eq!(r.results[1].superseded_by.as_deref(), Some("new"));
}

#[tokio::test]
async fn every_result_carries_its_citations_and_episodes() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    std::fs::write(
        dir.path().join("cited.md"),
        "---\ntype: Concept\ntitle: Cited\nrelations:\n  - { predicate: needs, object: /plain.md }\n\
         episodes:\n  - { course: essential-maths, episode: \"3.1\" }\n---\n\nzebra\n\n\
         # Citations\n\n[1] [A book](https://example.org/book)\n[2] [A page](https://example.org/page)\n",
    )
    .unwrap();
    std::fs::write(
        dir.path().join("plain.md"),
        "---\ntype: Concept\ntitle: Plain\n---\n\nx\n",
    )
    .unwrap();
    write_indexes(dir.path()).unwrap();
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    let r = run(&db, &params("zebra")).await;
    assert_eq!(ids(&r), ["cited", "plain"]);
    let cited = &r.results[0];
    assert_eq!(cited.citations.len(), 2);
    assert_eq!(cited.citations[0].n, 1);
    assert_eq!(cited.citations[1].url, "https://example.org/page");
    assert_eq!(cited.episodes.len(), 1);
    assert_eq!(cited.episodes[0].episode, "3.1");
    // An expanded result has the field too, empty.
    assert!(r.results[1].citations.is_empty());
    let json = serde_json::to_value(&r).unwrap();
    assert_eq!(json["results"][1]["citations"], serde_json::json!([]));
}

#[tokio::test]
async fn seeds_and_limit_are_respected() {
    let db = indexed(&[
        with(
            c("a", "Alpha", "zebra"),
            "relations:\n  - { predicate: needs, object: /d.md }\n",
        ),
        c("b", "Bravo", "zebra"),
        c("c", "Charlie", "zebra"),
        c("d", "Delta", "x"),
    ])
    .await;
    let mut p = params("zebra");
    p.seeds = 2;
    let r = run(&db, &p).await;
    let seeds = r.results.iter().filter(|x| x.hop == 0).count();
    assert_eq!(seeds, 2);
    p.seeds = 5;
    p.limit = 2;
    assert_eq!(run(&db, &p).await.results.len(), 2);
}

struct Fake(Vec<&'static str>);

impl EmbeddingScorer for Fake {
    fn rank<'a>(
        &'a self,
        _db: &'a DatabaseConnection,
        _query: &'a str,
        _limit: usize,
    ) -> Scored<'a> {
        let hits = self.0.iter().map(|id| (id.to_string(), 0.9)).collect();
        Box::pin(async move {
            Ok(lelastslice_server::concepts::retrieve::Ranked {
                hits,
                status: lelastslice_server::concepts::retrieve::VectorStatus::Used,
                confident_at: Some(0.65),
            })
        })
    }
}

#[tokio::test]
async fn the_embedding_seam_can_add_a_seed_with_no_word_in_common() {
    let db = indexed(&[
        c("softmax", "Softmax", "zebra"),
        c("logit", "Logit", "A raw score, no shared words."),
    ])
    .await;
    let with_fake = search(&db.conn, &params("zebra"), &Fake(vec!["logit"]))
        .await
        .unwrap();
    assert_eq!(ids(&with_fake).len(), 2);
    assert!(with_fake.results.iter().all(|x| x.hop == 0));
    let without = run(&db, &params("zebra")).await;
    assert_eq!(ids(&without), ["softmax"]);
}

#[tokio::test]
async fn the_embedding_seam_cannot_resurrect_a_superseded_concept() {
    let db = indexed(&old_and_new()).await;
    let r = search(&db.conn, &params("zebra"), &Fake(vec!["old"]))
        .await
        .unwrap();
    assert_eq!(ids(&r), ["new"]);
}

// The HTTP side.

async fn get(h: &Harness, uri: &str) -> common::Resp {
    h.client().get(uri).await
}

#[tokio::test]
async fn the_endpoint_returns_results_without_signing_in() {
    let h = Harness::new().await;
    index(
        &h.db.conn,
        &[
            c("softmax", "Softmax", "Turns scores into probabilities."),
            with(c("logit", "Logit", "A raw score."), needs("softmax")),
        ],
    )
    .await;
    let r = get(&h, "/api/concepts/search?q=probabilities").await;
    assert_eq!(r.status, StatusCode::OK);
    let j = r.json();
    assert_eq!(j["query"], "probabilities");
    assert_eq!(j["bundle_rev"], "rev1");
    assert_eq!(j["results"][0]["id"], "softmax");
    assert_eq!(j["results"][0]["type"], "Concept");
    assert_eq!(j["results"][0]["hop"], 0);
    assert_eq!(j["results"][0]["via"], serde_json::Value::Null);
    assert_eq!(j["results"][0]["citations"], serde_json::json!([]));
    assert_eq!(j["results"][1]["id"], "logit");
    assert_eq!(j["results"][1]["via"]["direction"], "in");
}

#[tokio::test]
async fn the_endpoint_refuses_bad_inputs() {
    let h = Harness::new().await;
    for (uri, error) in [
        ("/api/concepts/search", "query"),
        ("/api/concepts/search?q=", "query"),
        ("/api/concepts/search?q=%20%20", "query"),
        ("/api/concepts/search?q=a%00b", "query"),
        ("/api/concepts/search?q=%00", "query"),
        ("/api/concepts/search?q=a&seeds=0", "seeds"),
        ("/api/concepts/search?q=a&seeds=11", "seeds"),
        ("/api/concepts/search?q=a&seeds=x", "seeds"),
        ("/api/concepts/search?q=a&limit=0", "limit"),
        ("/api/concepts/search?q=a&limit=51", "limit"),
        (
            "/api/concepts/search?q=a&include_superseded=maybe",
            "include_superseded",
        ),
    ] {
        let r = get(&h, uri).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{uri}");
        assert_eq!(r.json(), serde_json::json!({ "error": error }), "{uri}");
    }
    // The same endpoint with good inputs works, so the refusals above were
    // the validation and not a missing route.
    let ok = get(&h, "/api/concepts/search?q=a&seeds=10&limit=50").await;
    assert_eq!(ok.status, StatusCode::OK);
}

#[tokio::test]
async fn a_query_over_the_length_cap_is_refused_and_one_at_the_cap_is_not() {
    let h = Harness::new().await;
    let at_cap = "a".repeat(500);
    let ok = get(&h, &format!("/api/concepts/search?q={at_cap}")).await;
    assert_eq!(ok.status, StatusCode::OK);
    // 60 000 is near the longest URI the http crate builds.
    for len in [501, 60_000] {
        let long = "word+".repeat(len / 5 + 1);
        let r = get(&h, &format!("/api/concepts/search?q={long}")).await;
        assert_eq!(r.status, StatusCode::BAD_REQUEST, "{len}");
        assert_eq!(r.json(), serde_json::json!({ "error": "query" }), "{len}");
    }
}

#[tokio::test]
async fn the_search_function_itself_survives_a_nul_or_a_huge_query() {
    let db = indexed(&[c("a", "Alpha", "zebra")]).await;
    for q in ["zebra\0".to_owned(), "zebra ".repeat(20_000)] {
        let r = search(&db.conn, &params(&q), &NoEmbeddings).await.unwrap();
        assert!(r.results.is_empty());
    }
}

#[tokio::test]
async fn search_operators_are_not_supported_so_a_minus_does_not_invert_the_query() {
    let db = indexed(&[
        c("dot", "Dot", "dot"),
        c("matrix", "Matrix", "matrix"),
        c("tensor", "Tensor", "a grid"),
    ])
    .await;
    // "-matrix" is read as the word matrix: it never selects the concepts
    // that lack it, which is what a negated OR query does.
    let r = run(&db, &params("dot -matrix")).await;
    let mut got = ids(&r);
    got.sort();
    assert_eq!(got, ["dot", "matrix"]);
    let plain = run(&db, &params("dot matrix")).await;
    assert_eq!(ids(&r), ids(&plain));
    // Quotes and OR are plain punctuation and words too.
    let r = run(&db, &params("\"dot\" or !matrix & (tensor:*)")).await;
    let mut got = ids(&r);
    got.sort();
    assert_eq!(got, ["dot", "matrix", "tensor"]);
}

#[tokio::test]
async fn the_endpoint_honours_include_superseded() {
    let h = Harness::new().await;
    index(&h.db.conn, &old_and_new()).await;
    let r = get(&h, "/api/concepts/search?q=zebra").await;
    assert_eq!(r.json()["results"].as_array().unwrap().len(), 1);
    let r = get(&h, "/api/concepts/search?q=zebra&include_superseded=true").await;
    assert_eq!(r.json()["results"].as_array().unwrap().len(), 2);
}

#[tokio::test]
async fn the_endpoint_is_read_only() {
    let h = Harness::new().await;
    let mut c = h.client();
    let r = c
        .post_json("/api/concepts/search", serde_json::json!({ "q": "x" }))
        .await;
    assert_eq!(r.status, StatusCode::METHOD_NOT_ALLOWED);
}

#[tokio::test]
async fn an_empty_index_answers_with_no_results_and_no_revision() {
    let h = Harness::new().await;
    let r = get(&h, "/api/concepts/search?q=anything").await;
    assert_eq!(r.status, StatusCode::OK);
    assert_eq!(
        r.json(),
        serde_json::json!({ "query": "anything", "bundle_rev": null, "vectors": "off", "results": [] })
    );
}

#[tokio::test]
async fn clients_behind_the_trusted_proxy_get_their_own_search_limit_and_a_forger_does_not() {
    use axum::body::Body;
    use axum::http::Request;
    use lelastslice_server::concepts::search::{SEARCH_BURST, SEARCH_PER_MINUTE};
    let mut config = common::test_config();
    config.trusted_proxies = lelastslice_server::auth::proxy::parse_list("172.30.81.10").unwrap();
    let h = Harness::with_config(config).await;
    let search = |xff: &str| {
        Request::get("/api/concepts/search?q=zebra")
            .header("x-forwarded-for", xff)
            .body(Body::empty())
            .unwrap()
    };
    let refill = common::per_minute_refill(SEARCH_PER_MINUTE);
    // Two learners through the proxy: separate buckets. Each is limited once
    // its burst is spent; a slow run may be given a token back on the way.
    let mut proxy = h.client_from("172.30.81.10");
    let (admitted, limited) = proxy
        .until_limited_with(
            |_| search("198.51.100.7"),
            SEARCH_BURST,
            refill,
            Duration::ZERO,
        )
        .await;
    assert!(
        admitted.iter().all(|s| *s == StatusCode::OK),
        "{admitted:?}"
    );
    assert_eq!(limited.status, StatusCode::TOO_MANY_REQUESTS);
    assert_eq!(
        proxy.send(search("198.51.100.8")).await.status,
        StatusCode::OK
    );
    // A direct caller forging a fresh address each time is one client.
    let mut direct = h.client_from("192.0.2.66");
    let (admitted, limited) = direct
        .until_limited_with(
            |i| search(&format!("10.0.0.{i}")),
            SEARCH_BURST,
            refill,
            Duration::ZERO,
        )
        .await;
    assert!(
        admitted.iter().all(|s| *s == StatusCode::OK),
        "{admitted:?}"
    );
    assert_eq!(limited.status, StatusCode::TOO_MANY_REQUESTS);
}
