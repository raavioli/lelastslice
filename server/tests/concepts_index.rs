//! The indexer: bundle on disk to database tables, replaced in one
//! transaction, refused whole when the bundle is bad.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::path::Path;

use common::TestDb;
use lelastslice_server::concepts::bundle::{TRUST_TIERS, write_indexes};
use lelastslice_server::concepts::index::{IndexError, IndexReport, index_bundle};
use lelastslice_server::entities::{
    concept, concept_citation, concept_episode, concept_link, concept_predicate, trust_tier,
};
use sea_orm::{ConnectionTrait as _, EntityTrait as _, QueryOrder as _, Statement};

/// Write a concept file, then refresh the index.md files. The refresh is
/// refused while a file does not parse, which leaves the old indexes behind,
/// as a careless author would.
fn write(dir: &Path, rel: &str, text: &str) {
    let path = dir.join(rel);
    std::fs::create_dir_all(path.parent().unwrap()).unwrap();
    std::fs::write(path, text).unwrap();
    let _ = write_indexes(dir);
}

const SOFTMAX: &str = "---\n\
type: Concept\n\
title: Softmax\n\
trust_tier: human-reviewed\n\
verified: { by: \"human:reviewer\", at: \"2026-11-05\" }\n\
relations:\n\
  - { predicate: needs, object: /exponential.md }\n\
  - { predicate: needs, object: /not-written-yet.md }\n\
episodes:\n\
  - { course: essential-maths, episode: \"3.1\", relation: teaches }\n\
---\n\
\n\
Turns a list of scores into probabilities that sum to one.\n\
\n\
# Citations\n\
\n\
[1] [A book](https://example.org/book)\n";

const EXPONENTIAL: &str =
    "---\ntype: Concept\ntitle: Exponential\n---\n\nThe function e to the x.\n";

fn bundle(dir: &Path) {
    write(dir, "softmax.md", SOFTMAX);
    write(dir, "exponential.md", EXPONENTIAL);
}

#[tokio::test]
async fn it_indexes_every_table_from_the_bundle() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    let report = index_bundle(&db.conn, dir.path(), "abc123").await.unwrap();
    assert_eq!(
        report,
        IndexReport {
            concepts: 2,
            links: 2,
            unresolved_links: 1,
            episodes: 1,
            citations: 1,
            embedded: 0,
            embedding_error: None,
        }
    );

    let concepts = concept::Entity::find()
        .order_by_asc(concept::Column::Id)
        .all(&db.conn)
        .await
        .unwrap();
    assert_eq!(concepts.len(), 2);
    let softmax = &concepts[1];
    assert_eq!(softmax.id, "softmax");
    assert_eq!(softmax.kind, "Concept");
    assert_eq!(softmax.title, "Softmax");
    assert_eq!(softmax.trust_tier, "human-reviewed");
    assert_eq!(softmax.status, "current");
    assert_eq!(softmax.bundle_rev, "abc123");
    assert_eq!(softmax.content_hash.len(), 64);
    assert_eq!(
        softmax.body,
        "Turns a list of scores into probabilities that sum to one."
    );
    assert_eq!(concepts[0].trust_tier, "unverified");

    let links = concept_link::Entity::find()
        .order_by_asc(concept_link::Column::ToId)
        .all(&db.conn)
        .await
        .unwrap();
    let got: Vec<(&str, &str, &str, bool)> = links
        .iter()
        .map(|l| {
            (
                l.from_id.as_str(),
                l.predicate.as_str(),
                l.to_id.as_str(),
                l.resolved,
            )
        })
        .collect();
    assert_eq!(
        got,
        [
            ("softmax", "needs", "exponential", true),
            ("softmax", "needs", "not-written-yet", false),
        ]
    );

    let eps = concept_episode::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(eps.len(), 1);
    assert_eq!(
        (eps[0].course_slug.as_str(), eps[0].episode_slug.as_str()),
        ("essential-maths", "3.1")
    );
    let cites = concept_citation::Entity::find()
        .all(&db.conn)
        .await
        .unwrap();
    assert_eq!(cites.len(), 1);
    assert_eq!(cites[0].n, 1);
    assert_eq!(cites[0].url, "https://example.org/book");
}

#[tokio::test]
async fn the_search_column_is_filled_from_title_and_body() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    let rows = db
        .conn
        .query_all_raw(Statement::from_string(
            db.conn.get_database_backend(),
            "SELECT id FROM concept WHERE search @@ websearch_to_tsquery('english', 'probabilities')"
                .to_owned(),
        ))
        .await
        .unwrap();
    assert_eq!(rows.len(), 1);
}

#[tokio::test]
async fn an_index_run_replaces_the_old_index() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    index_bundle(&db.conn, dir.path(), "one").await.unwrap();

    std::fs::remove_file(dir.path().join("exponential.md")).unwrap();
    write(
        dir.path(),
        "softmax.md",
        "---\ntype: Concept\ntitle: Softmax two\n---\nNew body.\n",
    );
    let report = index_bundle(&db.conn, dir.path(), "two").await.unwrap();
    assert_eq!(
        report,
        IndexReport {
            concepts: 1,
            ..IndexReport::default()
        }
    );
    let concepts = concept::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(concepts.len(), 1);
    assert_eq!(concepts[0].title, "Softmax two");
    assert_eq!(concepts[0].bundle_rev, "two");
    assert_eq!(
        concept_link::Entity::find()
            .all(&db.conn)
            .await
            .unwrap()
            .len(),
        0
    );
    assert_eq!(
        concept_episode::Entity::find()
            .all(&db.conn)
            .await
            .unwrap()
            .len(),
        0
    );
    assert_eq!(
        concept_citation::Entity::find()
            .all(&db.conn)
            .await
            .unwrap()
            .len(),
        0
    );
}

#[tokio::test]
async fn running_it_twice_gives_the_same_index() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    let a = index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    let b = index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    assert_eq!(a, b);
    assert_eq!(
        concept::Entity::find().all(&db.conn).await.unwrap().len(),
        2
    );
}

#[tokio::test]
async fn a_bad_bundle_is_refused_and_the_old_index_stays() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    index_bundle(&db.conn, dir.path(), "good").await.unwrap();

    write(dir.path(), "broken.md", "---\ntitle: No type\n---\nB\n");
    let err = index_bundle(&db.conn, dir.path(), "bad").await.unwrap_err();
    assert!(matches!(err, IndexError::Bundle(_)), "{err}");
    assert!(err.to_string().contains("broken.md"), "{err}");

    let concepts = concept::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(concepts.len(), 2);
    assert!(concepts.iter().all(|c| c.bundle_rev == "good"));
}

#[tokio::test]
async fn a_failure_midway_rolls_the_whole_run_back() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    index_bundle(&db.conn, dir.path(), "good").await.unwrap();

    // Parses fine, but the database refuses it, after the delete and some of
    // the inserts have run.
    db.conn
        .execute_unprepared("ALTER TABLE concept ADD CONSTRAINT no_boom CHECK (title <> 'Boom')")
        .await
        .unwrap();
    write(
        dir.path(),
        "zzz-boom.md",
        "---\ntype: Concept\ntitle: Boom\n---\nB\n",
    );
    let err = index_bundle(&db.conn, dir.path(), "bad").await.unwrap_err();
    assert!(matches!(err, IndexError::Db(_)), "{err}");
    let concepts = concept::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(concepts.len(), 2, "the old index must survive");
    assert!(concepts.iter().all(|c| c.bundle_rev == "good"));
}

#[tokio::test]
async fn superseded_and_stale_markers_are_stored() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    write(
        dir.path(),
        "old.md",
        "---\ntype: Concept\ntitle: Old\nstatus: superseded\nsuperseded_by: new\n---\nB\n",
    );
    write(
        dir.path(),
        "new.md",
        "---\ntype: Concept\ntitle: New\n---\nB\n",
    );
    write(
        dir.path(),
        "shaky.md",
        "---\ntype: Concept\ntitle: Shaky\nstatus: stale\nstale_reason: source moved\n---\nB\n",
    );
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    let find = |id: &str| {
        let id = id.to_owned();
        let conn = db.conn.clone();
        async move {
            concept::Entity::find_by_id(id)
                .one(&conn)
                .await
                .unwrap()
                .unwrap()
        }
    };
    let old = find("old").await;
    assert_eq!(old.status, "superseded");
    assert_eq!(old.superseded_by.as_deref(), Some("new"));
    let shaky = find("shaky").await;
    assert_eq!(shaky.status, "stale");
    assert_eq!(shaky.stale_reason.as_deref(), Some("source moved"));
}

#[tokio::test]
async fn the_parser_and_the_database_agree_on_the_trust_tiers() {
    let db = TestDb::migrated().await;
    let mut seeded: Vec<String> = trust_tier::Entity::find()
        .all(&db.conn)
        .await
        .unwrap()
        .into_iter()
        .map(|t| t.tier)
        .collect();
    seeded.sort();
    let mut known: Vec<String> = TRUST_TIERS.iter().map(ToString::to_string).collect();
    known.sort();
    assert_eq!(seeded, known);
}

#[tokio::test]
async fn ids_carry_the_folder_and_a_slug_link_is_stored_as_the_full_id() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    write(
        dir.path(),
        "calculus/jacobian.md",
        "---\ntype: Concept\ntitle: Jacobian\nrelations:\n  - { predicate: needs, object: gradient }\n---\nB\n",
    );
    write(
        dir.path(),
        "calculus/gradient.md",
        "---\ntype: Concept\ntitle: Gradient\n---\nB\n",
    );
    let report = index_bundle(&db.conn, dir.path(), "r").await.unwrap();
    assert_eq!(report.concepts, 2, "index.md files are not concepts");
    let ids: Vec<String> = concept::Entity::find()
        .order_by_asc(concept::Column::Id)
        .all(&db.conn)
        .await
        .unwrap()
        .into_iter()
        .map(|c| c.id)
        .collect();
    assert_eq!(ids, ["calculus/gradient", "calculus/jacobian"]);
    let links = concept_link::Entity::find().all(&db.conn).await.unwrap();
    assert_eq!(links.len(), 1);
    assert_eq!(links[0].from_id, "calculus/jacobian");
    assert_eq!(links[0].to_id, "calculus/gradient");
    assert!(links[0].resolved);
}

#[tokio::test]
async fn the_same_slug_in_two_folders_is_refused_by_the_indexer() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    let one = "---\ntype: Concept\ntitle: One\n---\nB\n";
    write(dir.path(), "a/softmax.md", one);
    write(dir.path(), "b/softmax.md", one);
    let err = index_bundle(&db.conn, dir.path(), "r").await.unwrap_err();
    assert!(matches!(err, IndexError::Bundle(_)), "{err}");
    assert!(err.to_string().contains("softmax"), "{err}");
    assert_eq!(
        concept::Entity::find().all(&db.conn).await.unwrap().len(),
        0
    );
}

#[tokio::test]
async fn concurrent_index_runs_both_succeed_and_leave_one_clean_index() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    const N: usize = 300;
    for i in 0..N {
        // Written directly: refreshing the indexes 300 times would be slow.
        std::fs::write(
            dir.path().join(format!("c{i}.md")),
            format!(
                "---\ntype: Concept\ntitle: C{i}\nrelations:\n  - {{ predicate: needs, object: /c{}.md }}\n---\nB\n",
                (i + 1) % N
            ),
        )
        .unwrap();
    }
    write_indexes(dir.path()).unwrap();
    for round in 0..4 {
        let (a, b, c, d) = tokio::join!(
            index_bundle(&db.conn, dir.path(), "a"),
            index_bundle(&db.conn, dir.path(), "b"),
            index_bundle(&db.conn, dir.path(), "c"),
            index_bundle(&db.conn, dir.path(), "d")
        );
        for r in [&a, &b, &c, &d] {
            assert!(r.is_ok(), "round {round}: {r:?}");
        }
        assert_eq!(
            concept::Entity::find().all(&db.conn).await.unwrap().len(),
            N
        );
        assert_eq!(
            concept_link::Entity::find()
                .all(&db.conn)
                .await
                .unwrap()
                .len(),
            N
        );
    }
}

#[tokio::test]
async fn a_bundle_without_index_files_is_refused_by_the_indexer() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    std::fs::remove_file(dir.path().join("index.md")).unwrap();
    let err = index_bundle(&db.conn, dir.path(), "r").await.unwrap_err();
    assert!(err.to_string().contains("index.md"), "{err}");
}

#[tokio::test]
async fn a_missing_bundle_folder_is_refused_before_the_database_is_touched() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    let gone = dir.path().join("no-such-bundle");
    let err = index_bundle(&db.conn, &gone, "r").await.unwrap_err();
    assert!(matches!(err, IndexError::Bundle(_)), "{err}");
    assert!(err.to_string().contains("no-such-bundle"), "{err}");
    assert_eq!(
        concept::Entity::find().all(&db.conn).await.unwrap().len(),
        0
    );
}

#[tokio::test]
async fn the_gist_fields_and_the_vocabulary_are_indexed() {
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    write(
        dir.path(),
        "logarithm.md",
        "---\ntype: Concept\ntitle: Logarithm\ndescription: The inverse of raising a base to a power.\n\
         tags: [napier]\nstale_after: \"2030-01-01\"\n\
         relations:\n  - { predicate: needs, object: /exponential.md, date: \"1614-01-01\", source: 1 }\n---\n\
         Turns products into sums.\n\n# Citations\n\n[1] [A book](https://example.org/book)\n",
    );
    write(dir.path(), "exponential.md", EXPONENTIAL);
    write(
        dir.path(),
        "old.md",
        "---\ntype: Concept\ntitle: Old\nstatus: superseded\nsuperseded_by: logarithm\n\
         superseded_at: \"1990-05-01\"\n---\nB\n",
    );
    index_bundle(&db.conn, dir.path(), "r").await.unwrap();

    let log = concept::Entity::find_by_id("logarithm")
        .one(&db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        log.description.as_deref(),
        Some("The inverse of raising a base to a power.")
    );
    assert_eq!(log.tags, ["napier"]);
    assert_eq!(
        log.stale_after.map(|d| d.to_string()).as_deref(),
        Some("2030-01-01")
    );
    let old = concept::Entity::find_by_id("old")
        .one(&db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        old.superseded_at.map(|d| d.to_string()).as_deref(),
        Some("1990-05-01")
    );

    let link = concept_link::Entity::find()
        .one(&db.conn)
        .await
        .unwrap()
        .unwrap();
    assert_eq!(
        link.date.map(|d| d.to_string()).as_deref(),
        Some("1614-01-01")
    );
    assert_eq!(link.source, Some(1));

    // The description and the tags are searched, as the title and body are.
    for word in ["napier", "inverse"] {
        let rows = db
            .conn
            .query_all_raw(Statement::from_string(
                db.conn.get_database_backend(),
                format!("SELECT id FROM concept WHERE search @@ to_tsquery('english', '{word}')"),
            ))
            .await
            .unwrap();
        assert_eq!(rows.len(), 1, "{word}");
    }

    let preds = concept_predicate::Entity::find()
        .order_by_asc(concept_predicate::Column::Predicate)
        .all(&db.conn)
        .await
        .unwrap();
    let names: Vec<&str> = preds.iter().map(|p| p.predicate.as_str()).collect();
    assert_eq!(names, ["needed_by", "needs", "uses"]);
    assert_eq!(preds[1].inverse.as_deref(), Some("needed_by"));
    assert_eq!(preds[1].weights["usage"], 0.4);
}

#[tokio::test]
async fn drift_reports_every_way_the_index_and_the_files_disagree() {
    use lelastslice_server::concepts::index::drift;
    let db = TestDb::migrated().await;
    let dir = common::bundle_dir();
    bundle(dir.path());
    write(
        dir.path(),
        "gone.md",
        "---\ntype: Concept\ntitle: Gone\n---\nG.\n",
    );
    index_bundle(&db.conn, dir.path(), "r1").await.unwrap();
    let d = drift(&db.conn, dir.path(), None).await.unwrap();
    assert!(d.is_clean(), "{d:?}");
    assert_eq!(d.indexed_rev.as_deref(), Some("r1"));

    write(
        dir.path(),
        "exponential.md",
        &EXPONENTIAL.replace("e to the x", "exp of x"),
    );
    write(
        dir.path(),
        "new.md",
        "---\ntype: Concept\ntitle: New\n---\nN.\n",
    );
    std::fs::remove_file(dir.path().join("gone.md")).unwrap();
    let _ = write_indexes(dir.path());
    std::fs::write(
        dir.path().join("vocabulary.yaml"),
        format!(
            "{}  extra:\n    meaning: A new word.\n    weights: {{ general: 1 }}\n",
            common::TEST_VOCABULARY
        ),
    )
    .unwrap();
    let d = drift(&db.conn, dir.path(), None).await.unwrap();
    assert!(!d.is_clean());
    assert_eq!(d.added, ["new"]);
    assert_eq!(d.removed, ["gone"]);
    assert_eq!(d.changed, ["exponential"]);
    assert!(d.vocabulary_changed);

    index_bundle(&db.conn, dir.path(), "r2").await.unwrap();
    assert!(drift(&db.conn, dir.path(), None).await.unwrap().is_clean());
}

mod vectors {
    use super::*;
    use lelastslice_server::concepts::embed::{EmbedError, Embedded, Embedder, Space, Task};
    use lelastslice_server::concepts::index::index_bundle_with;

    /// Embeds each text as `[len, 1]`, or fails.
    #[derive(Debug)]
    pub(super) struct Fake {
        pub(super) fail: bool,
    }

    impl Embedder for Fake {
        fn embed<'a>(&'a self, texts: &'a [String], task: Task) -> Embedded<'a> {
            Box::pin(async move {
                assert_eq!(task, Task::Document);
                if self.fail {
                    return Err(EmbedError::Unreachable("down".into()));
                }
                Ok(texts.iter().map(|t| vec![t.len() as f32, 1.0]).collect())
            })
        }
        fn space(&self) -> Space {
            Space {
                provider: "ollama".into(),
                model: "fake-model".into(),
                document_prefix: "d: ".into(),
                query_prefix: "q: ".into(),
                dimensions: None,
            }
        }
    }

    /// Fails its first `fails` calls, then embeds like `Fake`.
    #[derive(Debug)]
    struct Flaky {
        fails: std::sync::atomic::AtomicUsize,
    }

    impl Embedder for Flaky {
        fn embed<'a>(&'a self, texts: &'a [String], task: Task) -> Embedded<'a> {
            Box::pin(async move {
                let left = self.fails.load(std::sync::atomic::Ordering::SeqCst);
                if left > 0 {
                    self.fails
                        .store(left - 1, std::sync::atomic::Ordering::SeqCst);
                    return Err(EmbedError::Timeout(std::time::Duration::from_secs(1)));
                }
                Fake { fail: false }.embed(texts, task).await
            })
        }
        fn space(&self) -> Space {
            Fake { fail: false }.space()
        }
    }

    #[tokio::test]
    async fn a_batch_that_fails_once_is_retried_and_twice_is_a_failure() {
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        let once = Flaky { fails: 1.into() };
        let r = index_bundle_with(&db.conn, dir.path(), "r", Some(&once))
            .await
            .unwrap();
        assert_eq!(
            (r.embedded, r.embedding_error.as_deref()),
            (2, None),
            "a cold model gets a second try"
        );
        let twice = Flaky { fails: 2.into() };
        let r = index_bundle_with(&db.conn, dir.path(), "r", Some(&twice))
            .await
            .unwrap();
        assert_eq!(r.embedded, 0);
        assert!(r.embedding_error.is_some());
    }

    /// Answers vectors of a different length for each text.
    #[derive(Debug)]
    struct Ragged;

    impl Embedder for Ragged {
        fn embed<'a>(&'a self, texts: &'a [String], _task: Task) -> Embedded<'a> {
            Box::pin(async move {
                Ok(texts
                    .iter()
                    .enumerate()
                    .map(|(i, _)| vec![1.0; i + 1])
                    .collect())
            })
        }
        fn space(&self) -> Space {
            Fake { fail: false }.space()
        }
    }

    #[tokio::test]
    async fn vectors_of_mixed_length_are_refused_as_a_provider_failure() {
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        let r = index_bundle_with(&db.conn, dir.path(), "r", Some(&Ragged))
            .await
            .unwrap();
        assert_eq!(r.embedded, 0);
        assert!(
            r.embedding_error
                .as_deref()
                .is_some_and(|e| e.contains("mixed")),
            "{r:?}"
        );
        assert_eq!(space(&db).await, None);
    }

    #[tokio::test]
    async fn drift_says_when_the_vectors_need_a_reindex() {
        use lelastslice_server::concepts::index::drift;
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        let fake = Fake { fail: false };
        let configured = fake.space();
        // A provider is configured but the index has no vectors.
        index_bundle(&db.conn, dir.path(), "r").await.unwrap();
        let d = drift(&db.conn, dir.path(), Some(&configured))
            .await
            .unwrap();
        assert!(
            !d.is_clean()
                && d.vectors
                    .as_deref()
                    .is_some_and(|w| w.contains("no vectors")),
            "{d:?}"
        );
        // Indexed with it: clean.
        index_bundle_with(&db.conn, dir.path(), "r", Some(&fake))
            .await
            .unwrap();
        assert!(
            drift(&db.conn, dir.path(), Some(&configured))
                .await
                .unwrap()
                .is_clean()
        );
        // Another model is configured now.
        let mut other = configured.clone();
        other.model = "other-model".into();
        let d = drift(&db.conn, dir.path(), Some(&other)).await.unwrap();
        assert!(
            d.vectors
                .as_deref()
                .is_some_and(|w| w.contains("other-model")),
            "{d:?}"
        );
        // Embeddings turned off, vectors left behind.
        let d = drift(&db.conn, dir.path(), None).await.unwrap();
        assert!(
            d.vectors.as_deref().is_some_and(|w| w.contains("off")),
            "{d:?}"
        );
    }

    /// Embeds like `Fake` (2 dimensions) but says it was configured for 3.
    #[derive(Debug)]
    struct WrongSize;

    impl Embedder for WrongSize {
        fn embed<'a>(&'a self, texts: &'a [String], task: Task) -> Embedded<'a> {
            Box::pin(async move { Fake { fail: false }.embed(texts, task).await })
        }
        fn space(&self) -> Space {
            Space {
                dimensions: Some(3),
                ..Fake { fail: false }.space()
            }
        }
    }

    #[tokio::test]
    async fn vectors_of_another_length_than_configured_are_refused() {
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        let r = index_bundle_with(&db.conn, dir.path(), "r", Some(&WrongSize))
            .await
            .unwrap();
        assert_eq!(r.embedded, 0);
        assert!(
            r.embedding_error
                .as_deref()
                .is_some_and(|e| e.contains("2 dimensions came back, 3 were configured")),
            "{r:?}"
        );
        assert_eq!(space(&db).await, None);
    }

    #[derive(sea_orm::FromQueryResult, Debug, PartialEq)]
    struct SpaceRow {
        provider: String,
        model: String,
        document_prefix: String,
        query_prefix: String,
        dimensions: i32,
        embedded: i32,
    }

    async fn space(db: &TestDb) -> Option<SpaceRow> {
        use sea_orm::FromQueryResult as _;
        SpaceRow::find_by_statement(Statement::from_string(
            db.conn.get_database_backend(),
            "SELECT provider, model, document_prefix, query_prefix, dimensions, embedded FROM concept_vector_space".to_owned(),
        ))
        .one(&db.conn)
        .await
        .unwrap()
    }

    #[tokio::test]
    async fn the_indexer_stores_a_vector_per_concept_and_the_space_they_live_in() {
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        let r = index_bundle_with(&db.conn, dir.path(), "r", Some(&Fake { fail: false }))
            .await
            .unwrap();
        assert_eq!((r.embedded, r.embedding_error.as_deref()), (2, None));
        let rows = concept::Entity::find()
            .order_by_asc(concept::Column::Id)
            .all(&db.conn)
            .await
            .unwrap();
        assert!(
            rows.iter().all(|c| c
                .embedding
                .as_ref()
                .is_some_and(|v| v.len() == 2 && v[1] == 1.0)),
            "{rows:?}"
        );
        assert_eq!(
            space(&db).await,
            Some(SpaceRow {
                provider: "ollama".into(),
                model: "fake-model".into(),
                document_prefix: "d: ".into(),
                query_prefix: "q: ".into(),
                dimensions: 2,
                embedded: 2,
            })
        );
    }

    #[tokio::test]
    async fn a_provider_failure_still_rebuilds_the_index_with_no_vectors_and_says_so() {
        let db = TestDb::migrated().await;
        let dir = common::bundle_dir();
        bundle(dir.path());
        index_bundle_with(&db.conn, dir.path(), "r1", Some(&Fake { fail: false }))
            .await
            .unwrap();
        let r = index_bundle_with(&db.conn, dir.path(), "r2", Some(&Fake { fail: true }))
            .await
            .unwrap();
        assert_eq!(r.concepts, 2);
        assert_eq!(r.embedded, 0);
        assert!(
            r.embedding_error
                .as_deref()
                .is_some_and(|e| e.contains("down")),
            "{r:?}"
        );
        let rows = concept::Entity::find().all(&db.conn).await.unwrap();
        assert!(
            rows.iter()
                .all(|c| c.embedding.is_none() && c.bundle_rev == "r2")
        );
        assert_eq!(space(&db).await, None, "no vectors, so no space");
        // And an index run with embeddings off clears them too.
        index_bundle_with(&db.conn, dir.path(), "r3", Some(&Fake { fail: false }))
            .await
            .unwrap();
        index_bundle(&db.conn, dir.path(), "r4").await.unwrap();
        assert_eq!(space(&db).await, None);
        assert!(
            concept::Entity::find()
                .all(&db.conn)
                .await
                .unwrap()
                .iter()
                .all(|c| c.embedding.is_none())
        );
    }
}
