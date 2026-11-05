//! Reading the OKF concept bundle from disk: one markdown file per concept,
//! YAML frontmatter with a top level `type`, a body, and an optional
//! `# Citations` section; folders by subject, each with an `index.md`. See
//! docs/specs/knowledge-graph.md for the shape and the rules checked here.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

/// The trust tiers the `trust_tier` table is seeded with.
pub const TRUST_TIERS: [&str; 3] = ["human-reviewed", "machine-confirmed", "unverified"];
/// The statuses the `concept.status` check allows.
pub const STATUSES: [&str; 3] = ["current", "stale", "superseded"];

/// How `write_indexes` wraps a description under its link.
const INDEX_WIDTH: usize = 80;

/// A typed link from a concept to another, written under `relations` in the frontmatter.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Relation {
    /// The link type, for example `needs`.
    pub predicate: String,
    /// A concept id (`calculus/jacobian`). While `by_slug` is true it is a
    /// bare slug the bundle has not resolved (yet, or ever).
    pub to_id: String,
    /// True while `to_id` is a bare slug rather than a resolved concept id.
    pub by_slug: bool,
}

/// An episode that teaches or uses a concept, from the frontmatter `episodes`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct EpisodeRef {
    /// The course slug.
    pub course: String,
    /// The episode slug.
    pub episode: String,
    /// How the episode relates to the concept, for example teaches or uses.
    pub relation: String,
}

/// One numbered line of a concept's `# Citations` section.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Citation {
    /// The citation number as written: unique within the concept, not required
    /// to start at 1.
    pub n: i32,
    /// The citation text.
    pub title: String,
    /// The address cited.
    pub url: String,
}

/// One parsed concept file, checked against docs/specs/knowledge-graph.md.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Concept {
    /// The file path minus `.md`, folder included: `calculus/jacobian`.
    pub id: String,
    /// The frontmatter `type`.
    pub kind: String,
    /// The concept's title.
    pub title: String,
    /// One line for the folder's index.md.
    pub description: Option<String>,
    /// One of [`TRUST_TIERS`].
    pub trust_tier: String,
    /// One of [`STATUSES`].
    pub status: String,
    /// Why the concept is stale, when it is.
    pub stale_reason: Option<String>,
    /// The successor's id; a bare slug while `superseded_by_slug` is true.
    pub superseded_by: Option<String>,
    /// Whether `superseded_by` is still a bare slug.
    pub superseded_by_slug: bool,
    /// Typed links to other concepts.
    pub relations: Vec<Relation>,
    /// Episodes that teach or use the concept.
    pub episodes: Vec<EpisodeRef>,
    /// The text above the `# Citations` heading, which is what gets searched.
    pub body: String,
    /// The parsed `# Citations` entries, in file order.
    pub citations: Vec<Citation>,
    /// Lower case hex SHA 256 of the whole file.
    pub content_hash: String,
}

impl Concept {
    /// The file name minus `.md`: unique across the whole bundle, so a
    /// course can name a concept by it.
    pub fn slug(&self) -> &str {
        slug_of(&self.id)
    }
}

/// The last path segment of a concept id, which is the file name without `.md`.
pub fn slug_of(id: &str) -> &str {
    id.rsplit('/').next().unwrap_or(id)
}

/// Every problem found in a bundle, one line each, each naming its file.
#[derive(Debug, PartialEq, Eq)]
pub struct BundleError {
    /// One line per problem, each naming its file; never empty in a returned error.
    pub problems: Vec<String>,
}

impl std::fmt::Display for BundleError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}", self.problems.join("\n"))
    }
}

impl std::error::Error for BundleError {}

#[derive(serde::Deserialize)]
struct Front {
    title: Option<String>,
    description: Option<String>,
    trust_tier: Option<String>,
    status: Option<String>,
    stale_reason: Option<String>,
    superseded_by: Option<String>,
    #[serde(default)]
    relations: Vec<RawRelation>,
    #[serde(default)]
    episodes: Vec<RawEpisode>,
}

#[derive(serde::Deserialize)]
struct RawRelation {
    predicate: String,
    object: String,
}

#[derive(serde::Deserialize)]
struct RawEpisode {
    course: String,
    episode: String,
    relation: Option<String>,
}

/// Split `---` delimited frontmatter from the rest of the file.
fn split_frontmatter(text: &str) -> Option<(&str, &str)> {
    let rest = text.strip_prefix("---\n")?;
    if let Some(body) = rest.strip_prefix("---\n") {
        return Some(("", body));
    }
    if let Some(i) = rest.find("\n---\n") {
        return Some((&rest[..i], &rest[i + 5..]));
    }
    rest.strip_suffix("\n---").map(|front| (front, ""))
}

/// Whether any string in a YAML value holds a NUL character.
fn value_has_nul(value: &serde_yaml_ng::Value) -> bool {
    use serde_yaml_ng::Value;
    match value {
        Value::String(s) => s.contains('\0'),
        Value::Sequence(items) => items.iter().any(value_has_nul),
        Value::Mapping(map) => map
            .iter()
            .any(|(k, v)| value_has_nul(k) || value_has_nul(v)),
        Value::Tagged(t) => value_has_nul(&t.value),
        _ => false,
    }
}

/// A lower case word of letters, digits and hyphens: one path segment.
fn is_slug(s: &str) -> bool {
    !s.is_empty()
        && !s.starts_with('-')
        && s.chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
}

/// A bundle root path such as `/stats/p-value.md` as a concept id.
fn id_of_path(path: &str) -> Option<String> {
    let id = path.strip_prefix('/')?.strip_suffix(".md")?;
    id.split('/').all(is_slug).then(|| id.to_owned())
}

/// A reference to a concept: a root path (an id, `false`) or a bare slug
/// (`true`), which the bundle resolves through the unique slug rule.
fn reference(raw: &str) -> Option<(String, bool)> {
    if let Some(id) = id_of_path(raw) {
        Some((id, false))
    } else {
        is_slug(raw).then(|| (raw.to_owned(), true))
    }
}

/// `[n] [title](url)`.
fn parse_citation(line: &str) -> Option<Citation> {
    let rest = line.strip_prefix('[')?;
    let (n, rest) = rest.split_once(']')?;
    let n: i32 = n.trim().parse().ok()?;
    let rest = rest.trim_start().strip_prefix('[')?;
    let (title, rest) = rest.split_once("](")?;
    let url = rest.strip_suffix(')')?;
    if title.is_empty() || url.trim().is_empty() {
        return None;
    }
    Some(Citation {
        n,
        title: title.to_owned(),
        url: url.trim().to_owned(),
    })
}

fn hex_sha256(text: &str) -> String {
    use sha2::Digest as _;
    sha2::Sha256::digest(text.as_bytes())
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect()
}

/// Parse one concept file. `id` is the file path minus `.md`. Returns every
/// problem found in the file, not just the first.
///
/// # Errors
///
/// Returns every problem found in the file as a list of messages.
pub fn parse_concept(id: &str, text: &str) -> Result<Concept, Vec<String>> {
    // Postgres text cannot hold a NUL, whether it is written in the file or
    // produced by a YAML escape such as "\0".
    let nul = "the file contains a NUL byte, which the index cannot store";
    if text.contains('\0') {
        return Err(vec![nul.to_owned()]);
    }
    let Some((front_text, after)) = split_frontmatter(text) else {
        return Err(vec![
            "no frontmatter: the file must start with a --- block".to_owned(),
        ]);
    };
    let value: serde_yaml_ng::Value = match serde_yaml_ng::from_str(front_text) {
        Ok(v) => v,
        Err(e) => return Err(vec![format!("frontmatter is not valid YAML: {e}")]),
    };
    if value_has_nul(&value) {
        return Err(vec![nul.to_owned()]);
    }
    let mut problems = Vec::new();
    if !id.split('/').all(is_slug) {
        problems.push(
            "the file path must be lower case words of letters, digits and hyphens".to_owned(),
        );
    }
    let kind = match value.get("type").and_then(|t| t.as_str()) {
        Some(t) if !t.trim().is_empty() => t.trim().to_owned(),
        _ => {
            problems.push("frontmatter has no non empty top level `type`".to_owned());
            String::new()
        }
    };
    let front: Front = match serde_yaml_ng::from_value(value) {
        Ok(f) => f,
        Err(e) => {
            problems.push(format!(
                "a frontmatter field has the wrong shape ({e}); relations need predicate and \
                 object, episodes need course and episode (quote episode numbers like \"1.1\")"
            ));
            return Err(problems);
        }
    };

    let title = match front.title.as_deref().map(str::trim) {
        Some(t) if !t.is_empty() => t.to_owned(),
        _ => {
            problems.push("frontmatter has no `title`".to_owned());
            String::new()
        }
    };
    let trust_tier = front.trust_tier.unwrap_or_else(|| "unverified".to_owned());
    if !TRUST_TIERS.contains(&trust_tier.as_str()) {
        problems.push(format!(
            "trust_tier `{trust_tier}` is not one of {}",
            TRUST_TIERS.join(", ")
        ));
    }
    let status = front.status.unwrap_or_else(|| "current".to_owned());
    if !STATUSES.contains(&status.as_str()) {
        problems.push(format!(
            "status `{status}` is not one of {}",
            STATUSES.join(", ")
        ));
    }
    let (superseded_by, superseded_by_slug) = match front.superseded_by.as_deref() {
        None => (None, false),
        Some(raw) => match reference(raw) {
            None => {
                problems.push(format!(
                    "superseded_by `{raw}` must be a root path such as /calculus/jacobian.md or a slug"
                ));
                (None, false)
            }
            Some((target, by_slug)) => {
                if (by_slug && target == slug_of(id)) || target == id {
                    problems.push("a concept cannot supersede itself".to_owned());
                }
                (Some(target), by_slug)
            }
        },
    };
    if status == "superseded" && superseded_by.is_none() {
        problems.push("status superseded needs `superseded_by`".to_owned());
    }
    if status != "superseded" && front.superseded_by.is_some() {
        problems.push("`superseded_by` is only for status superseded".to_owned());
    }

    let mut relations = Vec::new();
    for r in front.relations {
        if r.predicate.trim().is_empty() {
            problems.push("a relation has an empty predicate".to_owned());
            continue;
        }
        match reference(&r.object) {
            None => problems.push(format!(
                "relation object `{}` must be a root path ending .md, such as \
                 /calculus/jacobian.md, or a slug",
                r.object
            )),
            Some((to_id, by_slug)) if (by_slug && to_id == slug_of(id)) || to_id == id => {
                problems.push("a concept cannot link to itself".to_owned());
            }
            Some((to_id, by_slug)) => {
                let rel = Relation {
                    predicate: r.predicate.trim().to_owned(),
                    to_id,
                    by_slug,
                };
                if relations.contains(&rel) {
                    problems.push(format!(
                        "relation {} {} is listed twice",
                        rel.predicate, rel.to_id
                    ));
                } else {
                    relations.push(rel);
                }
            }
        }
    }

    let mut episodes = Vec::new();
    for e in front.episodes {
        if e.course.trim().is_empty() || e.episode.trim().is_empty() {
            problems.push("an entry of `episodes` needs a non empty course and episode".to_owned());
            continue;
        }
        let course = e.course.trim().to_owned();
        let episode = e.episode.trim().to_owned();
        if episodes
            .iter()
            .any(|x: &EpisodeRef| x.course == course && x.episode == episode)
        {
            problems.push(format!("episode {course} {episode} is listed twice"));
            continue;
        }
        episodes.push(EpisodeRef {
            course,
            episode,
            relation: e.relation.unwrap_or_else(|| "teaches".to_owned()),
        });
    }

    let (body, citations) = split_citations(after, &mut problems);

    if problems.is_empty() {
        Ok(Concept {
            id: id.to_owned(),
            kind,
            title,
            description: front
                .description
                .map(|d| d.trim().to_owned())
                .filter(|d| !d.is_empty()),
            trust_tier,
            status,
            stale_reason: front.stale_reason,
            superseded_by,
            superseded_by_slug,
            relations,
            episodes,
            body,
            citations,
            content_hash: hex_sha256(text),
        })
    } else {
        Err(problems)
    }
}

/// The body above the `# Citations` heading, and the numbered entries below.
fn split_citations(after: &str, problems: &mut Vec<String>) -> (String, Vec<Citation>) {
    let mut body_lines = Vec::new();
    let mut citations: Vec<Citation> = Vec::new();
    let mut in_citations = false;
    for line in after.lines() {
        if !in_citations {
            if line.trim_end() == "# Citations" {
                in_citations = true;
            } else {
                body_lines.push(line);
            }
            continue;
        }
        if line.trim().is_empty() {
            continue;
        }
        match parse_citation(line.trim()) {
            Some(c) if citations.iter().any(|x| x.n == c.n) => {
                problems.push(format!("Citations: number [{}] is used twice", c.n));
            }
            Some(c) => citations.push(c),
            None => problems.push(format!(
                "Citations: `{line}` is not of the form `[n] [title](url)`"
            )),
        }
    }
    (body_lines.join("\n").trim().to_owned(), citations)
}

/// What is on disk under a bundle folder.
#[derive(Default)]
struct Scan {
    /// Concept files: id (path below the root minus `.md`) and location.
    files: Vec<(String, PathBuf)>,
    /// Every folder, as a path below the root; the root itself is "".
    folders: Vec<String>,
    /// Every reserved `index.md` and `log.md`, as a path below the root.
    reserved: Vec<String>,
}

fn join(folder: &str, name: &str) -> String {
    if folder.is_empty() {
        name.to_owned()
    } else {
        format!("{folder}/{name}")
    }
}

/// The folder a bundle path (`a/b/c` or `a/b/c.md`) sits in: `a/b`.
fn parent_of(path: &str) -> &str {
    path.rsplit_once('/').map_or("", |(parent, _)| parent)
}

/// Collect the concept files, folders and reserved files under `dir`. Hidden
/// files and folders are skipped; `index.md` and `log.md` are reserved by OKF
/// and are never concepts.
fn walk(dir: &Path, folder: &str, scan: &mut Scan) -> std::io::Result<()> {
    scan.folders.push(folder.to_owned());
    for entry in std::fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().into_owned();
        // file_type does not follow links: a symlink is neither a file nor a
        // folder here, so a link can neither loop the walk nor pull in files
        // from outside the bundle.
        let kind = entry.file_type()?;
        if name.starts_with('.') || kind.is_symlink() {
            continue;
        }
        if kind.is_dir() {
            walk(&path, &join(folder, &name), scan)?;
        } else if let Some(stem) = name.strip_suffix(".md") {
            if name == "index.md" || name == "log.md" {
                scan.reserved.push(join(folder, &name));
            } else {
                scan.files.push((join(folder, stem), path));
            }
        }
    }
    Ok(())
}

fn scan(dir: &Path) -> Result<Scan, BundleError> {
    let mut scan = Scan::default();
    walk(dir, "", &mut scan).map_err(|e| BundleError {
        problems: vec![format!(
            "{}: cannot read the bundle folder: {e}",
            dir.display()
        )],
    })?;
    scan.files.sort();
    scan.folders.sort();
    scan.reserved.sort();
    Ok(scan)
}

/// Parse every concept file, then check them against each other: slugs are
/// unique across the bundle, a bare slug resolves to the one concept that
/// has it, and a successor exists. Returns the concepts (sorted by id), the
/// problems of single files, and the problems between files.
fn load(scan: &Scan) -> (Vec<Concept>, Vec<String>, Vec<String>) {
    let mut concepts = Vec::new();
    let mut problems = Vec::new();
    for (id, path) in &scan.files {
        let shown = format!("{id}.md");
        let text = match std::fs::read_to_string(path) {
            Ok(t) => t,
            Err(e) => {
                problems.push(format!("{shown}: cannot read: {e}"));
                continue;
            }
        };
        match parse_concept(id, &text) {
            Ok(c) => concepts.push(c),
            Err(ps) => problems.extend(ps.into_iter().map(|p| format!("{shown}: {p}"))),
        }
    }

    let file_problems = std::mem::take(&mut problems);

    // One slug, one concept, whatever folder it is in.
    let mut by_slug: BTreeMap<&str, Vec<&str>> = BTreeMap::new();
    for (id, _) in &scan.files {
        by_slug.entry(slug_of(id)).or_default().push(id);
    }
    for (slug, ids) in &by_slug {
        if ids.len() > 1 {
            let shown: Vec<String> = ids.iter().map(|i| format!("{i}.md")).collect();
            problems.push(format!(
                "slug `{slug}` is used by more than one concept: {}",
                shown.join(", ")
            ));
        }
    }
    let unique: BTreeMap<String, String> = by_slug
        .iter()
        .filter_map(|(slug, ids)| match ids.as_slice() {
            [id] => Some((slug.to_string(), (*id).to_owned())),
            _ => None,
        })
        .collect();
    for c in &mut concepts {
        for r in &mut c.relations {
            if r.by_slug
                && let Some(id) = unique.get(&r.to_id)
            {
                r.to_id = id.clone();
                r.by_slug = false;
            }
        }
        if c.superseded_by_slug
            && let Some(target) = c.superseded_by.as_ref().and_then(|t| unique.get(t))
        {
            c.superseded_by = Some(target.clone());
            c.superseded_by_slug = false;
        }
    }
    // A relation written once as a slug and once as a path is the same link.
    for c in &concepts {
        let mut seen: BTreeSet<(&str, &str)> = BTreeSet::new();
        for r in &c.relations {
            if !seen.insert((r.predicate.as_str(), r.to_id.as_str())) {
                problems.push(format!(
                    "{}.md: relation {} {} is listed twice (once as a slug, once as a path)",
                    c.id, r.predicate, r.to_id
                ));
            }
        }
    }
    let ids: BTreeSet<&str> = concepts.iter().map(|c| c.id.as_str()).collect();
    for c in &concepts {
        if let Some(target) = &c.superseded_by {
            if !ids.contains(target.as_str()) {
                problems.push(format!(
                    "{}.md: superseded_by names `{target}`, which is not in the bundle",
                    c.id
                ));
            } else if *target == c.id {
                problems.push(format!("{}.md: a concept cannot supersede itself", c.id));
            }
        }
    }
    problems.extend(supersede_cycles(&concepts));
    (concepts, file_problems, problems)
}

/// Chains of `superseded_by` that loop back (a by b, b by a): no concept in
/// the loop would be current. A concept superseding itself is reported
/// elsewhere. Each loop is reported once.
fn supersede_cycles(concepts: &[Concept]) -> Vec<String> {
    let next: BTreeMap<&str, &str> = concepts
        .iter()
        .filter_map(|c| Some((c.id.as_str(), c.superseded_by.as_deref()?)))
        .collect();
    let mut reported: BTreeSet<&str> = BTreeSet::new();
    let mut out = Vec::new();
    for start in next.keys() {
        let mut path: Vec<&str> = vec![start];
        let mut at = *start;
        while let Some(&to) = next.get(at) {
            if let Some(i) = path.iter().position(|p| *p == to) {
                let cycle = path.get(i..).unwrap_or_default();
                let first = cycle.iter().min().copied().unwrap_or(to);
                if let [head, _, ..] = cycle
                    && reported.insert(first)
                {
                    let shown: Vec<String> = cycle.iter().map(|p| format!("{p}.md")).collect();
                    out.push(format!(
                        "superseded_by cycle: {} -> {}.md; no concept in it would be current",
                        shown.join(" -> "),
                        head
                    ));
                }
                break;
            }
            path.push(to);
            at = to;
        }
    }
    out
}

/// The index.md and log.md rules: every folder has an `index.md`; neither
/// reserved file has frontmatter, except the root index.md, which may carry
/// `okf_version` and nothing else; an index links every concept and every
/// subfolder it holds.
fn check_reserved(dir: &Path, scan: &Scan) -> Vec<String> {
    let mut problems = Vec::new();
    for folder in &scan.folders {
        let rel = join(folder, "index.md");
        let Ok(text) = std::fs::read_to_string(dir.join(&rel)) else {
            problems.push(format!(
                "{rel}: missing; every folder needs an index.md (run \
                 `lelastslice-server concepts reindex` to write them)"
            ));
            continue;
        };
        if text.starts_with("---") {
            let keys_ok = folder.is_empty()
                && split_frontmatter(&text)
                    .and_then(|(front, _)| {
                        serde_yaml_ng::from_str::<serde_yaml_ng::Mapping>(front).ok()
                    })
                    .is_some_and(|m| m.len() == 1 && m.contains_key("okf_version"));
            if !keys_ok {
                problems.push(if folder.is_empty() {
                    format!("{rel}: the root index.md may have frontmatter with okf_version only")
                } else {
                    format!("{rel}: an index.md must have no frontmatter")
                });
            }
        }
        for (id, _) in scan.files.iter().filter(|(id, _)| parent_of(id) == folder) {
            if !text.contains(&format!("](/{id}.md)")) {
                problems.push(format!("{rel}: does not link /{id}.md"));
            }
        }
        for sub in scan
            .folders
            .iter()
            .filter(|f| !f.is_empty() && parent_of(f) == folder)
        {
            if !text.contains(&format!("](/{sub}/index.md)")) {
                problems.push(format!("{rel}: does not link /{sub}/index.md"));
            }
        }
    }
    for rel in scan.reserved.iter().filter(|r| r.ends_with("log.md")) {
        let text = std::fs::read_to_string(dir.join(rel)).unwrap_or_default();
        if text.starts_with("---") {
            problems.push(format!("{rel}: a log.md must have no frontmatter"));
        }
    }
    problems
}

/// Read every concept under `dir` and check them against each other, with no
/// rule about index.md files. Sorted by id.
///
/// # Errors
///
/// Returns a [`BundleError`] when the folder cannot be read or any concept
/// is invalid or clashes with another.
pub fn read_concepts(dir: &Path) -> Result<Vec<Concept>, BundleError> {
    let scan = scan(dir)?;
    let (concepts, mut problems, between) = load(&scan);
    problems.extend(between);
    if problems.is_empty() {
        Ok(concepts)
    } else {
        Err(BundleError { problems })
    }
}

/// Read and fully check a bundle: the concepts, and the index.md and log.md
/// rules. Sorted by id. This is what the indexer reads.
///
/// # Errors
///
/// Returns a [`BundleError`] when the folder cannot be read or any concept,
/// `index.md` or `log.md` breaks a rule.
pub fn read_bundle(dir: &Path) -> Result<Vec<Concept>, BundleError> {
    let scan = scan(dir)?;
    let (concepts, mut problems, between) = load(&scan);
    problems.extend(between);
    problems.extend(check_reserved(dir, &scan));
    if problems.is_empty() {
        Ok(concepts)
    } else {
        Err(BundleError { problems })
    }
}

/// Links that name no concept in the bundle. OKF tolerates these (the
/// knowledge may not be written yet), so they are warnings, not errors: the
/// indexer stores them with `resolved = false` and search never follows them.
pub fn dangling_links(concepts: &[Concept]) -> Vec<String> {
    let ids: BTreeSet<&str> = concepts.iter().map(|c| c.id.as_str()).collect();
    let mut out = Vec::new();
    for c in concepts {
        for r in &c.relations {
            if !ids.contains(r.to_id.as_str()) {
                let target = if r.by_slug {
                    format!("slug `{}`", r.to_id)
                } else {
                    format!("/{}.md", r.to_id)
                };
                out.push(format!(
                    "{}.md: {} {target} names no concept in the bundle",
                    c.id, r.predicate
                ));
            }
        }
    }
    out
}

/// "language-models" as "Language models".
fn titleise(folder: &str) -> String {
    let words = folder
        .rsplit('/')
        .next()
        .unwrap_or(folder)
        .replace('-', " ");
    let mut chars = words.chars();
    chars
        .next()
        .map(|c| c.to_uppercase().collect::<String>() + chars.as_str())
        .unwrap_or_default()
}

/// `text` as lines of at most `INDEX_WIDTH` columns, each indented two spaces.
fn wrap(text: &str) -> Vec<String> {
    let mut lines: Vec<String> = Vec::new();
    for word in text.split_whitespace() {
        match lines.last_mut() {
            Some(line) if line.len() + 1 + word.len() <= INDEX_WIDTH => {
                line.push(' ');
                line.push_str(word);
            }
            _ => lines.push(format!("  {}", escape_line_start(word))),
        }
    }
    lines
}

/// Brackets and backslashes in a title would end or bend the Markdown link
/// around it.
fn escape_link_text(title: &str) -> String {
    let mut out = String::with_capacity(title.len());
    for c in title.chars() {
        if matches!(c, '\\' | '[' | ']') {
            out.push('\\');
        }
        out.push(c);
    }
    out
}

/// A word that starts a line must not read as a list marker (`+`, `-`, `*`,
/// `1.`) in Markdown; a backslash keeps it as text.
fn escape_line_start(word: &str) -> String {
    let digits = word.trim_end_matches(['.', ')']);
    let numbered = digits.len() < word.len()
        && !digits.is_empty()
        && digits.chars().all(|c| c.is_ascii_digit());
    if word.starts_with(['+', '-', '*']) || numbered {
        format!("\\{word}")
    } else {
        word.to_owned()
    }
}

/// The index.md text of one folder: its subfolders, then its concepts, each
/// a link with the description (if any) wrapped under it.
fn render_index(folder: &str, scan: &Scan, concepts: &[Concept]) -> String {
    let mut out = String::new();
    if folder.is_empty() {
        out.push_str("---\nokf_version: \"0.1\"\n---\n\n# Concepts\n\n");
    } else {
        out.push_str(&format!("# {}\n\n", titleise(folder)));
    }
    for sub in scan
        .folders
        .iter()
        .filter(|f| !f.is_empty() && parent_of(f) == folder)
    {
        out.push_str(&format!("- [{}](/{sub}/index.md)\n", titleise(sub)));
    }
    for c in concepts.iter().filter(|c| parent_of(&c.id) == folder) {
        out.push_str(&format!(
            "- [{}](/{}.md)\n",
            escape_link_text(&c.title),
            c.id
        ));
        if let Some(d) = &c.description {
            for line in wrap(d) {
                out.push_str(&line);
                out.push('\n');
            }
        }
    }
    out
}

/// Write an `index.md` into every folder of the bundle, replacing what is
/// there. Returns how many were written. It refuses while any concept file
/// does not parse (it would be left out of the index); problems between
/// files, such as a repeated slug, are for `read_bundle` to report.
///
/// # Errors
///
/// Returns a [`BundleError`] when the folder cannot be read or any concept
/// file does not parse.
pub fn write_indexes(dir: &Path) -> Result<usize, BundleError> {
    let scan = scan(dir)?;
    let (concepts, problems, _) = load(&scan);
    if !problems.is_empty() {
        return Err(BundleError { problems });
    }
    for folder in &scan.folders {
        let path = dir.join(join(folder, "index.md"));
        std::fs::write(&path, render_index(folder, &scan, &concepts)).map_err(|e| BundleError {
            problems: vec![format!("{}: cannot write: {e}", path.display())],
        })?;
    }
    Ok(scan.folders.len())
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = "---\n\
type: Concept\n\
title: Log of product\n\
trust_tier: machine-confirmed\n\
status: stale\n\
stale_reason: the source moved\n\
colour: blue\n\
relations:\n\
  - { predicate: needs, object: /logarithm.md }\n\
  - { predicate: needs, object: /stats/p-value.md }\n\
episodes:\n\
  - { course: essential-maths, episode: \"1.1\", relation: teaches }\n\
  - { course: essential-maths, episode: \"2.3\" }\n\
---\n\
\n\
# Log of product\n\
\n\
log(a * b) = log(a) + log(b).\n\
\n\
# Citations\n\
\n\
[1] [A book](https://example.org/book)\n\
[2] [A page (draft)](https://example.org/page_(draft))\n";

    fn errs(text: &str) -> Vec<String> {
        parse_concept("c", text).expect_err("should be rejected")
    }

    fn has(problems: &[String], needle: &str) -> bool {
        problems.iter().any(|p| p.contains(needle))
    }

    #[test]
    fn a_good_file_parses_to_every_field() {
        let c = parse_concept("log-of-product", GOOD).unwrap();
        assert_eq!(c.id, "log-of-product");
        assert_eq!(c.kind, "Concept");
        assert_eq!(c.title, "Log of product");
        assert_eq!(c.trust_tier, "machine-confirmed");
        assert_eq!(c.status, "stale");
        assert_eq!(c.stale_reason.as_deref(), Some("the source moved"));
        assert_eq!(c.superseded_by, None);
        assert_eq!(
            c.relations,
            vec![
                Relation {
                    predicate: "needs".into(),
                    to_id: "logarithm".into(),
                    by_slug: false,
                },
                Relation {
                    predicate: "needs".into(),
                    to_id: "stats/p-value".into(),
                    by_slug: false,
                },
            ]
        );
        assert_eq!(c.episodes.len(), 2);
        assert_eq!(c.episodes[0].episode, "1.1");
        assert_eq!(c.episodes[1].relation, "teaches", "relation defaults");
        assert_eq!(c.body, "# Log of product\n\nlog(a * b) = log(a) + log(b).");
        assert_eq!(c.citations.len(), 2);
        assert_eq!(c.citations[1].n, 2);
        assert_eq!(c.citations[1].title, "A page (draft)");
        assert_eq!(c.citations[1].url, "https://example.org/page_(draft)");
        assert_eq!(c.content_hash.len(), 64);
    }

    #[test]
    fn a_bare_slug_is_kept_as_a_slug_until_the_bundle_resolves_it() {
        let c = parse_concept(
            "x/c",
            "---\ntype: Concept\ntitle: C\ndescription: One line.\nrelations:\n  - { predicate: needs, object: logarithm }\n---\nB\n",
        )
        .unwrap();
        assert_eq!(c.description.as_deref(), Some("One line."));
        assert_eq!(c.relations[0].to_id, "logarithm");
        assert!(c.relations[0].by_slug);
    }

    #[test]
    fn defaults_are_unverified_and_current() {
        let c = parse_concept("c", "---\ntype: Concept\ntitle: C\n---\nBody.\n").unwrap();
        assert_eq!(c.trust_tier, "unverified");
        assert_eq!(c.status, "current");
        assert!(c.relations.is_empty() && c.episodes.is_empty() && c.citations.is_empty());
        assert_eq!(c.body, "Body.");
    }

    #[test]
    fn frontmatter_without_type_is_rejected() {
        let p = errs("---\ntitle: C\n---\nBody.\n");
        assert!(has(&p, "type"), "{p:?}");
    }

    #[test]
    fn an_empty_or_nested_type_is_rejected() {
        assert!(has(&errs("---\ntype: ''\ntitle: C\n---\nB\n"), "type"));
        assert!(has(
            &errs("---\nmetadata:\n  type: Concept\ntitle: C\n---\nB\n"),
            "type"
        ));
    }

    #[test]
    fn a_file_without_frontmatter_is_rejected() {
        let p = errs("# Just a heading\n\nNo frontmatter.\n");
        assert!(has(&p, "frontmatter"), "{p:?}");
    }

    #[test]
    fn unparseable_yaml_is_rejected() {
        let p = errs("---\ntype: [unclosed\n---\nB\n");
        assert!(has(&p, "frontmatter"), "{p:?}");
    }

    #[test]
    fn a_missing_title_is_rejected() {
        assert!(has(&errs("---\ntype: Concept\n---\nB\n"), "title"));
    }

    #[test]
    fn an_unknown_trust_tier_is_rejected() {
        let p = errs("---\ntype: Concept\ntitle: C\ntrust_tier: gold\n---\nB\n");
        assert!(has(&p, "trust_tier"), "{p:?}");
    }

    #[test]
    fn an_unknown_status_is_rejected() {
        let p = errs("---\ntype: Concept\ntitle: C\nstatus: old\n---\nB\n");
        assert!(has(&p, "status"), "{p:?}");
    }

    #[test]
    fn superseded_needs_a_successor_and_only_superseded_has_one() {
        let p = errs("---\ntype: Concept\ntitle: C\nstatus: superseded\n---\nB\n");
        assert!(has(&p, "superseded_by"), "{p:?}");
        let p = errs("---\ntype: Concept\ntitle: C\nsuperseded_by: d\n---\nB\n");
        assert!(has(&p, "superseded_by"), "{p:?}");
        let ok = parse_concept(
            "c",
            "---\ntype: Concept\ntitle: C\nstatus: superseded\nsuperseded_by: /d.md\n---\nB\n",
        )
        .unwrap();
        assert_eq!(ok.superseded_by.as_deref(), Some("d"));
    }

    #[test]
    fn a_concept_cannot_supersede_or_link_to_itself() {
        let p =
            errs("---\ntype: Concept\ntitle: C\nstatus: superseded\nsuperseded_by: c\n---\nB\n");
        assert!(has(&p, "itself"), "{p:?}");
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /c.md }\n---\nB\n",
        );
        assert!(has(&p, "itself"), "{p:?}");
    }

    #[test]
    fn a_relation_object_must_be_a_bundle_path() {
        for object in ["./logarithm.md", "/logarithm", "Has Space", "/a/", "/.md"] {
            let p = errs(&format!(
                "---\ntype: Concept\ntitle: C\nrelations:\n  - {{ predicate: needs, object: \"{object}\" }}\n---\nB\n"
            ));
            assert!(has(&p, "object"), "{object}: {p:?}");
        }
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: '', object: /a.md }\n---\nB\n",
        );
        assert!(has(&p, "predicate"), "{p:?}");
    }

    #[test]
    fn a_repeated_relation_or_episode_is_rejected() {
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md }\n  - { predicate: needs, object: /a.md }\n---\nB\n",
        );
        assert!(has(&p, "twice"), "{p:?}");
        let p = errs(
            "---\ntype: Concept\ntitle: C\nepisodes:\n  - { course: c, episode: \"1\" }\n  - { course: c, episode: \"1\", relation: uses }\n---\nB\n",
        );
        assert!(has(&p, "twice"), "{p:?}");
    }

    #[test]
    fn an_episode_needs_a_course_and_an_episode() {
        let p = errs(
            "---\ntype: Concept\ntitle: C\nepisodes:\n  - { course: essential-maths }\n---\nB\n",
        );
        assert!(has(&p, "episodes"), "{p:?}");
    }

    #[test]
    fn a_malformed_citation_line_is_rejected() {
        for line in ["see the book", "[x] [T](u)", "[1] T (u)", "[1] [T]()"] {
            let p = errs(&format!(
                "---\ntype: Concept\ntitle: C\n---\nB\n\n# Citations\n\n{line}\n"
            ));
            assert!(has(&p, "Citations"), "{line}: {p:?}");
        }
    }

    #[test]
    fn duplicate_citation_numbers_are_rejected() {
        let p =
            errs("---\ntype: Concept\ntitle: C\n---\nB\n\n# Citations\n\n[1] [A](a)\n[1] [B](b)\n");
        assert!(has(&p, "twice"), "{p:?}");
    }

    #[test]
    fn every_problem_in_a_file_is_reported() {
        let p = errs("---\nstatus: old\ntrust_tier: gold\n---\nB\n");
        assert!(p.len() >= 4, "{p:?}");
    }

    fn write(dir: &Path, rel: &str, text: &str) {
        let path = dir.join(rel);
        std::fs::create_dir_all(path.parent().unwrap()).unwrap();
        std::fs::write(path, text).unwrap();
    }

    const MIN: &str = "---\ntype: Concept\ntitle: T\n---\nBody.\n";

    /// A bundle with the given files plus generated index.md files.
    fn bundle_of(files: &[(&str, &str)]) -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        for (rel, text) in files {
            write(dir.path(), rel, text);
        }
        write_indexes(dir.path()).unwrap();
        dir
    }

    fn problems(dir: &Path) -> String {
        read_bundle(dir)
            .expect_err("should be rejected")
            .to_string()
    }

    #[test]
    fn read_bundle_walks_folders_and_the_id_carries_the_folder() {
        let dir = bundle_of(&[
            ("b.md", MIN),
            ("a.md", MIN),
            ("stats/p-value.md", MIN),
            ("stats/tests/t-test.md", MIN),
        ]);
        let ids: Vec<String> = read_bundle(dir.path())
            .unwrap()
            .into_iter()
            .map(|c| c.id)
            .collect();
        assert_eq!(ids, ["a", "b", "stats/p-value", "stats/tests/t-test"]);
    }

    #[test]
    fn index_and_log_files_are_never_concepts() {
        let dir = bundle_of(&[("a.md", MIN), ("sub/b.md", MIN)]);
        write(dir.path(), "log.md", "## 2026-11-05\n\n- started\n");
        write(dir.path(), "sub/log.md", "## 2026-11-05\n\n- started\n");
        write(dir.path(), ".hidden.md", "no frontmatter");
        write(dir.path(), ".git/x.md", "no frontmatter");
        write(dir.path(), "notes.txt", "not markdown");
        write(dir.path(), ".markdownlint.jsonc", "{}");
        let ids: Vec<String> = read_bundle(dir.path())
            .unwrap()
            .into_iter()
            .map(|c| c.id)
            .collect();
        assert_eq!(ids, ["a", "sub/b"]);
    }

    #[test]
    fn every_folder_needs_an_index_file() {
        let dir = bundle_of(&[("a.md", MIN), ("sub/b.md", MIN)]);
        std::fs::remove_file(dir.path().join("sub/index.md")).unwrap();
        let p = problems(dir.path());
        assert!(p.contains("sub/index.md") && p.contains("missing"), "{p}");

        let dir = bundle_of(&[("a.md", MIN)]);
        std::fs::remove_file(dir.path().join("index.md")).unwrap();
        let p = problems(dir.path());
        assert!(p.contains("index.md") && p.contains("missing"), "{p}");
    }

    #[test]
    fn an_index_file_may_not_have_frontmatter_except_okf_version_at_the_root() {
        let dir = bundle_of(&[("a.md", MIN), ("sub/b.md", MIN)]);
        // The generated root index carries okf_version and is accepted.
        let root = std::fs::read_to_string(dir.path().join("index.md")).unwrap();
        assert!(
            root.starts_with("---\nokf_version: \"0.1\"\n---\n"),
            "{root}"
        );
        assert!(read_bundle(dir.path()).is_ok());

        let sub = std::fs::read_to_string(dir.path().join("sub/index.md")).unwrap();
        assert!(!sub.starts_with("---"), "{sub}");
        write(
            dir.path(),
            "sub/index.md",
            &format!("---\ntitle: Sub\n---\n{sub}"),
        );
        let p = problems(dir.path());
        assert!(
            p.contains("sub/index.md") && p.contains("frontmatter"),
            "{p}"
        );

        write(dir.path(), "sub/index.md", &sub);
        write(
            dir.path(),
            "index.md",
            &root.replace("okf_version: \"0.1\"", "okf_version: \"0.1\"\ntype: Index"),
        );
        let p = problems(dir.path());
        assert!(p.contains("index.md") && p.contains("okf_version"), "{p}");
    }

    #[test]
    fn a_log_file_may_not_have_frontmatter() {
        let dir = bundle_of(&[("a.md", MIN)]);
        write(dir.path(), "log.md", "---\ntype: Log\n---\n## 2026-11-05\n");
        let p = problems(dir.path());
        assert!(p.contains("log.md") && p.contains("frontmatter"), "{p}");
    }

    #[test]
    fn an_index_must_link_every_concept_and_subfolder_it_holds() {
        let dir = bundle_of(&[("sub/b.md", MIN), ("sub/c.md", MIN)]);
        let sub = std::fs::read_to_string(dir.path().join("sub/index.md")).unwrap();
        let without_c: String = sub
            .lines()
            .filter(|l| !l.contains("/sub/c.md"))
            .map(|l| format!("{l}\n"))
            .collect();
        write(dir.path(), "sub/index.md", &without_c);
        let p = problems(dir.path());
        assert!(p.contains("sub/index.md") && p.contains("sub/c.md"), "{p}");

        write(dir.path(), "sub/index.md", &sub);
        let root = std::fs::read_to_string(dir.path().join("index.md")).unwrap();
        let without_sub: String = root
            .lines()
            .filter(|l| !l.contains("/sub/index.md"))
            .map(|l| format!("{l}\n"))
            .collect();
        write(dir.path(), "index.md", &without_sub);
        let p = problems(dir.path());
        assert!(p.contains("index.md") && p.contains("sub/index.md"), "{p}");
    }

    #[test]
    fn the_same_slug_in_two_folders_is_rejected() {
        let dir = bundle_of(&[("one/softmax.md", MIN), ("two/softmax.md", MIN)]);
        let p = problems(dir.path());
        assert!(
            p.contains("softmax") && p.contains("one/softmax") && p.contains("two/softmax"),
            "{p}"
        );
        // A different slug in each folder is fine.
        let dir = bundle_of(&[("one/softmax.md", MIN), ("two/logit.md", MIN)]);
        assert_eq!(read_bundle(dir.path()).unwrap().len(), 2);
    }

    #[test]
    fn read_bundle_reports_every_bad_file_by_name() {
        let dir = bundle_of(&[("ok.md", MIN)]);
        write(dir.path(), "no-type.md", "---\ntitle: T\n---\nB\n");
        write(dir.path(), "sub/plain.md", "no frontmatter at all");
        let text = problems(dir.path());
        assert!(text.contains("no-type.md"), "{text}");
        assert!(text.contains("sub/plain.md"), "{text}");
        assert!(!text.contains("ok.md:"), "{text}");
    }

    #[test]
    fn read_bundle_rejects_a_successor_that_does_not_exist() {
        let old =
            "---\ntype: Concept\ntitle: O\nstatus: superseded\nsuperseded_by: ghost\n---\nB\n";
        let dir = bundle_of(&[("old.md", old)]);
        let p = problems(dir.path());
        assert!(p.contains("ghost"), "{p}");
        write(dir.path(), "ghost.md", MIN);
        write_indexes(dir.path()).unwrap();
        assert_eq!(read_bundle(dir.path()).unwrap().len(), 2);
    }

    #[test]
    fn a_bare_slug_resolves_to_the_full_id_through_the_unique_slug_rule() {
        let a = "---\ntype: Concept\ntitle: A\nstatus: superseded\nsuperseded_by: new\n\
                 relations:\n  - { predicate: needs, object: jacobian }\n  - { predicate: needs, object: /calculus/gradient.md }\n---\nB\n";
        let dir = bundle_of(&[
            ("a.md", a),
            ("calculus/jacobian.md", MIN),
            ("calculus/gradient.md", MIN),
            ("other/new.md", MIN),
        ]);
        let concepts = read_bundle(dir.path()).unwrap();
        let a = concepts.iter().find(|c| c.id == "a").unwrap();
        let to: Vec<&str> = a.relations.iter().map(|r| r.to_id.as_str()).collect();
        assert_eq!(to, ["calculus/jacobian", "calculus/gradient"]);
        assert_eq!(a.superseded_by.as_deref(), Some("other/new"));
        assert!(dangling_links(&concepts).is_empty());
    }

    #[test]
    fn a_slug_that_names_the_concept_itself_is_a_self_link() {
        let a = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: needs, object: a }\n---\nB\n";
        let p = parse_concept("sub/a", a).unwrap_err();
        assert!(has(&p, "itself"), "{p:?}");
        // The same slug named from another folder is not a self link.
        assert!(parse_concept("other/b", a).is_ok());
    }

    #[test]
    fn a_link_to_a_concept_not_yet_written_is_kept_and_reported_as_a_warning() {
        let a = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: needs, object: /future.md }\n  - { predicate: needs, object: nowhere }\n---\nB\n";
        let dir = bundle_of(&[("a.md", a)]);
        let concepts = read_bundle(dir.path()).unwrap();
        assert_eq!(concepts[0].relations.len(), 2);
        let w = dangling_links(&concepts);
        assert_eq!(w.len(), 2, "{w:?}");
        assert!(w[0].contains("a.md") && w[0].contains("future"), "{w:?}");
        assert!(w[1].contains("nowhere"), "{w:?}");
    }

    #[test]
    fn read_bundle_of_a_missing_folder_is_an_error() {
        let dir = tempfile::tempdir().unwrap();
        let e = read_bundle(&dir.path().join("nope")).unwrap_err();
        assert!(e.to_string().contains("nope"), "{e}");
    }

    #[test]
    fn write_indexes_lists_each_folders_concepts_with_their_descriptions() {
        let described = "---\ntype: Concept\ntitle: Softmax\ndescription: Turns scores into probabilities.\n---\nB\n";
        let dir = bundle_of(&[("language-models/softmax.md", described), ("a.md", MIN)]);
        let sub = std::fs::read_to_string(dir.path().join("language-models/index.md")).unwrap();
        assert_eq!(
            sub,
            "# Language models\n\n- [Softmax](/language-models/softmax.md)\n  Turns scores into probabilities.\n"
        );
        let root = std::fs::read_to_string(dir.path().join("index.md")).unwrap();
        assert!(root.contains("](/language-models/index.md)"), "{root}");
        assert!(root.contains("](/a.md)"), "{root}");
    }

    #[test]
    fn write_indexes_wraps_long_descriptions_at_eighty_columns() {
        let long = format!(
            "---\ntype: Concept\ntitle: T\ndescription: {}\n---\nB\n",
            "word ".repeat(40)
        );
        let dir = bundle_of(&[("s/t.md", &long)]);
        let sub = std::fs::read_to_string(dir.path().join("s/index.md")).unwrap();
        assert!(sub.lines().count() > 4, "{sub}");
        assert!(sub.lines().all(|l| l.len() <= 80), "{sub}");
    }

    #[test]
    fn a_wrapped_line_never_starts_like_a_list_item() {
        // "+ b" would land at the start of a line and read as a new bullet.
        for marker in ["+", "-", "*", "1."] {
            let description = format!("{} {marker} b", "a".repeat(77));
            let text =
                format!("---\ntype: Concept\ntitle: T\ndescription: \"{description}\"\n---\nB\n");
            let dir = bundle_of(&[("s/t.md", &text)]);
            let sub = std::fs::read_to_string(dir.path().join("s/index.md")).unwrap();
            let continuation: Vec<&str> = sub.lines().skip(4).collect();
            assert!(!continuation.is_empty(), "{marker}: {sub}");
            for line in continuation {
                let first = line.trim_start().chars().next().unwrap();
                assert!(!"+-*".contains(first), "{marker}: {sub}");
                assert!(!line.trim_start().starts_with("1."), "{marker}: {sub}");
            }
        }
    }

    #[test]
    fn a_nul_byte_anywhere_in_a_file_is_rejected() {
        for text in [
            "---\ntype: Concept\ntitle: T\n---\nbefore\0after\n",
            // A YAML escape makes the NUL; the file itself has none.
            "---\ntype: Concept\ntitle: T\ndescription: \"a\\0b\"\n---\nB\n",
            "---\ntype: Concept\ntitle: T\n---\nB\n\n# Citations\n\n[1] [A\0](u)\n",
        ] {
            let p = errs(text);
            assert!(has(&p, "NUL"), "{p:?}");
        }
    }

    #[test]
    fn the_same_relation_written_as_a_slug_and_as_a_path_is_a_duplicate() {
        let a = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: needs, object: /calculus/gradient.md }\n  - { predicate: needs, object: gradient }\n---\nB\n";
        let dir = bundle_of(&[("a.md", a), ("calculus/gradient.md", MIN)]);
        let p = problems(dir.path());
        assert!(p.contains("a.md") && p.contains("twice"), "{p}");
        // Different predicates to the same concept are two links, not one.
        let b = a.replace(
            "predicate: needs, object: gradient",
            "predicate: uses, object: gradient",
        );
        let dir = bundle_of(&[("a.md", &b), ("calculus/gradient.md", MIN)]);
        assert!(read_bundle(dir.path()).is_ok());
    }

    #[test]
    fn a_supersede_cycle_is_rejected() {
        let node = |title: &str, next: &str| {
            format!(
                "---\ntype: Concept\ntitle: {title}\nstatus: superseded\nsuperseded_by: {next}\n---\nB\n"
            )
        };
        let dir = bundle_of(&[("a.md", &node("A", "b")), ("b.md", &node("B", "a"))]);
        let p = problems(dir.path());
        assert!(
            p.contains("cycle") && p.contains("a") && p.contains("b"),
            "{p}"
        );
        assert_eq!(p.matches("cycle").count(), 1, "reported once: {p}");

        let dir = bundle_of(&[
            ("a.md", &node("A", "b")),
            ("b.md", &node("B", "c")),
            ("c.md", &node("C", "a")),
        ]);
        assert!(problems(dir.path()).contains("cycle"));

        // A chain that ends at a current concept is fine.
        let dir = bundle_of(&[
            ("a.md", &node("A", "b")),
            ("b.md", &node("B", "c")),
            ("c.md", MIN),
        ]);
        assert!(read_bundle(dir.path()).is_ok());
    }

    #[test]
    fn brackets_in_a_title_are_escaped_in_the_index_link() {
        let t = "---\ntype: Concept\ntitle: \"Recall [at k] \\\\ more\"\n---\nB\n";
        let dir = bundle_of(&[("s/t.md", t)]);
        let sub = std::fs::read_to_string(dir.path().join("s/index.md")).unwrap();
        assert!(
            sub.contains("- [Recall \\[at k\\] \\\\ more](/s/t.md)"),
            "{sub}"
        );
        // And the index still passes its own check.
        assert!(read_bundle(dir.path()).is_ok());
    }

    #[cfg(unix)]
    #[test]
    fn symlinked_folders_and_files_are_not_followed() {
        let dir = bundle_of(&[("a.md", MIN), ("sub/b.md", MIN)]);
        // A loop back to the root, and a link to a folder outside the bundle.
        std::os::unix::fs::symlink("..", dir.path().join("sub/loop")).unwrap();
        let outside = tempfile::tempdir().unwrap();
        write(outside.path(), "x.md", MIN);
        std::os::unix::fs::symlink(outside.path(), dir.path().join("away")).unwrap();
        std::os::unix::fs::symlink(dir.path().join("a.md"), dir.path().join("sub/alias.md"))
            .unwrap();
        let ids: Vec<String> = read_bundle(dir.path())
            .unwrap()
            .into_iter()
            .map(|c| c.id)
            .collect();
        assert_eq!(ids, ["a", "sub/b"]);
    }

    #[test]
    fn write_indexes_is_idempotent_and_replaces_a_stale_index() {
        let dir = bundle_of(&[("s/t.md", MIN)]);
        let first = std::fs::read_to_string(dir.path().join("s/index.md")).unwrap();
        write(dir.path(), "s/index.md", "out of date");
        write_indexes(dir.path()).unwrap();
        assert_eq!(
            std::fs::read_to_string(dir.path().join("s/index.md")).unwrap(),
            first
        );
    }
}
