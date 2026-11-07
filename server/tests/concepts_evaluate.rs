//! Evaluate (gist 7.5): bundle cases and built in canaries run through the
//! retrieval `context_for` uses, with measured hit rate, mean reciprocal
//! rank and no match accuracy.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use common::TestDb;
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::concepts::evaluate::{CANARIES, Case, evaluate};
use lelastslice_server::concepts::index::index_bundle;
use lelastslice_server::concepts::retrieve::NoEmbeddings;

async fn indexed() -> TestDb {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    for (id, title, body) in [
        (
            "softmax",
            "Softmax",
            "Turns a list of scores into probabilities that sum to one.",
        ),
        (
            "logit",
            "Logit",
            "A raw score before softmax turns scores into probabilities.",
        ),
        ("vector", "Vector", "An ordered list of numbers."),
    ] {
        std::fs::write(
            dir.path().join(format!("{id}.md")),
            format!("---\ntype: Concept\ntitle: {title}\n---\n\n{body}\n"),
        )
        .unwrap();
    }
    write_indexes(dir.path()).unwrap();
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    db
}

fn seed(q: &str, id: &str) -> Case {
    Case {
        question: q.into(),
        expect_seed: Some(id.into()),
        expect_no_match: false,
    }
}

fn none(q: &str) -> Case {
    Case {
        question: q.into(),
        expect_seed: None,
        expect_no_match: true,
    }
}

fn today() -> chrono::NaiveDate {
    chrono::NaiveDate::parse_from_str("2026-11-06", "%Y-%m-%d").unwrap()
}

#[tokio::test]
async fn passing_cases_and_the_canaries_give_a_clean_report() {
    let db = indexed().await;
    let cases = [
        seed("What is softmax?", "softmax"),
        seed("Tell me about a logit", "/logit.md"),
        none("What is a Fourier series?"),
    ];
    let r = evaluate(&db.conn, &cases, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert!(r.passed(), "{r:#?}");
    assert_eq!(r.results.len(), cases.len() + CANARIES.len());
    assert_eq!((r.seed_cases, r.seed_hits), (2, 2));
    assert!((r.mrr - 1.0).abs() < 1e-12);
    assert_eq!(
        (r.no_match_cases, r.no_match_passed),
        (1 + CANARIES.len(), 1 + CANARIES.len())
    );
}

#[tokio::test]
async fn a_wrong_first_seed_or_a_confident_off_domain_answer_fails() {
    let db = indexed().await;
    let cases = [
        // Softmax seeds first, not logit: the case fails, and logit's rank
        // among the seeds (2) gives a reciprocal rank of one half.
        seed("What is softmax?", "logit"),
        // The bundle covers this, so a no match expectation fails.
        none("What is softmax?"),
        seed("Where is the ghost?", "ghost"),
    ];
    let r = evaluate(&db.conn, &cases, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert!(!r.passed());
    let failed: Vec<&str> = r
        .results
        .iter()
        .filter(|x| !x.passed)
        .map(|x| x.question.as_str())
        .collect();
    assert_eq!(
        failed,
        [
            "What is softmax?",
            "What is softmax?",
            "Where is the ghost?"
        ]
    );
    let first = &r.results[0];
    assert_eq!(first.got.as_deref(), Some("softmax"));
    assert_eq!(first.rank, Some(2));
    assert!((r.mrr - 0.5 / 2.0).abs() < 1e-12, "{}", r.mrr);
    assert!(
        r.results[2].note.contains("names no concept"),
        "{:?}",
        r.results[2]
    );
}

#[tokio::test]
async fn evaluate_resolves_an_expected_seed_exactly_as_lint_does() {
    use lelastslice_server::concepts::bundle::read_concepts;
    use lelastslice_server::concepts::evaluate::resolve_seed;
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    std::fs::create_dir_all(dir.path().join("la")).unwrap();
    std::fs::write(
        dir.path().join("la/vector.md"),
        "---\ntype: Concept\ntitle: Vector\n---\n\nAn ordered list of numbers.\n",
    )
    .unwrap();
    write_indexes(dir.path()).unwrap();
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    let concepts = read_concepts(dir.path()).unwrap();
    for (expect, lint_says) in [
        ("la/vector", Some("la/vector")),
        ("/la/vector.md", Some("la/vector")),
        ("vector", Some("la/vector")),
        ("ghost", None),
        ("/ghost.md", None),
    ] {
        assert_eq!(resolve_seed(expect, &concepts), lint_says, "lint, {expect}");
        let r = evaluate(&db.conn, &[seed("Vector", expect)], today(), &NoEmbeddings)
            .await
            .unwrap();
        assert_eq!(
            r.results[0].expected.as_deref(),
            lint_says,
            "evaluate, {expect}"
        );
    }
}

/// A scorer whose first call is unavailable, then answers with nothing used
/// but a real status, as a provider that was slow once would.
#[derive(Debug, Default)]
struct OnceDown(std::sync::atomic::AtomicUsize);

impl lelastslice_server::concepts::retrieve::EmbeddingScorer for OnceDown {
    fn rank<'a>(
        &'a self,
        _db: &'a sea_orm::DatabaseConnection,
        _query: &'a str,
        _limit: usize,
    ) -> lelastslice_server::concepts::retrieve::Scored<'a> {
        use lelastslice_server::concepts::retrieve::{Ranked, VectorStatus};
        let n = self.0.fetch_add(1, std::sync::atomic::Ordering::SeqCst);
        Box::pin(async move {
            Ok(Ranked {
                hits: Vec::new(),
                status: if n == 0 {
                    VectorStatus::Unavailable("slow".into())
                } else {
                    VectorStatus::Used
                },
                confident_at: None,
            })
        })
    }
}

#[tokio::test]
async fn a_question_whose_vectors_were_unavailable_is_asked_once_more() {
    let db = indexed().await;
    let scorer = OnceDown::default();
    let r = evaluate(
        &db.conn,
        &[seed("What is softmax?", "softmax")],
        today(),
        &scorer,
    )
    .await
    .unwrap();
    assert_eq!(r.results[0].vectors, "used", "{:?}", r.results[0]);
    assert!(r.results.iter().all(|x| x.vectors == "used"));
    assert_eq!(
        scorer.0.load(std::sync::atomic::Ordering::SeqCst),
        1 + r.results.len()
    );
}
