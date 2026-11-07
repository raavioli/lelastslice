//! Lint (gist 7.3, with the checks of 7.6 and 7.7): a health check of a
//! bundle that already passes `concepts check`. It detects and never
//! rewrites. It runs on the bundle files, not the database: the bundle is
//! the source of truth and the check needs no database, so CI can run both.
//!
//! Two of the gist's checks are errors in `concepts check` instead, and so
//! never reach lint: a `superseded_by` naming no concept, and a
//! `superseded_by` cycle.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

use chrono::NaiveDate;

use super::bundle::{BundleError, Concept, REFERENCES_DIR, dangling_links, load_bundle};
use super::evaluate::{CASES_FILE, read_cases, resolve_seed};
use super::vocabulary::Vocabulary;

/// A bundle of at least this many concepts needs a negative eval case of
/// its own (gist 7.3).
pub const NEGATIVE_CASE_MIN_CONCEPTS: usize = 10;

/// One lint finding.
#[derive(Debug, Clone, PartialEq, Eq, PartialOrd, Ord)]
pub struct Finding {
    /// The check's name, as the gist names it.
    pub check: &'static str,
    /// The file it is about.
    pub file: String,
    /// What was found.
    pub message: String,
}

/// Every check, in the order findings are reported.
pub const CHECKS: [&str; 11] = [
    "orphan",
    "broken-target",
    "stale",
    "predicate-drift",
    "contradiction",
    "asymmetric-relation",
    "dangling-supersession",
    "asymmetric-supersession",
    "stale-eval-case",
    "missing-negative-eval-case",
    "unreviewed-reference",
];

/// Lint the bundle under `dir` as of `today`.
///
/// # Errors
///
/// Returns the [`BundleError`] when the bundle does not pass `concepts check`.
pub fn lint(dir: &Path, today: NaiveDate) -> Result<Vec<Finding>, BundleError> {
    let b = load_bundle(dir)?;
    let mut out = Vec::new();
    orphans(&b.concepts, &mut out);
    broken_targets(&b.concepts, &mut out);
    stale(&b.concepts, today, &mut out);
    predicate_drift(&b.vocabulary, &mut out);
    contradictions(&b.concepts, &b.vocabulary, &mut out);
    asymmetric_relations(&b.concepts, &b.vocabulary, &mut out);
    supersession(&b.concepts, &mut out);
    eval_cases(dir, &b.concepts, &mut out);
    unreviewed_references(dir, &b.concepts, &mut out);
    out.sort_by(|a, b| {
        let rank = |c: &str| CHECKS.iter().position(|x| *x == c).unwrap_or(CHECKS.len());
        rank(a.check)
            .cmp(&rank(b.check))
            .then_with(|| a.file.cmp(&b.file))
            .then_with(|| a.message.cmp(&b.message))
    });
    Ok(out)
}

fn file_of(id: &str) -> String {
    format!("{id}.md")
}

fn finding(check: &'static str, file: String, message: String) -> Finding {
    Finding {
        check,
        file,
        message,
    }
}

/// No relation from another concept points at it, and no other concept's
/// body links it in prose.
fn orphans(concepts: &[Concept], out: &mut Vec<Finding>) {
    let mut inbound: BTreeSet<&str> = BTreeSet::new();
    for c in concepts {
        for r in &c.relations {
            if r.to_id != c.id {
                inbound.insert(r.to_id.as_str());
            }
        }
    }
    for c in concepts {
        let target = format!("](/{}.md", c.id);
        let linked = inbound.contains(c.id.as_str())
            || concepts.iter().any(|o| {
                o.id != c.id
                    && o.body.match_indices(&target).any(|(i, m)| {
                        // The link ends there, or goes on to a fragment or query.
                        matches!(
                            o.body.get(i + m.len()..).and_then(|r| r.chars().next()),
                            Some(')' | '#' | '?')
                        )
                    })
            });
        if !linked {
            out.push(finding(
                "orphan",
                file_of(&c.id),
                "no relation and no prose link from another concept points here".to_owned(),
            ));
        }
    }
}

fn broken_targets(concepts: &[Concept], out: &mut Vec<Finding>) {
    for w in dangling_links(concepts) {
        let (file, message) = w.split_once(": ").unwrap_or(("", w.as_str()));
        out.push(finding(
            "broken-target",
            file.to_owned(),
            message.to_owned(),
        ));
    }
}

fn stale(concepts: &[Concept], today: NaiveDate, out: &mut Vec<Finding>) {
    for c in concepts {
        let Some(after) = c.stale_after.as_deref() else {
            continue;
        };
        if NaiveDate::parse_from_str(after, "%Y-%m-%d").is_ok_and(|d| today >= d) {
            out.push(finding(
                "stale",
                file_of(&c.id),
                format!(
                    "stale since {after}: check it against its sources and move the date or fix it"
                ),
            ));
        }
    }
}

/// Two declared predicates that differ only by case, `_` or `-`, or a
/// trailing `s`, are one word forking (gist 7.3: `invested_in` against
/// `invested-in`).
fn predicate_drift(vocabulary: &Vocabulary, out: &mut Vec<Finding>) {
    let key = |p: &str| p.to_lowercase().replace(['_', '-'], "");
    let names: Vec<&String> = vocabulary.predicates.keys().collect();
    for (i, a) in names.iter().enumerate() {
        for b in names.iter().skip(i + 1) {
            let (ka, kb) = (key(a), key(b));
            let inverse_pair = vocabulary
                .predicates
                .get(*a)
                .and_then(|p| p.inverse.as_deref())
                == Some(b.as_str());
            let near = ka == kb || format!("{ka}s") == kb || format!("{kb}s") == ka;
            if near && !inverse_pair {
                out.push(finding(
                    "predicate-drift",
                    super::vocabulary::VOCABULARY_FILE.to_owned(),
                    format!("`{a}` and `{b}` look like one predicate; keep one and rename the other's uses"),
                ));
            }
        }
    }
}

/// A predicate declared `single` with more than one object on one subject.
fn contradictions(concepts: &[Concept], vocabulary: &Vocabulary, out: &mut Vec<Finding>) {
    for c in concepts {
        let mut objects: BTreeMap<&str, BTreeSet<&str>> = BTreeMap::new();
        for r in &c.relations {
            if vocabulary
                .predicates
                .get(&r.predicate)
                .is_some_and(|p| p.single)
            {
                objects
                    .entry(r.predicate.as_str())
                    .or_default()
                    .insert(r.to_id.as_str());
            }
        }
        for (p, objs) in objects.iter().filter(|(_, o)| o.len() > 1) {
            let shown: Vec<String> = objs.iter().map(|o| format!("/{o}.md")).collect();
            out.push(finding(
                "contradiction",
                file_of(&c.id),
                format!(
                    "`{p}` holds one object, but this file gives {}",
                    shown.join(", ")
                ),
            ));
        }
    }
}

/// A relation whose predicate declares an inverse, to a concept that does
/// not assert the inverse back (gist 7.1 step 3, 9.1).
fn asymmetric_relations(concepts: &[Concept], vocabulary: &Vocabulary, out: &mut Vec<Finding>) {
    let by_id: BTreeMap<&str, &Concept> = concepts.iter().map(|c| (c.id.as_str(), c)).collect();
    for c in concepts {
        for r in &c.relations {
            let Some(inv) = vocabulary
                .predicates
                .get(&r.predicate)
                .and_then(|p| p.inverse.as_deref())
            else {
                continue;
            };
            let Some(target) = by_id.get(r.to_id.as_str()) else {
                continue;
            };
            if !target
                .relations
                .iter()
                .any(|t| t.predicate == inv && t.to_id == c.id)
            {
                out.push(finding(
                    "asymmetric-relation",
                    file_of(&c.id),
                    format!(
                        "{} /{}.md has no `{inv}` /{}.md back in /{}.md",
                        r.predicate, r.to_id, c.id, r.to_id
                    ),
                ));
            }
        }
    }
}

/// `supersedes` must name concepts, and both ends of a supersession must
/// say so (gist 7.7).
fn supersession(concepts: &[Concept], out: &mut Vec<Finding>) {
    let by_id: BTreeMap<&str, &Concept> = concepts.iter().map(|c| (c.id.as_str(), c)).collect();
    for c in concepts {
        for old in &c.supersedes {
            match by_id.get(old.id.as_str()) {
                None => out.push(finding(
                    "dangling-supersession",
                    file_of(&c.id),
                    format!("supersedes `{}`, which is not in the bundle", old.id),
                )),
                Some(o) if o.superseded_by.as_deref() != Some(c.id.as_str()) => out.push(finding(
                    "asymmetric-supersession",
                    file_of(&c.id),
                    format!(
                        "supersedes /{}.md, which does not say superseded_by /{}.md",
                        o.id, c.id
                    ),
                )),
                Some(_) => {}
            }
        }
        if let Some(new) = c.superseded_by.as_deref().and_then(|n| by_id.get(n))
            && !new.supersedes.iter().any(|r| r.id == c.id)
        {
            out.push(finding(
                "asymmetric-supersession",
                file_of(&c.id),
                format!(
                    "superseded_by /{}.md, which does not list it under supersedes",
                    new.id
                ),
            ));
        }
    }
}

/// The question set must parse, name concepts that exist, and, once the
/// bundle is big enough, include a negative case of its own (gist 7.3).
fn eval_cases(dir: &Path, concepts: &[Concept], out: &mut Vec<Finding>) {
    let cases = match read_cases(dir) {
        Ok(c) => c.unwrap_or_default(),
        Err(ps) => {
            for p in ps {
                out.push(finding("stale-eval-case", CASES_FILE.to_owned(), p));
            }
            return;
        }
    };
    for c in &cases {
        if let Some(seed) = &c.expect_seed
            && resolve_seed(seed, concepts).is_none()
        {
            out.push(finding(
                "stale-eval-case",
                CASES_FILE.to_owned(),
                format!(
                    "\"{}\" expects `{seed}`, which names no concept",
                    c.question
                ),
            ));
        }
    }
    if concepts.len() >= NEGATIVE_CASE_MIN_CONCEPTS && !cases.iter().any(|c| c.expect_no_match) {
        out.push(finding(
            "missing-negative-eval-case",
            CASES_FILE.to_owned(),
            format!(
                "{} concepts and no expectNoMatch case: add a question next to the bundle's subject that it does not cover",
                concepts.len()
            ),
        ));
    }
}

/// Every file under `references/`, as `references/...`, sorted.
fn reference_files(dir: &Path, rel: &str, out: &mut Vec<String>) {
    let Ok(entries) = std::fs::read_dir(dir.join(rel)) else {
        return;
    };
    for e in entries.flatten() {
        let name = e.file_name().to_string_lossy().into_owned();
        let Ok(kind) = e.file_type() else { continue };
        if name.starts_with('.') || kind.is_symlink() {
            continue;
        }
        let path = format!("{rel}/{name}");
        if kind.is_dir() {
            reference_files(dir, &path, out);
        } else {
            out.push(path);
        }
    }
}

/// A citation address as a bundle path: no leading `/`, no `#fragment`,
/// no `?query`.
fn local_path(url: &str) -> &str {
    let path = url.split(['#', '?']).next().unwrap_or(url);
    path.trim_start_matches('/')
}

/// A mirrored source no concept cites (gist 7.6): a prompt to look, not a
/// verdict.
fn unreviewed_references(dir: &Path, concepts: &[Concept], out: &mut Vec<Finding>) {
    let mut files = Vec::new();
    reference_files(dir, REFERENCES_DIR, &mut files);
    let cited: BTreeSet<&str> = concepts
        .iter()
        .flat_map(|c| c.citations.iter())
        .map(|c| local_path(&c.url))
        .collect();
    files.sort();
    for f in files {
        if !cited.contains(f.as_str()) {
            out.push(finding(
                "unreviewed-reference",
                f,
                "no concept cites this mirrored source; ingest it, or leave it if it was reviewed and kept for context".to_owned(),
            ));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VOCAB: &str = "types:\n  Concept: An idea.\npredicates:\n  needs:\n    meaning: Needs it first.\n    inverse: needed_by\n    weights: { general: 1 }\n  needed_by:\n    meaning: Is needed by it.\n    inverse: needs\n    weights: { general: 1 }\n  invested_in:\n    meaning: Put money in.\n    weights: { general: 1 }\n  investedin:\n    meaning: A typo of invested_in.\n    weights: { general: 1 }\n  born_in:\n    meaning: Place of birth.\n    single: true\n    weights: { general: 1 }\n  uses:\n    meaning: Uses it.\n    weights: { general: 1 }\n";

    fn write(dir: &Path, rel: &str, text: &str) {
        let path = dir.join(rel);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, text).unwrap();
    }

    fn concept(title: &str, extra: &str, body: &str) -> String {
        format!("---\ntype: Concept\ntitle: {title}\n{extra}---\n\n{body}\n")
    }

    fn bundle(files: &[(&str, String)]) -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        write(dir.path(), "vocabulary.yaml", VOCAB);
        for (rel, text) in files {
            write(dir.path(), rel, text);
        }
        super::super::bundle::write_indexes(dir.path()).unwrap();
        dir
    }

    fn day() -> NaiveDate {
        NaiveDate::parse_from_str("2026-11-06", "%Y-%m-%d").unwrap()
    }

    fn found(dir: &Path, check: &str) -> Vec<Finding> {
        lint(dir, day())
            .unwrap()
            .into_iter()
            .filter(|f| f.check == check)
            .collect()
    }

    fn files(f: &[Finding]) -> Vec<&str> {
        f.iter().map(|x| x.file.as_str()).collect()
    }

    #[test]
    fn an_orphan_has_no_inbound_relation_and_no_inbound_prose_link() {
        let dir = bundle(&[
            (
                "a.md",
                concept(
                    "A",
                    "relations:\n  - { predicate: uses, object: /b.md }\n",
                    "See [C](/c.md).",
                ),
            ),
            ("b.md", concept("B", "", "B.")),
            ("c.md", concept("C", "", "C.")),
            (
                "d.md",
                concept(
                    "D",
                    "",
                    "Links to itself: [D](/d.md). See [E, part 2](/e.md#part-2).",
                ),
            ),
            ("e.md", concept("E", "", "E.")),
        ]);
        assert_eq!(files(&found(dir.path(), "orphan")), ["a.md", "d.md"]);
    }

    #[test]
    fn a_broken_target_is_reported() {
        let dir = bundle(&[(
            "a.md",
            concept(
                "A",
                "relations:\n  - { predicate: uses, object: /ghost.md }\n",
                "A.",
            ),
        )]);
        let f = found(dir.path(), "broken-target");
        assert_eq!(files(&f), ["a.md"]);
        assert!(f[0].message.contains("ghost"), "{f:?}");
    }

    #[test]
    fn a_concept_past_its_stale_after_date_is_stale() {
        let dir = bundle(&[
            ("a.md", concept("A", "stale_after: \"2026-11-06\"\n", "A.")),
            ("b.md", concept("B", "stale_after: \"2026-11-07\"\n", "B.")),
        ]);
        assert_eq!(files(&found(dir.path(), "stale")), ["a.md"]);
    }

    #[test]
    fn near_duplicate_predicates_are_drift() {
        let dir = bundle(&[("a.md", concept("A", "", "A."))]);
        let f = found(dir.path(), "predicate-drift");
        assert_eq!(f.len(), 1, "{f:?}");
        assert!(
            f[0].message.contains("invested_in") && f[0].message.contains("investedin"),
            "{f:?}"
        );
        assert_eq!(f[0].file, "vocabulary.yaml");
    }

    #[test]
    fn two_objects_for_a_single_valued_predicate_contradict() {
        let dir = bundle(&[
            (
                "a.md",
                concept(
                    "A",
                    "relations:\n  - { predicate: born_in, object: /x.md }\n  - { predicate: born_in, object: /y.md }\n  - { predicate: uses, object: /x.md }\n  - { predicate: uses, object: /y.md }\n",
                    "A.",
                ),
            ),
            ("x.md", concept("X", "", "X.")),
            ("y.md", concept("Y", "", "Y.")),
        ]);
        let f = found(dir.path(), "contradiction");
        assert_eq!(files(&f), ["a.md"], "uses holds many objects; born_in one");
        assert!(f[0].message.contains("born_in"), "{f:?}");
    }

    #[test]
    fn a_relation_without_its_inverse_is_asymmetric() {
        let dir = bundle(&[
            (
                "a.md",
                concept(
                    "A",
                    "relations:\n  - { predicate: needs, object: /b.md }\n  - { predicate: needs, object: /c.md }\n  - { predicate: needs, object: /d.md }\n",
                    "A.",
                ),
            ),
            (
                "b.md",
                concept(
                    "B",
                    "relations:\n  - { predicate: needed_by, object: /a.md }\n",
                    "B.",
                ),
            ),
            ("c.md", concept("C", "", "C.")),
            // An inverse back to some other concept is not the inverse.
            (
                "d.md",
                concept(
                    "D",
                    "relations:\n  - { predicate: needed_by, object: /c.md }\n",
                    "D.",
                ),
            ),
        ]);
        let f = found(dir.path(), "asymmetric-relation");
        let shown: Vec<&str> = f.iter().map(|x| x.message.as_str()).collect();
        assert_eq!(files(&f), ["a.md", "a.md", "d.md"], "{shown:?}");
        assert!(
            shown.iter().any(|m| m.contains("/c.md has no `needed_by`")),
            "{shown:?}"
        );
        assert!(
            shown.iter().any(|m| m.contains("/d.md has no `needed_by`")),
            "{shown:?}"
        );
    }

    #[test]
    fn supersession_must_be_asserted_both_ways_and_resolve() {
        let dir = bundle(&[
            (
                "old.md",
                concept("Old", "status: superseded\nsuperseded_by: new\n", "O."),
            ),
            (
                "new.md",
                concept("New", "supersedes: [ghost, other]\n", "N."),
            ),
            ("other.md", concept("Other", "", "X.")),
        ]);
        assert_eq!(
            files(&found(dir.path(), "dangling-supersession")),
            ["new.md"]
        );
        let f = found(dir.path(), "asymmetric-supersession");
        // old -> new is not listed in new's supersedes; new lists other,
        // which is not superseded by new.
        assert_eq!(files(&f), ["new.md", "old.md"], "{f:?}");
    }

    #[test]
    fn eval_cases_must_parse_and_name_concepts_that_exist() {
        let dir = bundle(&[("a.md", concept("A", "", "A."))]);
        write(
            dir.path(),
            "evaluate.json",
            r#"[{"question": "A", "expectSeed": "a"}, {"question": "G", "expectSeed": "/ghost.md"}]"#,
        );
        let f = found(dir.path(), "stale-eval-case");
        assert_eq!(f.len(), 1, "{f:?}");
        assert!(f[0].message.contains("ghost"), "{f:?}");
        write(dir.path(), "evaluate.json", "[");
        assert_eq!(found(dir.path(), "stale-eval-case").len(), 1);
    }

    #[test]
    fn a_bundle_of_ten_concepts_needs_its_own_negative_case() {
        let ten: Vec<(String, String)> = (0..10)
            .map(|i| (format!("c{i}.md"), concept(&format!("C{i}"), "", "x")))
            .collect();
        let refs: Vec<(&str, String)> = ten.iter().map(|(a, b)| (a.as_str(), b.clone())).collect();
        let dir = bundle(&refs);
        assert_eq!(found(dir.path(), "missing-negative-eval-case").len(), 1);
        write(
            dir.path(),
            "evaluate.json",
            r#"[{"question": "Sourdough?", "expectNoMatch": true}]"#,
        );
        assert!(found(dir.path(), "missing-negative-eval-case").is_empty());
        // Nine concepts need none.
        let dir = bundle(&refs[..9]);
        assert!(found(dir.path(), "missing-negative-eval-case").is_empty());
    }

    #[test]
    fn a_reference_no_concept_cites_is_unreviewed() {
        let dir = bundle(&[(
            "a.md",
            concept(
                "A",
                "",
                "A.\n\n# Citations\n\n[1] [Mirrored](/references/cited.html)\n[2] [Web](https://example.org/x)\n[3] [Page](references/paper.pdf#page=3)\n[4] [Query](/references/data.csv?v=2)",
            ),
        )]);
        write(dir.path(), "references/cited.html", "x");
        write(dir.path(), "references/paper.pdf", "x");
        write(dir.path(), "references/data.csv", "x");
        write(dir.path(), "references/new.pdf", "x");
        assert_eq!(
            files(&found(dir.path(), "unreviewed-reference")),
            ["references/new.pdf"]
        );
    }

    #[test]
    fn a_bundle_that_fails_the_check_is_not_linted() {
        let dir = bundle(&[("a.md", concept("A", "", "A."))]);
        write(dir.path(), "b.md", "no frontmatter");
        assert!(lint(dir.path(), day()).is_err());
    }
}
