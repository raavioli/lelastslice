//! The retrieval core under the gist's policy (docs/specs/knowledge-graph.md,
//! Retrieval for a model): predicate weights by question intent, the
//! `stale_after` date, superseded concepts resolved to their successor or
//! discounted on a hop, and the confidence gate (exact title, word coverage,
//! vector cosine through the embeddings seam).

#![expect(
    clippy::unwrap_used,
    clippy::panic,
    reason = "helper functions in this test file: a failed unwrap, index or lookup is the test failing"
)]

mod common;

use common::TestDb;
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::concepts::index::index_bundle;
use lelastslice_server::concepts::intent::{Intent, detect};
use lelastslice_server::concepts::retrieve::{
    EmbeddingScorer, NoEmbeddings, Policy, Retrieval, SUPERSEDED_FACTOR, Scored, Superseded,
    load_vocabulary, retrieve,
};
use lelastslice_server::concepts::vocabulary::Vocabulary;
use sea_orm::DatabaseConnection;

/// Index `files` (path, frontmatter lines after type and title, title, body).
async fn indexed(files: &[(&str, &str, &str, &str)]) -> TestDb {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    for (id, extra, title, body) in files {
        let text = format!("---\ntype: Concept\ntitle: {title}\n{extra}---\n\n{body}\n");
        std::fs::write(dir.path().join(format!("{id}.md")), text).unwrap();
    }
    write_indexes(dir.path()).unwrap();
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    db
}

fn day(s: &str) -> chrono::NaiveDate {
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").unwrap()
}

fn policy<'a>(vocabulary: Option<&'a Vocabulary>, q: &str) -> Policy<'a> {
    Policy {
        seeds: 5,
        limit: 50,
        superseded: Superseded::Gist,
        vocabulary,
        intent: detect(q),
        today: day("2026-11-06"),
    }
}

async fn run(db: &DatabaseConnection, p: &Policy<'_>, q: &str) -> Retrieval {
    retrieve(db, q, p, &NoEmbeddings).await.unwrap()
}

fn score(r: &Retrieval, id: &str) -> f64 {
    r.hits
        .iter()
        .find(|h| h.id == id)
        .unwrap_or_else(|| {
            panic!(
                "{id} not in {:?}",
                r.hits.iter().map(|h| &h.id).collect::<Vec<_>>()
            )
        })
        .score
}

const NEEDS_EXP: &str = "relations:\n  - { predicate: needs, object: /exponential.md }\n";
const NEEDS_SOFTMAX: &str = "relations:\n  - { predicate: needs, object: /softmax.md }\n";

async fn three() -> TestDb {
    indexed(&[
        (
            "softmax",
            NEEDS_EXP,
            "Softmax",
            "Turns scores into probabilities.",
        ),
        (
            "exponential",
            "",
            "Exponential function",
            "The function e to the x.",
        ),
        (
            "attention",
            NEEDS_SOFTMAX,
            "Attention",
            "Weights the values.",
        ),
    ])
    .await
}

#[tokio::test]
async fn the_vocabulary_is_read_back_from_the_index() {
    let db = three().await;
    let v = load_vocabulary(&db.conn).await.unwrap();
    assert_eq!(v.predicates["needs"].inverse.as_deref(), Some("needed_by"));
    assert_eq!(v.weight("needs", true, Intent::Usage), 1.0);
}

#[tokio::test]
async fn a_definition_question_prefers_prerequisites_and_a_usage_question_dependents() {
    let db = three().await;
    let v = load_vocabulary(&db.conn).await.unwrap();

    let q = "What is softmax?";
    assert_eq!(detect(q), Intent::Entity);
    let r = run(&db.conn, &policy(Some(&v), q), q).await;
    // needs, followed forwards, weighs 1.0; read backwards it is needed_by, 0.6.
    let (pre, dep) = (score(&r, "exponential"), score(&r, "attention"));
    assert!(pre > dep, "{pre} {dep}");
    assert!((dep / pre - 0.6).abs() < 1e-9, "{}", dep / pre);

    let q = "What is softmax used for?";
    assert_eq!(detect(q), Intent::Usage);
    let r = run(&db.conn, &policy(Some(&v), q), q).await;
    let (pre, dep) = (score(&r, "exponential"), score(&r, "attention"));
    assert!(dep > pre, "{pre} {dep}");
    assert!((pre / dep - 0.4).abs() < 1e-9, "{}", pre / dep);

    // With no vocabulary every link weighs the same.
    let r = run(&db.conn, &policy(None, q), q).await;
    assert!((score(&r, "exponential") - score(&r, "attention")).abs() < 1e-12);
}

#[tokio::test]
async fn a_concept_past_its_stale_after_date_is_demoted() {
    let db = indexed(&[
        (
            "past",
            "stale_after: \"2026-11-06\"\n",
            "Past",
            "zebra crossing",
        ),
        (
            "future",
            "stale_after: \"2999-01-01\"\n",
            "Future",
            "zebra crossing",
        ),
    ])
    .await;
    let r = run(&db.conn, &policy(None, "zebra"), "zebra").await;
    let (past, future) = (score(&r, "past"), score(&r, "future"));
    // Equal text, so ranks 1 and 2 by id (1/61 and 1/62), trust 0.6, and
    // half again for the one past its date.
    assert!((future - 0.6 / 61.0).abs() < 1e-12, "{future}");
    assert!((past - 0.5 * 0.6 / 62.0).abs() < 1e-12, "{past}");
    assert_eq!(r.hits[0].id, "future");
    assert!(
        r.hits
            .iter()
            .find(|h| h.id == "past")
            .unwrap()
            .is_stale(day("2026-11-06"))
    );
}

fn superseded_bundle() -> Vec<(&'static str, &'static str, &'static str, &'static str)> {
    vec![
        (
            "old-rule",
            "status: superseded\nsuperseded_by: new-rule\nsuperseded_at: \"2020-01-01\"\n\
             relations:\n  - { predicate: needs, object: /base.md }\n",
            "Old zebra rule",
            "The rule before 2020.",
        ),
        (
            "new-rule",
            "supersedes: [old-rule]\n",
            "New zebra rule",
            "The rule since 2020.",
        ),
        (
            "stripe",
            "relations:\n  - { predicate: needs, object: /old-rule.md }\n  - { predicate: needs, object: /plain.md }\n",
            "Stripe",
            "A band of colour.",
        ),
        ("plain", "", "Plain", "Nothing much."),
        ("base", "", "Base", "Underneath it all."),
    ]
}

#[tokio::test]
async fn a_superseded_seed_resolves_to_the_end_of_its_chain() {
    let db = indexed(&superseded_bundle()).await;
    let q = "Tell me the old zebra rule";
    let r = run(&db.conn, &policy(None, q), q).await;
    let seed = &r.hits[0];
    assert_eq!(seed.id, "new-rule");
    assert_eq!(seed.hop, 0);
    assert_eq!(seed.resolved_from.as_deref(), Some("old-rule"));
    assert!(r.hits.iter().all(|h| !(h.id == "old-rule" && h.hop == 0)));
}

#[tokio::test]
async fn a_historical_question_may_seed_on_the_superseded_concept_itself() {
    let db = indexed(&superseded_bundle()).await;
    let q = "What was the old zebra rule historically?";
    assert_eq!(detect(q), Intent::Historical);
    let r = run(&db.conn, &policy(None, q), q).await;
    let old = r.hits.iter().find(|h| h.id == "old-rule").unwrap();
    assert_eq!(old.hop, 0);
    assert!(old.resolved_from.is_none());
    // A seed is not a hop: the old concept keeps its whole score and seeds first.
    assert_eq!(
        r.hits[0].id,
        "old-rule",
        "{:?}",
        r.hits.iter().map(|h| (&h.id, h.score)).collect::<Vec<_>>()
    );
}

#[tokio::test]
async fn no_seed_is_cut_by_the_hit_limit() {
    // A strong seed's neighbours can outscore a weak seed (an exact title
    // gives 3/61, halved at hop 1, against 1/65 for the fifth text match),
    // so cutting to the limit by score alone would drop that seed.
    let mut files: Vec<(String, String, String, String)> = Vec::new();
    let mut rel = String::from("relations:\n");
    for j in 0..40 {
        rel.push_str(&format!("  - {{ predicate: needs, object: /n{j}.md }}\n"));
        files.push((
            format!("n{j}"),
            String::new(),
            format!("N {j}"),
            "other".to_owned(),
        ));
    }
    files.push(("s0".to_owned(), rel, "Zebra".to_owned(), "zebra".to_owned()));
    for i in 1..5 {
        files.push((
            format!("s{i}"),
            String::new(),
            format!("Seed {i}"),
            "zebra".to_owned(),
        ));
    }
    let refs: Vec<(&str, &str, &str, &str)> = files
        .iter()
        .map(|(a, b, c, d)| (a.as_str(), b.as_str(), c.as_str(), d.as_str()))
        .collect();
    let db = indexed(&refs).await;
    let mut p = policy(None, "zebra");
    p.limit = lelastslice_server::concepts::context::CONTEXT_HITS;
    let r = run(&db.conn, &p, "zebra").await;
    let seeds = r.hits.iter().filter(|h| h.hop == 0).count();
    assert_eq!(seeds, 5);
    assert_eq!(r.hits.len(), p.limit);
}

#[tokio::test]
async fn a_hop_onto_a_superseded_concept_is_discounted_not_dropped() {
    let db = indexed(&superseded_bundle()).await;
    let r = run(&db.conn, &policy(None, "stripe"), "stripe").await;
    let (old, plain) = (score(&r, "old-rule"), score(&r, "plain"));
    assert!(
        (old / plain - SUPERSEDED_FACTOR).abs() < 1e-9,
        "{old} {plain}"
    );
    // And the walk goes on through it.
    let base = r.hits.iter().find(|h| h.id == "base").unwrap();
    assert_eq!(
        (base.hop, base.via.as_ref().unwrap().from.as_str()),
        (2, "old-rule")
    );
}

const HOUSING: (&str, &str, &str, &str) = (
    "housing",
    "",
    "Housing",
    "A flat in the city costs a lot; tenants ask the landlord to fix the rent.",
);

#[tokio::test]
async fn text_matches_are_confident_only_when_they_cover_most_of_the_question() {
    let db = indexed(&[HOUSING]).await;
    // Gist 10.4: two of four content words (fix, flat; not bicycle, tire)
    // is a coincidence, not a match.
    let q = "How do I fix a flat bicycle tire?";
    let r = run(&db.conn, &policy(None, q), q).await;
    assert_eq!(r.confidence.coverage, Some(0.5));
    assert!(!r.confidence.confident);
    assert!(!r.confidence.exact_title);
    // The hit is still ranked; it is only not trusted.
    assert_eq!(r.hits[0].id, "housing");

    let q = "who will fix the rent of a flat";
    let r = run(&db.conn, &policy(None, q), q).await;
    assert_eq!(r.confidence.coverage, Some(1.0));
    assert!(r.confidence.confident);

    let q = "is housing expensive";
    let r = run(&db.conn, &policy(None, q), q).await;
    assert!(r.confidence.exact_title && r.confidence.confident);
}

/// A scorer that answers one concept with a fixed cosine, whatever the query.
struct Fixed(&'static str, f64);

impl EmbeddingScorer for Fixed {
    fn rank<'a>(
        &'a self,
        _db: &'a DatabaseConnection,
        _query: &'a str,
        _limit: usize,
    ) -> Scored<'a> {
        Box::pin(async move {
            Ok(lelastslice_server::concepts::retrieve::Ranked {
                hits: vec![(self.0.to_owned(), self.1)],
                status: lelastslice_server::concepts::retrieve::VectorStatus::Used,
                confident_at: Some(0.65),
            })
        })
    }
}

#[tokio::test]
async fn a_vector_match_is_confident_at_the_threshold_and_seeds_either_way() {
    let db = indexed(&[HOUSING, ("other", "", "Other", "Unrelated words.")]).await;
    let q = "lodgings near downtown";
    for (cosine, confident) in [(0.65, true), (0.79, true), (0.6169, false)] {
        let r = retrieve(&db.conn, q, &policy(None, q), &Fixed("housing", cosine))
            .await
            .unwrap();
        assert_eq!(r.confidence.cosine, Some(cosine));
        assert_eq!(r.confidence.confident, confident, "{cosine}");
        assert_eq!(r.hits[0].id, "housing", "the vector list is fused");
    }
}

#[tokio::test]
async fn the_supersession_walk_is_bounded() {
    use lelastslice_server::concepts::retrieve::CHAIN_MAX;
    // A chain c0 -> c1 -> ... -> cN whose last concept is current; the
    // question names c0. A chain of CHAIN_MAX links resolves, one more does not.
    for (links, resolves) in [(CHAIN_MAX, true), (CHAIN_MAX + 1, false)] {
        let mut files: Vec<(String, String, String, String)> = Vec::new();
        for i in 0..=links {
            let extra = if i < links {
                format!("status: superseded\nsuperseded_by: c{}\n", i + 1)
            } else {
                String::new()
            };
            files.push((
                format!("c{i}"),
                extra,
                format!("Rule {i}"),
                "words".to_owned(),
            ));
        }
        let refs: Vec<(&str, &str, &str, &str)> = files
            .iter()
            .map(|(a, b, c, d)| (a.as_str(), b.as_str(), c.as_str(), d.as_str()))
            .collect();
        let db = indexed(&refs).await;
        let r = run(&db.conn, &policy(None, "rule 0"), "rule 0").await;
        let end = format!("c{links}");
        let resolved = r
            .hits
            .iter()
            .any(|h| h.id == end && h.resolved_from.as_deref() == Some("c0"));
        assert_eq!(resolved, resolves, "{links} links");
    }
}

#[tokio::test]
async fn a_title_inside_a_longer_matched_title_is_not_an_exact_match() {
    // "Function" is inside "Sigmoid function": a question naming the longer
    // title is about it, even when the shorter concept is written and
    // reviewed (trust 0.8) and the longer one is a placeholder (0.6), which
    // let the shorter win when both titles counted.
    let db = indexed(&[
        ("function", "trust_tier: machine-confirmed\nverified: { by: \"agent/review\", at: \"2026-11-06\" }\n", "Function", &"A function maps each input to one output; a function of a function. ".repeat(8)),
        ("sigmoid-function", "", "Sigmoid function", "Placeholder."),
        // Pages that merely mention the longer title outrank its own
        // placeholder in the text list, as in the real bundle.
        ("logistic", "", "Logistic regression", "The sigmoid function squashes a score; the sigmoid function again."),
        ("gate", "", "Gate", "A gate uses the sigmoid function, the sigmoid function, the sigmoid function."),
        ("swish", "", "Swish", "Swish multiplies by the sigmoid function of its input, a sigmoid function."),
    ])
    .await;
    let r = run(
        &db.conn,
        &policy(None, "Sigmoid function"),
        "Sigmoid function",
    )
    .await;
    assert_eq!(
        r.hits[0].id,
        "sigmoid-function",
        "{:?}",
        r.hits.iter().map(|h| (&h.id, h.score)).collect::<Vec<_>>()
    );
    // Named again on its own, the shorter title counts again.
    let q = "the sigmoid function of a function";
    let both = run(&db.conn, &policy(None, q), q).await;
    let nested = run(
        &db.conn,
        &policy(None, "Sigmoid function"),
        "Sigmoid function",
    )
    .await;
    assert!(
        score(&both, "function") > 2.0 * score(&nested, "function"),
        "{} {}",
        score(&both, "function"),
        score(&nested, "function")
    );
    // Alone, the shorter title still matches.
    let r = run(
        &db.conn,
        &policy(None, "What is a function?"),
        "What is a function?",
    )
    .await;
    assert_eq!(r.hits[0].id, "function");
    assert!(r.confidence.exact_title);
}

#[tokio::test]
async fn in_drop_mode_a_superseded_concepts_vector_does_not_make_retrieval_confident() {
    let db = indexed(&superseded_bundle()).await;
    let q = "lodgings downtown";
    let mut p = policy(None, q);
    p.superseded = Superseded::Drop;
    let r = retrieve(&db.conn, q, &p, &Fixed("old-rule", 0.9))
        .await
        .unwrap();
    assert!(
        r.hits.is_empty(),
        "{:?}",
        r.hits.iter().map(|h| &h.id).collect::<Vec<_>>()
    );
    assert!(!r.confidence.confident, "{:?}", r.confidence);
    assert_eq!(
        r.confidence.cosine, None,
        "the dropped concept's cosine is not counted"
    );
    // Under the gist's policy it stands in for its successor, so it counts.
    p.superseded = Superseded::Gist;
    let r = retrieve(&db.conn, q, &p, &Fixed("old-rule", 0.9))
        .await
        .unwrap();
    assert!(r.confidence.confident);
    assert_eq!(r.hits[0].id, "new-rule");
}
