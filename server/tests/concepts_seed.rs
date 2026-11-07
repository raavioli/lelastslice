//! The seed bundle in `concepts/` against the table it was made from,
//! `courses/essential-maths/docs/concepts.md`: same concepts, same
//! prerequisite links, same episodes, a graph without cycles, and the
//! subject folders the spec documents. Every concept is a placeholder with
//! no citations, except the pilot's (the concepts of episodes 1.1, 1.2 and
//! 2.1), which are written, cited and stamped; the only other predicate is
//! `needed_by`, each a true inverse of a `needs`. Also the reverse: the whole
//! bundle indexes.

#![expect(
    clippy::unwrap_used,
    reason = "helper functions in this test file: a failed unwrap or index is the test failing"
)]

mod common;

use std::collections::{BTreeMap, BTreeSet};
use std::path::PathBuf;

use common::TestDb;
use lelastslice_server::concepts::bundle::{dangling_links, read_bundle, read_concepts};
use lelastslice_server::concepts::index::index_bundle;

fn root() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("..")
}

struct Row {
    episode: String,
    needs: Vec<String>,
}

/// The tables of concepts.md: `| `slug` | episode | definition | needs |`.
fn table() -> BTreeMap<String, Row> {
    let path = root().join("courses/essential-maths/docs/concepts.md");
    let text = std::fs::read_to_string(path).unwrap();
    let mut rows = BTreeMap::new();
    for line in text.lines().filter(|l| l.starts_with("| `")) {
        let rest = &line[3..];
        let (id, rest) = rest.split_once("` | ").unwrap();
        let (episode, rest) = rest.split_once(" | ").unwrap();
        let (_definition, needs) = rest.rsplit_once(" | ").unwrap();
        let needs: Vec<String> = needs
            .trim_end_matches(" |")
            .split('`')
            .enumerate()
            .filter(|(i, s)| i % 2 == 1 && !s.is_empty())
            .map(|(_, s)| s.to_owned())
            .collect();
        rows.insert(
            id.to_owned(),
            Row {
                episode: episode.to_owned(),
                needs,
            },
        );
    }
    rows
}

/// The episodes whose concepts the pilot ingest wrote (knowledge graph gaps
/// doc, Phase 3); every other concept stays a placeholder.
const PILOT_EPISODES: [&str; 3] = ["1.1", "1.2", "2.1"];

/// The subject folders of docs/specs/knowledge-graph.md.
const SUBJECTS: [&str; 14] = [
    "calculus",
    "deep-learning",
    "evaluation",
    "experiments-and-causality",
    "foundations",
    "information-theory",
    "language-models",
    "linear-algebra",
    "machine-learning",
    "numerics",
    "optimisation",
    "probability",
    "random-variables",
    "statistics",
];

fn slug(id: &str) -> &str {
    id.rsplit('/').next().unwrap()
}

#[test]
fn the_seed_bundle_is_valid_and_matches_the_concept_table() {
    let table = table();
    assert_eq!(table.len(), 158, "rows parsed from concepts.md");
    assert_eq!(table.values().map(|r| r.needs.len()).sum::<usize>(), 286);

    // The strict read: every folder has its index.md, slugs are unique.
    let bundle = read_bundle(&root().join("concepts")).unwrap();
    assert_eq!(bundle.len(), 158);
    let slugs: BTreeSet<&str> = bundle.iter().map(|c| slug(&c.id)).collect();
    let want: BTreeSet<&str> = table.keys().map(String::as_str).collect();
    assert_eq!(slugs, want);
    assert!(dangling_links(&bundle).is_empty());

    let by_id: BTreeMap<&str, &lelastslice_server::concepts::bundle::Concept> =
        bundle.iter().map(|c| (c.id.as_str(), c)).collect();
    for c in &bundle {
        let row = &table[slug(&c.id)];
        let mut got: Vec<&str> = c
            .relations
            .iter()
            .filter(|r| r.predicate == "needs")
            .map(|r| slug(&r.to_id))
            .collect();
        got.sort();
        let mut need: Vec<&str> = row.needs.iter().map(String::as_str).collect();
        need.sort();
        assert_eq!(got, need, "{}", c.id);
        for r in c.relations.iter().filter(|r| r.predicate != "needs") {
            assert_eq!(r.predicate, "needed_by", "{}", c.id);
            let dependent = by_id[r.to_id.as_str()];
            assert!(
                dependent
                    .relations
                    .iter()
                    .any(|d| d.predicate == "needs" && d.to_id == c.id),
                "{} needed_by {} is not the inverse of a needs",
                c.id,
                r.to_id
            );
        }
        assert_eq!(c.episodes.len(), 1, "{}", c.id);
        assert_eq!(c.episodes[0].course, "essential-maths");
        assert_eq!(c.episodes[0].episode, row.episode, "{}", c.id);
        assert!(c.description.is_some(), "{}", c.id);
        assert_eq!(c.status, "current");
        if c.body.contains("Placeholder") {
            assert!(c.citations.is_empty(), "{}", c.id);
            assert_eq!(c.trust_tier, "unverified");
            assert!(c.generated.is_none(), "{}", c.id);
        } else {
            // Written: only the pilot's concepts, each cited and stamped.
            assert!(
                PILOT_EPISODES.contains(&row.episode.as_str()),
                "{} is written but episode {} is not in the pilot",
                c.id,
                row.episode
            );
            assert!(!c.citations.is_empty(), "{} cites nothing", c.id);
            assert!(c.generated.is_some(), "{} has no generated stamp", c.id);
        }
    }
}

#[test]
fn the_concepts_sit_in_the_documented_subject_folders() {
    let bundle = read_concepts(&root().join("concepts")).unwrap();
    let mut by_folder: BTreeMap<&str, usize> = BTreeMap::new();
    for c in &bundle {
        let (folder, _) =
            c.id.split_once('/')
                .unwrap_or_else(|| panic!("{} is not in a subject folder", c.id));
        assert!(
            !c.id[folder.len() + 1..].contains('/'),
            "{} is nested",
            c.id
        );
        *by_folder.entry(folder).or_default() += 1;
    }
    let folders: Vec<&str> = by_folder.keys().copied().collect();
    assert_eq!(folders, SUBJECTS);
    assert!((8..=14).contains(&folders.len()));
    for (folder, n) in &by_folder {
        assert!(*n >= 3, "{folder} holds only {n}");
        assert!(*n < 25, "{folder} holds {n}; split it");
    }
}

#[test]
fn the_seed_graph_has_no_cycles() {
    // Kahn's algorithm over the needs links, as the table's own check did.
    // Only `needs`: each `needed_by` is its inverse, so a pair of them is a
    // loop by construction, not a cycle of prerequisites.
    let bundle = read_bundle(&root().join("concepts")).unwrap();
    let mut open: BTreeMap<&str, BTreeSet<&str>> = bundle
        .iter()
        .map(|c| {
            (
                c.id.as_str(),
                c.relations
                    .iter()
                    .filter(|r| r.predicate == "needs")
                    .map(|r| r.to_id.as_str())
                    .collect(),
            )
        })
        .collect();
    loop {
        let ready: Vec<&str> = open
            .iter()
            .filter(|(_, n)| n.is_empty())
            .map(|(id, _)| *id)
            .collect();
        if ready.is_empty() {
            break;
        }
        for id in &ready {
            open.remove(id);
        }
        for needs in open.values_mut() {
            for id in &ready {
                needs.remove(id);
            }
        }
    }
    assert!(open.is_empty(), "concepts on a cycle: {:?}", open.keys());
}

#[tokio::test]
async fn the_seed_bundle_indexes_with_every_link_resolved() {
    let db = TestDb::migrated().await;
    let bundle = read_bundle(&root().join("concepts")).unwrap();
    let links: usize = bundle.iter().map(|c| c.relations.len()).sum();
    let needs = bundle
        .iter()
        .flat_map(|c| &c.relations)
        .filter(|r| r.predicate == "needs")
        .count();
    let citations: usize = bundle.iter().map(|c| c.citations.len()).sum();
    let report = index_bundle(&db.conn, &root().join("concepts"), "test")
        .await
        .unwrap();
    assert_eq!(report.concepts, 158);
    assert_eq!(needs, 286);
    assert_eq!(report.links, links);
    assert_eq!(report.unresolved_links, 0);
    assert_eq!(report.episodes, 158);
    assert_eq!(report.citations, citations);
}
