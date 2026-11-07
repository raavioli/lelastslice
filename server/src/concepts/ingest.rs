//! Ingest tooling (gist 7.1): the steps a person or an agent should not do
//! by hand. `write_inverses` asserts the inverse of every relation whose
//! predicate declares one, in the object's file (step 3); `append_log` adds
//! the dated `log.md` entry once the evaluate gate is clean (step 5); and
//! `rebuild_candidates` lists the concepts drawn from a mirrored source
//! (gist 7.6, step 1). Writing the prose and facts is the author's job.

use std::collections::{BTreeMap, BTreeSet};
use std::path::Path;

use super::bundle::{BundleError, Concept, REFERENCES_DIR, load_bundle};

/// One inverse written: into `file`, the line `{ predicate, object }`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Written {
    /// The concept file written to, `id.md`.
    pub file: String,
    /// The inverse predicate.
    pub predicate: String,
    /// The object, as a root path.
    pub object: String,
}

/// Write every missing inverse into its object's file. With `only`, a
/// missing inverse is written when its subject or its object is one of
/// those ids, so an ingest of some concepts asserts both directions of
/// their links and touches no unrelated pair. Returns what was written.
///
/// # Errors
///
/// Returns a [`BundleError`] when the bundle does not pass the check, a file
/// cannot be edited, or a written inverse is not there when the bundle is
/// read back.
pub fn write_inverses(
    dir: &Path,
    only: Option<&BTreeSet<String>>,
) -> Result<Vec<Written>, BundleError> {
    let b = load_bundle(dir)?;
    let by_id: BTreeMap<&str, &Concept> = b.concepts.iter().map(|c| (c.id.as_str(), c)).collect();
    let mut missing: BTreeMap<String, Vec<Written>> = BTreeMap::new();
    for c in &b.concepts {
        for r in &c.relations {
            let Some(inv) = b
                .vocabulary
                .predicates
                .get(&r.predicate)
                .and_then(|p| p.inverse.as_deref())
            else {
                continue;
            };
            let Some(target) = by_id.get(r.to_id.as_str()) else {
                continue;
            };
            if target
                .relations
                .iter()
                .any(|t| t.predicate == inv && t.to_id == c.id)
            {
                continue;
            }
            if only.is_some_and(|o| !o.contains(&c.id) && !o.contains(&target.id)) {
                continue;
            }
            let w = Written {
                file: format!("{}.md", target.id),
                predicate: inv.to_owned(),
                object: format!("/{}.md", c.id),
            };
            let list = missing.entry(target.id.clone()).or_default();
            if !list.contains(&w) {
                list.push(w);
            }
        }
    }
    // Every edit is made in memory first, so a file that cannot be edited
    // safely stops the run before anything is written.
    let mut edits: Vec<(std::path::PathBuf, String)> = Vec::new();
    let mut problems = Vec::new();
    for (id, adds) in &missing {
        let path = dir.join(format!("{id}.md"));
        let lines: Vec<String> = adds
            .iter()
            .map(|w| format!("  - {{ predicate: {}, object: {} }}", w.predicate, w.object))
            .collect();
        match std::fs::read_to_string(&path).ok().and_then(|t| insert_relations(&t, &lines)) {
            Some(text) => edits.push((path, text)),
            None => problems.push(format!(
                "{id}.md: its relations are not a plain block list (`relations:` then `  - {{ ... }}` lines), \
                 so the inverse cannot be added safely; add it by hand: {}",
                lines.join(" ")
            )),
        }
    }
    if !problems.is_empty() {
        return Err(BundleError { problems });
    }
    for (path, text) in &edits {
        std::fs::write(path, text).map_err(|e| BundleError {
            problems: vec![format!("{}: cannot write: {e}", path.display())],
        })?;
    }
    let written: Vec<Written> = missing.into_values().flatten().collect();
    // The postcondition: read the bundle back and find every inverse.
    let after = load_bundle(dir)?;
    let lost: Vec<String> = written
        .iter()
        .filter(|w| {
            let id = w.file.trim_end_matches(".md");
            let object = w.object.trim_start_matches('/').trim_end_matches(".md");
            !after.concepts.iter().any(|c| {
                c.id == id
                    && c.relations
                        .iter()
                        .any(|r| r.predicate == w.predicate && r.to_id == object)
            })
        })
        .map(|w| {
            format!(
                "{}: the inverse {} {} was written but does not read back",
                w.file, w.predicate, w.object
            )
        })
        .collect();
    if lost.is_empty() {
        Ok(written)
    } else {
        Err(BundleError { problems: lost })
    }
}

/// `text` with `lines` added to its frontmatter's `relations` block list, or
/// a new block before `episodes:` (else at the end of the frontmatter).
/// `None` when the relations are written in any other form.
fn insert_relations(text: &str, lines: &[String]) -> Option<String> {
    let rest = text.strip_prefix("---\n")?;
    let end = rest
        .find("\n---\n")
        .map(|i| i + 1)
        .or_else(|| rest.strip_suffix("---\n").map(str::len))?;
    let (front, after) = rest.split_at(end);
    let mut out: Vec<String> = front.lines().map(str::to_owned).collect();
    let starts = |l: &str| l.starts_with("relations:") || l.starts_with("relations ");
    let at = match out.iter().position(|l| starts(l)) {
        Some(i) => {
            if out.get(i).map(|l| l.trim_end()) != Some("relations:") {
                return None;
            }
            let mut last = i;
            while out
                .get(last + 1)
                .is_some_and(|l| l.starts_with("  - {") && l.trim_end().ends_with('}'))
            {
                last += 1;
            }
            if out
                .get(last + 1)
                .is_some_and(|l| l.starts_with(' ') || l.starts_with('-'))
            {
                return None;
            }
            last + 1
        }
        None => {
            let i = out
                .iter()
                .position(|l| l.starts_with("episodes:"))
                .unwrap_or(out.len());
            out.insert(i, "relations:".to_owned());
            i + 1
        }
    };
    for (k, l) in lines.iter().enumerate() {
        out.insert(at + k, l.clone());
    }
    Some(format!("---\n{}\n{after}", out.join("\n")))
}

/// Add `- message` under today's heading at the top of the bundle's root
/// `log.md` (newest first, no frontmatter, as OKF reserves it), creating the
/// file or the heading when missing.
///
/// # Errors
///
/// Returns the I/O error if the file cannot be read or written.
pub fn append_log(dir: &Path, date: &str, message: &str) -> std::io::Result<()> {
    let path = dir.join("log.md");
    // A bullet wrapped at 80 columns, continued two spaces in, with no line
    // starting like a block marker, so the log passes the bundle's markdownlint.
    let entry = super::bundle::wrap_words(message, "- ", "  ");
    let text = match std::fs::read_to_string(&path) {
        Ok(t) => t,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => "# Log\n".to_owned(),
        Err(e) => return Err(e),
    };
    let mut lines: Vec<String> = text.lines().map(str::to_owned).collect();
    let heading = format!("## {date}");
    match lines.iter().position(|l| l.starts_with("## ")) {
        Some(i) if lines.get(i) == Some(&heading) => {
            // Under today's heading, after its blank line (added when
            // missing): newest first.
            if lines.get(i + 1).is_none_or(|l| !l.is_empty()) {
                lines.insert(i + 1, String::new());
            }
            let at = (i + 2).min(lines.len());
            lines.splice(at..at, entry);
        }
        Some(i) => {
            let block: Vec<String> = [heading, String::new()]
                .into_iter()
                .chain(entry)
                .chain([String::new()])
                .collect();
            lines.splice(i..i, block);
        }
        None => {
            while lines.last().is_some_and(String::is_empty) {
                lines.pop();
            }
            lines.extend([String::new(), heading, String::new()]);
            lines.extend(entry);
        }
    }
    std::fs::write(&path, format!("{}\n", lines.join("\n")))
}

/// Concepts that cite a source mirrored under `references/` (gist 7.6): the
/// ones a rebuild from references may regenerate. Sorted by id.
pub fn rebuild_candidates(concepts: &[Concept]) -> Vec<(String, Vec<String>)> {
    let prefix = format!("{REFERENCES_DIR}/");
    concepts
        .iter()
        .filter_map(|c| {
            let refs: Vec<String> = c
                .citations
                .iter()
                .map(|x| {
                    x.url
                        .split(['#', '?'])
                        .next()
                        .unwrap_or(&x.url)
                        .trim_start_matches('/')
                })
                .filter(|u| u.starts_with(&prefix))
                .map(str::to_owned)
                .collect();
            (!refs.is_empty()).then(|| (c.id.clone(), refs))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    const VOCAB: &str = "types:\n  Concept: An idea.\npredicates:\n  needs:\n    meaning: Needs it first.\n    inverse: needed_by\n    weights: { general: 1 }\n  needed_by:\n    meaning: Is needed by it.\n    inverse: needs\n    weights: { general: 1 }\n  uses:\n    meaning: Uses it.\n    weights: { general: 1 }\n";

    fn write(dir: &Path, rel: &str, text: &str) {
        let path = dir.join(rel);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, text).unwrap();
    }

    fn read(dir: &Path, rel: &str) -> String {
        std::fs::read_to_string(dir.join(rel)).unwrap()
    }

    fn bundle(files: &[(&str, &str)]) -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        write(dir.path(), "vocabulary.yaml", VOCAB);
        for (rel, text) in files {
            write(dir.path(), rel, text);
        }
        super::super::bundle::write_indexes(dir.path()).unwrap();
        dir
    }

    const A: &str = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: needs, object: /s/b.md }\n  - { predicate: uses, object: /c.md }\nepisodes:\n  - { course: x, episode: \"1.1\" }\n---\n\nA.\n";
    const B: &str = "---\ntype: Concept\ntitle: B\n---\n\nB.\n";
    const C: &str = "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /s/b.md }\n---\n\nC.\n";

    #[test]
    fn a_missing_inverse_is_written_into_the_object_file() {
        let dir = bundle(&[("a.md", A), ("s/b.md", B), ("c.md", C)]);
        let w = write_inverses(dir.path(), None).unwrap();
        assert_eq!(
            w,
            [
                Written {
                    file: "s/b.md".into(),
                    predicate: "needed_by".into(),
                    object: "/a.md".into()
                },
                Written {
                    file: "s/b.md".into(),
                    predicate: "needed_by".into(),
                    object: "/c.md".into()
                },
            ]
        );
        let b = read(dir.path(), "s/b.md");
        assert!(b.starts_with("---\ntype: Concept\ntitle: B\nrelations:\n  - { predicate: needed_by, object: /a.md }\n  - { predicate: needed_by, object: /c.md }\n---\n"), "{b}");
        // uses declares no inverse, so c.md is untouched; a second run writes nothing.
        assert_eq!(read(dir.path(), "c.md"), C);
        assert!(write_inverses(dir.path(), None).unwrap().is_empty());
    }

    #[test]
    fn an_inverse_goes_after_the_existing_relations_and_before_other_keys() {
        let b = "---\ntype: Concept\ntitle: B\nrelations:\n  - { predicate: uses, object: /c.md }\nepisodes:\n  - { course: x, episode: \"1.1\" }\n---\n\nB.\n";
        let dir = bundle(&[("a.md", A), ("s/b.md", b), ("c.md", C)]);
        let only: BTreeSet<String> = ["a".to_owned()].into();
        let w = write_inverses(dir.path(), Some(&only)).unwrap();
        assert_eq!(w.len(), 1, "only a's link: {w:?}");
        assert_eq!(
            read(dir.path(), "s/b.md"),
            "---\ntype: Concept\ntitle: B\nrelations:\n  - { predicate: uses, object: /c.md }\n  - { predicate: needed_by, object: /a.md }\nepisodes:\n  - { course: x, episode: \"1.1\" }\n---\n\nB.\n"
        );
    }

    #[test]
    fn a_relations_block_it_cannot_edit_safely_is_refused() {
        let b = "---\ntype: Concept\ntitle: B\nrelations: [{ predicate: uses, object: /c.md }]\n---\n\nB.\n";
        let dir = bundle(&[("a.md", A), ("s/b.md", b), ("c.md", C)]);
        let e = write_inverses(dir.path(), None).unwrap_err();
        assert!(e.to_string().contains("s/b.md"), "{e}");
        assert_eq!(read(dir.path(), "s/b.md"), b, "nothing half written");
    }

    #[test]
    fn the_log_gets_newest_first_entries_under_a_dated_heading() {
        let dir = tempfile::tempdir().unwrap();
        append_log(dir.path(), "2026-11-05", "ingest: first").unwrap();
        append_log(dir.path(), "2026-11-06", "ingest: second").unwrap();
        append_log(dir.path(), "2026-11-06", "ingest: third").unwrap();
        assert_eq!(
            read(dir.path(), "log.md"),
            "# Log\n\n## 2026-11-06\n\n- ingest: third\n- ingest: second\n\n## 2026-11-05\n\n- ingest: first\n"
        );
    }

    #[test]
    fn a_heading_at_the_end_or_with_no_blank_line_still_takes_the_entry() {
        let dir = tempfile::tempdir().unwrap();
        write(dir.path(), "log.md", "# Log\n\n## 2026-11-06\n");
        append_log(dir.path(), "2026-11-06", "a").unwrap();
        assert_eq!(
            read(dir.path(), "log.md"),
            "# Log\n\n## 2026-11-06\n\n- a\n"
        );
        write(dir.path(), "log.md", "# Log\n\n## 2026-11-06\n- old\n");
        append_log(dir.path(), "2026-11-06", "b").unwrap();
        assert_eq!(
            read(dir.path(), "log.md"),
            "# Log\n\n## 2026-11-06\n\n- b\n- old\n"
        );
    }

    #[test]
    fn a_long_entry_is_wrapped_at_eighty_columns_so_the_log_lints() {
        let dir = tempfile::tempdir().unwrap();
        let message = "word ".repeat(40);
        append_log(dir.path(), "2026-11-06", message.trim()).unwrap();
        let log = read(dir.path(), "log.md");
        let entry: Vec<&str> = log.lines().skip(4).collect();
        assert!(entry.len() > 2, "{log}");
        assert!(entry[0].starts_with("- word"), "{log}");
        assert!(entry[1..].iter().all(|l| l.starts_with("  word")), "{log}");
        assert!(log.lines().all(|l| l.len() <= 80), "{log}");
        assert_eq!(
            entry
                .join(" ")
                .split_whitespace()
                .filter(|w| *w == "word")
                .count(),
            40
        );
    }

    #[test]
    fn a_wrapped_line_never_starts_like_a_list_item_or_a_heading() {
        for marker in ["-", "+", "*", "#", "##", ">", "1.", "2)"] {
            let dir = tempfile::tempdir().unwrap();
            // "- bb " and 75 characters fill line one, so the marker would
            // start line two; the word before it is carried down with it.
            let message = format!("bb {} {marker} next", "a".repeat(75));
            append_log(dir.path(), "2026-11-06", &message).unwrap();
            let log = read(dir.path(), "log.md");
            for line in log.lines().skip(5) {
                let first = line.trim_start().split(' ').next().unwrap();
                assert!(
                    !first.starts_with(['-', '+', '*', '#', '>']),
                    "{marker}: {log}"
                );
                assert!(
                    !first
                        .trim_end_matches(['.', ')'])
                        .chars()
                        .all(|c| c.is_ascii_digit()),
                    "{marker}: {log}"
                );
            }
            assert!(
                !log.contains('\\'),
                "the word before is carried, nothing escaped: {log}"
            );
            // With one word on the line above there is nothing to carry, so
            // the marker is escaped.
            let dir = tempfile::tempdir().unwrap();
            append_log(
                dir.path(),
                "2026-11-06",
                &format!("{} {marker} next", "a".repeat(78)),
            )
            .unwrap();
            let log = read(dir.path(), "log.md");
            assert!(
                log.lines().nth(5).unwrap().starts_with("  \\"),
                "{marker}: {log}"
            );
        }
    }

    #[test]
    fn rebuild_candidates_are_concepts_citing_a_mirrored_source() {
        let cited = "---\ntype: Concept\ntitle: M\n---\n\nM.\n\n# Citations\n\n[1] [Mirror](/references/paper.pdf#page=3)\n[2] [Web](https://example.org)\n";
        let web = "---\ntype: Concept\ntitle: W\n---\n\nW.\n\n# Citations\n\n[1] [Web](https://example.org)\n";
        let dir = bundle(&[("m.md", cited), ("w.md", web)]);
        let concepts = load_bundle(dir.path()).unwrap().concepts;
        assert_eq!(
            rebuild_candidates(&concepts),
            [("m".to_owned(), vec!["references/paper.pdf".to_owned()])]
        );
    }
}
