//! `context_for(question)`, the gist's deliverable (sections 6 and 7.2): a
//! text block for a model, made of fact lines and the seeds' prose, every
//! line carrying trust and status, cut to a character budget, and a plain
//! "no confident match" when the bundle does not cover the question.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use common::TestDb;
use lelastslice_server::concepts::bundle::write_indexes;
use lelastslice_server::concepts::context::context_for;
use lelastslice_server::concepts::index::index_bundle;
use lelastslice_server::concepts::retrieve::NoEmbeddings;

async fn indexed(files: &[(&str, &str)]) -> TestDb {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    for (id, text) in files {
        std::fs::write(dir.path().join(format!("{id}.md")), text).unwrap();
    }
    write_indexes(dir.path()).unwrap();
    index_bundle(&db.conn, dir.path(), "rev7").await.unwrap();
    db
}

fn today() -> chrono::NaiveDate {
    chrono::NaiveDate::parse_from_str("2026-11-06", "%Y-%m-%d").unwrap()
}

const SOFTMAX: &str = "---\ntype: Concept\ntitle: Softmax\n\
relations:\n  - { predicate: needs, object: /exponential.md, source: 1 }\n---\n\n\
Softmax turns a list of scores into probabilities that sum to one.\n\n\
# Citations\n\n[1] [Deep Learning, chapter 6](https://www.deeplearningbook.org/contents/mlp.html)\n";
const EXPONENTIAL: &str = "---\ntype: Concept\ntitle: Exponential function\n\
trust_tier: human-reviewed\nverified: { by: \"human:ravi\", at: \"2026-11-05\" }\n---\n\n\
The function e to the x, always positive.\n";
const ATTENTION: &str = "---\ntype: Concept\ntitle: Attention\n\
relations:\n  - { predicate: needs, object: /softmax.md, date: \"2014-09-01\" }\n\
stale_after: \"2026-01-01\"\n---\n\nWeights the values by softmax of the scores.\n";

async fn three() -> TestDb {
    indexed(&[
        ("softmax", SOFTMAX),
        ("exponential", EXPONENTIAL),
        ("attention", ATTENTION),
    ])
    .await
}

#[tokio::test]
async fn the_block_has_fact_lines_and_the_seeds_prose_with_trust_and_sources() {
    let db = three().await;
    let c = context_for(&db.conn, "What is softmax?", 4000, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert!(c.confident);
    let t = &c.text;
    // The seed's prose, with its trust tier and its citations.
    assert!(t.contains("## Softmax (softmax; trust: unverified)"), "{t}");
    assert!(t.contains("Softmax turns a list of scores"), "{t}");
    assert!(
        t.contains(
            "[1] Deep Learning, chapter 6 <https://www.deeplearningbook.org/contents/mlp.html>"
        ),
        "{t}"
    );
    // A fact line per link walked, with the asserting concept's trust and source.
    assert!(
        t.contains("- Softmax needs Exponential function (trust: unverified; source: [1] Deep Learning, chapter 6)"),
        "{t}"
    );
    // Read in the direction it was written, dated, with the stale marker.
    assert!(
        t.contains("- Attention needs Softmax, as of 2014-09-01 (trust: unverified; Attention stale since 2026-01-01)"),
        "{t}"
    );
    // Attention's body says "softmax", so it is a seed too, with its prose.
    assert!(
        t.contains("## Attention (attention; trust: unverified; stale since 2026-01-01)"),
        "{t}"
    );
    assert_eq!((c.passages, c.facts), (2, 2));
    assert!(t.chars().count() <= 4000);
}

#[tokio::test]
async fn the_block_never_exceeds_its_budget_and_grows_with_it() {
    let db = three().await;
    let mut last = 0;
    for budget in [120, 200, 300, 500, 4000] {
        let c = context_for(&db.conn, "What is softmax?", budget, today(), &NoEmbeddings)
            .await
            .unwrap();
        let n = c.text.chars().count();
        assert!(n <= budget, "{budget}: {n}\n{}", c.text);
        assert!(c.facts + c.passages >= last, "{budget}");
        last = c.facts + c.passages;
    }
    assert_eq!(last, 4);
}

#[tokio::test]
async fn a_question_the_bundle_does_not_cover_gets_no_confident_match() {
    let db = three().await;
    let c = context_for(
        &db.conn,
        "How do I make a sourdough bread?",
        4000,
        today(),
        &NoEmbeddings,
    )
    .await
    .unwrap();
    assert!(!c.confident);
    assert_eq!((c.passages, c.facts), (0, 0));
    assert!(c.text.starts_with("No confident match"), "{}", c.text);
}

#[tokio::test]
async fn a_superseded_concept_is_marked_and_its_successor_stands_in() {
    let db = indexed(&[
        (
            "old-rule",
            "---\ntype: Concept\ntitle: Old zebra rule\nstatus: superseded\nsuperseded_by: new-rule\n\
             superseded_at: \"2020-01-01\"\n---\n\nThe rule before 2020.\n",
        ),
        (
            "new-rule",
            "---\ntype: Concept\ntitle: New zebra rule\nsupersedes: [old-rule]\n---\n\nThe rule since 2020.\n",
        ),
        (
            "stripe",
            "---\ntype: Concept\ntitle: Stripe\nrelations:\n  - { predicate: needs, object: /old-rule.md }\n---\n\nA band.\n",
        ),
    ])
    .await;
    let c = context_for(&db.conn, "the old zebra rule", 4000, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert!(
        c.text.contains("## New zebra rule (new-rule; trust: unverified; stands in for /old-rule.md, which it superseded)"),
        "{}",
        c.text
    );
    let c = context_for(&db.conn, "stripe", 4000, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert!(
        c.text.contains("- Stripe needs Old zebra rule (trust: unverified; Old zebra rule superseded by /new-rule.md as of 2020-01-01)"),
        "{}",
        c.text
    );
}

#[tokio::test]
async fn a_link_and_its_inverse_are_stated_once() {
    let db = indexed(&[
        (
            "softmax",
            "---\ntype: Concept\ntitle: Softmax\nrelations:\n  - { predicate: needs, object: /exponential.md }\n---\n\nScores to probabilities.\n",
        ),
        (
            "exponential",
            "---\ntype: Concept\ntitle: Exponential function\nrelations:\n  - { predicate: needed_by, object: /softmax.md }\n---\n\ne to the x.\n",
        ),
    ])
    .await;
    let c = context_for(&db.conn, "What is softmax?", 4000, today(), &NoEmbeddings)
        .await
        .unwrap();
    assert_eq!(c.facts, 1, "{}", c.text);
    assert!(
        c.text.contains("- Exponential function needed_by Softmax")
            || c.text.contains("- Softmax needs Exponential function"),
        "{}",
        c.text
    );
}

#[tokio::test]
async fn a_cut_passage_keeps_its_header_and_its_citations() {
    let long = format!(
        "---\ntype: Concept\ntitle: Softmax\n---\n\n{}\n\n# Citations\n\n[1] [Deep Learning, chapter 6](https://www.deeplearningbook.org/contents/mlp.html)\n",
        "softmax turns scores into probabilities. ".repeat(60)
    );
    let db = indexed(&[("softmax", &long)]).await;
    let budget = 400;
    let c = context_for(&db.conn, "What is softmax?", budget, today(), &NoEmbeddings)
        .await
        .unwrap();
    let t = &c.text;
    assert!(t.chars().count() <= budget, "{t}");
    assert_eq!(c.passages, 1, "{t}");
    assert!(t.contains("## Softmax (softmax; trust: unverified)"), "{t}");
    assert!(t.contains(" ...\n"), "the body is cut: {t}");
    assert!(
        t.contains(
            "[1] Deep Learning, chapter 6 <https://www.deeplearningbook.org/contents/mlp.html>"
        ),
        "{t}"
    );
}
