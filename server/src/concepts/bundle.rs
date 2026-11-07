//! Reading the OKF concept bundle from disk: one markdown file per concept,
//! YAML frontmatter with a top level `type`, a body, and an optional
//! `# Citations` section; folders by subject, each with an `index.md`. See
//! docs/specs/knowledge-graph.md for the shape and the rules checked here.

use std::collections::{BTreeMap, BTreeSet};
use std::path::{Path, PathBuf};

use super::vocabulary::{VOCABULARY_FILE, Vocabulary, read_vocabulary};

/// The trust tiers the `trust_tier` table is seeded with.
pub const TRUST_TIERS: [&str; 3] = ["human-reviewed", "machine-confirmed", "unverified"];
/// The statuses the `concept.status` check allows.
pub const STATUSES: [&str; 3] = ["current", "stale", "superseded"];

/// The folder at the bundle root that holds mirrored sources, not concepts.
pub const REFERENCES_DIR: &str = "references";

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
    /// The quoted ISO date the fact holds from (gist 4.3; never `on`).
    pub date: Option<String>,
    /// The number of the citation in this file the fact comes from.
    pub source: Option<i32>,
}

/// A reference to another concept: an id, or a bare slug not resolved yet.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Ref {
    /// A concept id, or a bare slug while `by_slug` is true.
    pub id: String,
    /// True while `id` is a bare slug.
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
    /// Frontmatter `tags`: lower case words, searched with the title.
    pub tags: Vec<String>,
    /// Who or what wrote the current content, and when (OKF 5.2).
    pub generated: Option<Stamp>,
    /// Who checked it, and when; decides which trust tiers are allowed.
    pub verified: Option<Stamp>,
    /// The quoted ISO date from which the concept counts as stale (OKF 5.5).
    pub stale_after: Option<String>,
    /// The date the successor replaced it, for a superseded concept (gist 7.7).
    pub superseded_at: Option<String>,
    /// The concepts this one replaces (gist 7.7), resolved like relations.
    pub supersedes: Vec<Ref>,
}

/// An actor and a time, as in OKF's `generated` and `verified`.
#[derive(Debug, Clone, PartialEq, Eq, serde::Deserialize)]
pub struct Stamp {
    /// The actor: `human:<name>` for a person, anything else for a program.
    pub by: String,
    /// An ISO 8601 date or date and time, quoted in the file.
    pub at: String,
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
    #[serde(default)]
    tags: Vec<serde_yaml_ng::Value>,
    generated: Option<serde_yaml_ng::Value>,
    verified: Option<serde_yaml_ng::Value>,
    stale_after: Option<String>,
    superseded_at: Option<String>,
    #[serde(default)]
    supersedes: Vec<String>,
}

#[derive(serde::Deserialize)]
struct RawRelation {
    predicate: String,
    object: String,
    date: Option<String>,
    source: Option<i32>,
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

/// Keys a YAML 1.1 reader takes for booleans (gist 10.1, the "Norway
/// problem"): `on: x` there is the key `true`. Refused at any depth.
const BOOLEAN_WORDS: [&str; 6] = ["on", "off", "yes", "no", "y", "n"];

fn boolean_keys(value: &serde_yaml_ng::Value, out: &mut Vec<String>) {
    use serde_yaml_ng::Value;
    match value {
        Value::Mapping(map) => {
            for (k, v) in map {
                match k {
                    Value::String(s) if BOOLEAN_WORDS.contains(&s.to_lowercase().as_str()) => {
                        out.push(format!(
                            "`{s}` is a boolean to a YAML 1.1 reader and is never a key; use `date` for a date"
                        ));
                    }
                    Value::Bool(b) => {
                        out.push(format!("the key `{b}` is a boolean; a key must be a word"));
                    }
                    _ => {}
                }
                boolean_keys(v, out);
            }
        }
        Value::Sequence(items) => items.iter().for_each(|v| boolean_keys(v, out)),
        Value::Tagged(t) => boolean_keys(&t.value, out),
        _ => {}
    }
}

/// Whether `s` starts with an ISO date, `dddd-dd-dd`.
fn starts_with_date(s: &str) -> bool {
    let b = s.as_bytes();
    b.len() >= 10
        && b.iter().take(10).enumerate().all(|(i, c)| match i {
            4 | 7 => *c == b'-',
            _ => c.is_ascii_digit(),
        })
}

/// Whether a plain scalar is wholly a date or a date and time, as a YAML 1.1
/// reader would type it: `2026-08-09`, `2026-08-09T10:00:00Z` or
/// `2026-08-09 10:00:00`.
fn looks_like_date(v: &str) -> bool {
    starts_with_date(v)
        && match v.get(10..) {
            Some("") => true,
            Some(rest) => {
                rest.starts_with(['T', 't', ' ']) && rest.contains(':') && !rest.contains(',')
            }
            None => false,
        }
}

/// Collects the plain, untagged scalars that are wholly a date.
#[derive(Default)]
struct DateScalars(Vec<String>);

impl yaml_rust2::parser::EventReceiver for DateScalars {
    fn on_event(&mut self, ev: yaml_rust2::parser::Event) {
        use yaml_rust2::parser::Event;
        use yaml_rust2::scanner::TScalarStyle;
        if let Event::Scalar(value, TScalarStyle::Plain, _, tag) = ev {
            // An explicit `!!str` tag makes it a string for every reader.
            let string_tag = tag.is_some_and(|t| t.suffix == "str");
            if !string_tag && looks_like_date(&value) {
                self.0.push(value);
            }
        }
    }
}

/// Unquoted date literals in frontmatter text (gist 10.2): every plain
/// scalar, key or value, that is wholly a date, found by a YAML parser so
/// block scalars, quotes, anchors and flow collections are read as YAML
/// reads them. Text the parser refuses is reported elsewhere.
fn unquoted_dates(front: &str) -> Vec<String> {
    let mut found = DateScalars::default();
    let mut parser = yaml_rust2::parser::Parser::new_from_str(front);
    if parser.load(&mut found, false).is_err() {
        return Vec::new();
    }
    found
        .0
        .into_iter()
        .map(|token| {
            format!(
                "the date {token} must be quoted (\"{token}\"), or a reader may parse it as a date object"
            )
        })
        .collect()
}

/// Whether `s` is an ISO 8601 date (`2026-11-06`) or an RFC 3339 date and
/// time (`2026-11-06T10:00:00Z`).
pub fn is_iso_date(s: &str) -> bool {
    if s.len() == 10 {
        chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
    } else {
        chrono::DateTime::parse_from_rfc3339(s).is_ok()
    }
}

/// A `generated` or `verified` value: `{ by, at }`, both non empty, `at` ISO.
fn parse_stamp(
    field: &str,
    value: &serde_yaml_ng::Value,
    problems: &mut Vec<String>,
) -> Option<Stamp> {
    let get = |k: &str| {
        value
            .get(k)
            .and_then(serde_yaml_ng::Value::as_str)
            .map(str::trim)
    };
    match (get("by"), get("at")) {
        (Some(by), Some(at)) if !by.is_empty() && is_iso_date(at) => Some(Stamp {
            by: by.to_owned(),
            at: at.to_owned(),
        }),
        _ => {
            problems.push(format!(
                "`{field}` must be {{ by: \"<actor>\", at: \"<ISO date>\" }}, both quoted strings"
            ));
            None
        }
    }
}

/// The trust tier a `verified` stamp allows (OKF 5.3, gist 4.2): none means
/// unverified, a `human:` actor means human reviewed, any other actor means
/// machine confirmed.
fn tier_for(verified: Option<&Stamp>) -> &'static str {
    match verified {
        None => "unverified",
        Some(v) if v.by.starts_with("human:") => "human-reviewed",
        Some(_) => "machine-confirmed",
    }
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
    boolean_keys(&value, &mut problems);
    problems.extend(unquoted_dates(front_text));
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
                    date: r.date.as_deref().map(str::trim).map(str::to_owned),
                    source: r.source,
                };
                if let Some(d) = rel
                    .date
                    .as_deref()
                    .filter(|d| !(d.len() == 10 && is_iso_date(d)))
                {
                    problems.push(format!(
                        "relation {} {}: date `{d}` must be a quoted ISO date such as \"2019-03-01\"",
                        rel.predicate, rel.to_id
                    ));
                }
                if relations.iter().any(|x: &Relation| {
                    x.predicate == rel.predicate && x.to_id == rel.to_id && x.by_slug == rel.by_slug
                }) {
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

    let mut tags = Vec::new();
    for t in &front.tags {
        match t.as_str().map(str::trim) {
            Some(tag) if is_slug(tag) => tags.push(tag.to_owned()),
            _ => problems.push(format!(
                "tag {} must be a lower case word of letters, digits and hyphens, quoted if it is a number",
                serde_yaml_ng::to_string(t).unwrap_or_default().trim()
            )),
        }
    }
    let generated = front
        .generated
        .as_ref()
        .and_then(|v| parse_stamp("generated", v, &mut problems));
    let verified = front
        .verified
        .as_ref()
        .and_then(|v| parse_stamp("verified", v, &mut problems));
    if front.verified.is_none() || verified.is_some() {
        let allowed = tier_for(verified.as_ref());
        if TRUST_TIERS.contains(&trust_tier.as_str()) && trust_tier != allowed {
            problems.push(match &verified {
                None => format!(
                    "trust_tier `{trust_tier}` needs a `verified` stamp saying who checked it and when"
                ),
                Some(v) => format!(
                    "trust_tier `{trust_tier}` does not match `verified` by `{}`, which allows `{allowed}`",
                    v.by
                ),
            });
        }
    }

    let iso_day = |field: &str, v: Option<String>, problems: &mut Vec<String>| {
        let v = v.map(|d| d.trim().to_owned())?;
        if v.len() == 10 && is_iso_date(&v) {
            Some(v)
        } else {
            problems.push(format!(
                "`{field}` `{v}` must be a quoted ISO date such as \"2027-01-01\""
            ));
            None
        }
    };
    let stale_after = iso_day("stale_after", front.stale_after, &mut problems);
    if front.superseded_at.is_some() && status != "superseded" {
        problems.push("`superseded_at` is only for status superseded".to_owned());
    }
    let superseded_at = iso_day("superseded_at", front.superseded_at, &mut problems);
    let mut supersedes = Vec::new();
    for raw in &front.supersedes {
        match reference(raw) {
            None => problems.push(format!(
                "supersedes `{raw}` must be a root path such as /calculus/jacobian.md or a slug"
            )),
            Some((target, by_slug)) if (by_slug && target == slug_of(id)) || target == id => {
                problems.push("a concept cannot supersede itself".to_owned());
            }
            Some((id, by_slug)) => supersedes.push(Ref { id, by_slug }),
        }
    }

    let (body, citations) = split_citations(after, &mut problems);
    for r in &relations {
        if let Some(n) = r.source
            && !citations.iter().any(|c| c.n == n)
        {
            problems.push(format!(
                "relation {} {}: source [{n}] is not a number under # Citations",
                r.predicate, r.to_id
            ));
        }
    }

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
            tags,
            generated,
            verified,
            stale_after,
            superseded_at,
            supersedes,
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
            // The root `references/` folder holds mirrored sources (gist 3,
            // 7.6): files cited by concepts, never concepts themselves.
            if folder.is_empty() && name == REFERENCES_DIR {
                continue;
            }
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
        for r in &mut c.supersedes {
            if r.by_slug
                && let Some(id) = unique.get(&r.id)
            {
                r.id = id.clone();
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
fn check_reserved(dir: &Path, scan: &Scan, concepts: &[Concept]) -> Vec<String> {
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
        for c in concepts.iter().filter(|c| parent_of(&c.id) == folder) {
            if let Some(note) = successor_note(c, concepts)
                && !text.contains(&format!("](/{}.md){note}", c.id))
            {
                problems.push(format!(
                    "{rel}: the entry for /{}.md must say{note}, since it is superseded \
                     (run `lelastslice-server concepts reindex`)",
                    c.id
                ));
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

/// Each concept's `type` and each relation's predicate against the
/// vocabulary: a word nobody declared, or one only proposed, is refused.
fn vocabulary_problems(concepts: &[Concept], vocabulary: &Vocabulary) -> Vec<String> {
    let mut problems = Vec::new();
    for c in concepts {
        if !vocabulary.types.contains_key(&c.kind) {
            problems.push(format!(
                "{}.md: type `{}` is not declared in {VOCABULARY_FILE}; declare it there to coin it",
                c.id, c.kind
            ));
        }
        for r in &c.relations {
            if vocabulary.proposed.contains_key(&r.predicate) {
                problems.push(format!(
                    "{}.md: predicate `{}` is proposed in {VOCABULARY_FILE} but not accepted yet",
                    c.id, r.predicate
                ));
            } else if !vocabulary.predicates.contains_key(&r.predicate) {
                problems.push(format!(
                    "{}.md: predicate `{}` is not declared in {VOCABULARY_FILE}; declare it there to coin it",
                    c.id, r.predicate
                ));
            }
        }
    }
    problems
}

/// Scan, parse and check a bundle; `reserved` adds the index.md and log.md rules.
fn checked(dir: &Path, reserved: bool) -> Result<Bundle, BundleError> {
    let scan = scan(dir)?;
    let (concepts, mut problems, between) = load(&scan);
    problems.extend(between);
    if reserved {
        problems.extend(check_reserved(dir, &scan, &concepts));
    }
    let vocabulary = match read_vocabulary(dir) {
        Ok(v) => {
            problems.extend(vocabulary_problems(&concepts, &v));
            v
        }
        Err(ps) => {
            problems.extend(ps);
            Vocabulary::default()
        }
    };
    if problems.is_empty() {
        Ok(Bundle {
            concepts,
            vocabulary,
        })
    } else {
        Err(BundleError { problems })
    }
}

/// Read every concept under `dir` and check them against each other and the
/// vocabulary, with no rule about index.md files. Sorted by id.
///
/// # Errors
///
/// Returns a [`BundleError`] when the folder cannot be read or any concept
/// is invalid or clashes with another or with the vocabulary.
pub fn read_concepts(dir: &Path) -> Result<Vec<Concept>, BundleError> {
    checked(dir, false).map(|b| b.concepts)
}

/// Read and fully check a bundle: the concepts, the vocabulary, and the
/// index.md and log.md rules. Sorted by id. This is what the indexer reads.
///
/// # Errors
///
/// Returns a [`BundleError`] when the folder cannot be read or any concept,
/// the vocabulary, an `index.md` or a `log.md` breaks a rule.
pub fn read_bundle(dir: &Path) -> Result<Vec<Concept>, BundleError> {
    checked(dir, true).map(|b| b.concepts)
}

/// A checked bundle: its concepts, sorted by id, and its vocabulary.
#[derive(Debug, Clone, PartialEq)]
pub struct Bundle {
    /// Every concept, sorted by id.
    pub concepts: Vec<Concept>,
    /// The parsed `vocabulary.yaml`.
    pub vocabulary: Vocabulary,
}

/// Read and fully check a bundle, vocabulary included.
///
/// # Errors
///
/// Returns a [`BundleError`] when anything [`read_bundle`] checks fails.
pub fn load_bundle(dir: &Path) -> Result<Bundle, BundleError> {
    checked(dir, true)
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
    wrap_words(text, "  ", "  ")
}

/// Whether a word at the start of a line would read as a Markdown block
/// marker: a list item, a heading or a quote.
fn is_block_marker(word: &str) -> bool {
    escape_line_start(word) != word
}

/// `text` wrapped at [`INDEX_WIDTH`] columns, the first line after
/// `first`, the others after `rest`. No line starts with a word that reads
/// as a Markdown block marker: the word before it is carried down with it
/// instead, so text such as a code span is not broken by an escape; only a
/// marker that cannot be avoided that way is escaped.
pub(crate) fn wrap_words(text: &str, first: &str, rest: &str) -> Vec<String> {
    let mut lines: Vec<Vec<&str>> = Vec::new();
    for word in text.split_whitespace() {
        let prefix = if lines.len() <= 1 { first } else { rest };
        let fits = lines.last().is_some_and(|l| {
            prefix.len() + l.iter().map(|w| w.len() + 1).sum::<usize>() + word.len() <= INDEX_WIDTH
        });
        if fits {
            if let Some(l) = lines.last_mut() {
                l.push(word);
            }
            continue;
        }
        let mut next = vec![word];
        // Carry words down while the new line would start with a marker and
        // the line above keeps at least one word.
        while next.first().is_some_and(|w| is_block_marker(w))
            && lines.last().is_some_and(|l| l.len() > 1)
        {
            if let Some(w) = lines.last_mut().and_then(Vec::pop) {
                next.insert(0, w);
            }
        }
        lines.push(next);
    }
    lines
        .iter()
        .enumerate()
        .map(|(i, l)| {
            let prefix = if i == 0 { first } else { rest };
            let mut words = l.iter();
            let head = words.next().map_or_else(String::new, |w| {
                // The first word of the first line is after the bullet in a
                // log, so only a later line, or an index line, can be a marker.
                if i == 0 && first.starts_with('-') {
                    (*w).to_owned()
                } else {
                    escape_line_start(w)
                }
            });
            let tail: Vec<&str> = words.copied().collect();
            if tail.is_empty() {
                format!("{prefix}{head}")
            } else {
                format!("{prefix}{head} {}", tail.join(" "))
            }
        })
        .collect()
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

/// A word that starts a wrapped line must not read as a Markdown block
/// marker (a list item `+`, `-`, `*`, `1.` or `1)`, a heading `#`, a quote
/// `>`); a backslash keeps it as text.
pub(crate) fn escape_line_start(word: &str) -> String {
    let digits = word.trim_end_matches(['.', ')']);
    let numbered = digits.len() < word.len()
        && !digits.is_empty()
        && digits.chars().all(|c| c.is_ascii_digit());
    if word.starts_with(['+', '-', '*', '#', '>']) || numbered {
        format!("\\{word}")
    } else {
        word.to_owned()
    }
}

/// For a superseded concept, its index entry's note naming and linking the
/// successor (gist 7.7): the entry stays, since it is real prior content.
fn successor_note(c: &Concept, concepts: &[Concept]) -> Option<String> {
    if c.status != "superseded" {
        return None;
    }
    let to = c.superseded_by.as_deref()?;
    let title = concepts
        .iter()
        .find(|n| n.id == to)
        .map_or(to, |n| n.title.as_str());
    Some(format!(
        " (superseded by [{}](/{to}.md))",
        escape_link_text(title)
    ))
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
            "- [{}](/{}.md){}\n",
            escape_link_text(&c.title),
            c.id,
            successor_note(c, concepts).unwrap_or_default()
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
verified: { by: \"agent/check\", at: \"2026-11-05\" }\n\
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
                    date: None,
                    source: None,
                },
                Relation {
                    predicate: "needs".into(),
                    to_id: "stats/p-value".into(),
                    by_slug: false,
                    date: None,
                    source: None,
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

    /// The vocabulary every test bundle starts with.
    const VOCAB: &str = "types:\n  Concept: An idea.\npredicates:\n  needs:\n    meaning: Needs it first.\n    weights: { general: 1 }\n  uses:\n    meaning: Uses it.\n    weights: { general: 1 }\nproposed:\n  illustrated_by: A kitchen mapping.\n";

    /// A bundle with the given files plus generated index.md files, and the
    /// test vocabulary unless the files bring their own.
    fn bundle_of(files: &[(&str, &str)]) -> tempfile::TempDir {
        let dir = tempfile::tempdir().unwrap();
        write(dir.path(), "vocabulary.yaml", VOCAB);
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
        for marker in ["+", "-", "*", "1.", "#", ">"] {
            let description = format!("{} {marker} b", "a".repeat(77));
            let text =
                format!("---\ntype: Concept\ntitle: T\ndescription: \"{description}\"\n---\nB\n");
            let dir = bundle_of(&[("s/t.md", &text)]);
            let sub = std::fs::read_to_string(dir.path().join("s/index.md")).unwrap();
            let continuation: Vec<&str> = sub.lines().skip(4).collect();
            assert!(!continuation.is_empty(), "{marker}: {sub}");
            for line in continuation {
                let first = line.trim_start().chars().next().unwrap();
                assert!(!"+-*#>".contains(first), "{marker}: {sub}");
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

    #[test]
    fn a_predicate_or_type_not_in_the_vocabulary_is_refused() {
        let undeclared = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: requires, object: /b.md }\n---\nB\n";
        let dir = bundle_of(&[("a.md", undeclared), ("b.md", MIN)]);
        let p = problems(dir.path());
        assert!(
            p.contains("a.md") && p.contains("requires") && p.contains("vocabulary"),
            "{p}"
        );

        let odd_type = "---\ntype: Recipe\ntitle: A\n---\nB\n";
        let dir = bundle_of(&[("a.md", odd_type)]);
        let p = problems(dir.path());
        assert!(p.contains("a.md") && p.contains("Recipe"), "{p}");

        // Declared words pass.
        let declared = undeclared.replace("requires", "uses");
        let dir = bundle_of(&[("a.md", &declared), ("b.md", MIN)]);
        assert!(read_bundle(dir.path()).is_ok());
    }

    #[test]
    fn a_proposed_predicate_cannot_be_used_until_it_is_accepted() {
        let a = "---\ntype: Concept\ntitle: A\nrelations:\n  - { predicate: illustrated_by, object: /b.md }\n---\nB\n";
        let dir = bundle_of(&[("a.md", a), ("b.md", MIN)]);
        let p = problems(dir.path());
        assert!(
            p.contains("illustrated_by") && p.contains("proposed"),
            "{p}"
        );
    }

    #[test]
    fn a_bundle_without_a_vocabulary_or_with_a_bad_one_is_refused() {
        let dir = bundle_of(&[("a.md", MIN)]);
        std::fs::remove_file(dir.path().join("vocabulary.yaml")).unwrap();
        assert!(problems(dir.path()).contains("vocabulary.yaml"));
        write(dir.path(), "vocabulary.yaml", "colours: [blue]\n");
        assert!(problems(dir.path()).contains("vocabulary.yaml"));
    }

    #[test]
    fn load_bundle_returns_the_vocabulary_with_the_concepts() {
        let dir = bundle_of(&[("a.md", MIN)]);
        let b = load_bundle(dir.path()).unwrap();
        assert_eq!(b.concepts.len(), 1);
        assert!(b.vocabulary.predicates.contains_key("needs"));
    }

    #[test]
    fn a_yaml_boolean_word_is_never_a_key() {
        // Gist 10.1: YAML 1.1 reads these as booleans, so `on: 2009` would
        // silently become the key `true` for some other reader of the bundle.
        for key in ["on", "off", "yes", "no", "y", "n", "On", "NO"] {
            let p = errs(&format!(
                "---\ntype: Concept\ntitle: C\n{key}: \"2009-07-06\"\n---\nB\n"
            ));
            assert!(has(&p, &format!("`{key}`")), "{key}: {p:?}");
        }
        // Nested inside a relation too.
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md, on: \"2009-07-06\" }\n---\nB\n",
        );
        assert!(has(&p, "`on`"), "{p:?}");
        // As a value it is only a word.
        assert!(
            parse_concept(
                "c",
                "---\ntype: Concept\ntitle: C\nstale_reason: on hold\n---\nB\n"
            )
            .is_ok()
        );
    }

    #[test]
    fn a_date_in_the_frontmatter_must_be_quoted() {
        // Gist 10.2: an unquoted date may be read as a date object.
        for line in [
            "colour_since: 2026-08-09",
            "colour_since: 2026-08-09T10:00:00Z",
            "dates: [2026-08-09]",
            "dates:\n  - 2026-08-09",
            "made: { by: x, at: 2026-08-09 }",
        ] {
            let p = errs(&format!("---\ntype: Concept\ntitle: C\n{line}\n---\nB\n"));
            assert!(has(&p, "2026-08-09") && has(&p, "quote"), "{line}: {p:?}");
        }
        for line in [
            "colour_since: \"2026-08-09\"",
            "colour_since: '2026-08-09T10:00:00Z'",
            "made: { by: x, at: \"2026-08-09\" }",
            "stale_reason: \"moved on 2026-08-09, see notes\"",
            "stale_reason: moved # [2026-08-09]",
        ] {
            let text = format!("---\ntype: Concept\ntitle: C\n{line}\n---\nB\n");
            assert!(parse_concept("c", &text).is_ok(), "{line}");
        }
        // Read by a YAML parser, so text that only looks like a date is fine:
        // inside a block scalar, a longer plain string, escaped quotes, an
        // explicit string tag.
        for front in [
            "notes: |\n  - 2026-08-09 was the day\n",
            "stale_reason: 2026-08-09, then moved",
            "stale_reason: \"say \\\"x\\\": 2026-08-09\"",
            "made_on: !!str 2026-08-09",
        ] {
            let text = format!("---\ntype: Concept\ntitle: C\n{front}\n---\nB\n");
            assert!(
                parse_concept("c", &text).is_ok(),
                "{front}: {:?}",
                parse_concept("c", &text).err()
            );
        }
        // And a date hidden behind an anchor, as a key, or on a flow
        // sequence's next line is still found.
        for front in [
            "made_on: &d 2026-08-09",
            "dates:\n  2026-08-09: launch",
            "dates: [a,\n  2026-08-09]",
            "made_on: 2026-08-09 10:00:00",
        ] {
            let p = errs(&format!("---\ntype: Concept\ntitle: C\n{front}\n---\nB\n"));
            assert!(has(&p, "2026-08-09") && has(&p, "quote"), "{front}: {p:?}");
        }
        // The body may hold any date it likes.
        assert!(
            parse_concept(
                "c",
                "---\ntype: Concept\ntitle: C\n---\nOn 2026-08-09 it changed.\n"
            )
            .is_ok()
        );
    }

    #[test]
    fn tags_generated_and_verified_are_read() {
        let c = parse_concept(
            "c",
            "---\ntype: Concept\ntitle: C\ntags: [logs, products]\ntrust_tier: human-reviewed\n\
             generated: { by: \"agent/claude-opus\", at: \"2026-11-06\" }\n\
             verified: { by: \"human:ravi\", at: \"2026-11-07T10:00:00Z\" }\n---\nB\n",
        )
        .unwrap();
        assert_eq!(c.tags, ["logs", "products"]);
        let g = c.generated.unwrap();
        assert_eq!(
            (g.by.as_str(), g.at.as_str()),
            ("agent/claude-opus", "2026-11-06")
        );
        assert_eq!(c.verified.unwrap().by, "human:ravi");
    }

    #[test]
    fn a_tag_is_a_lower_case_word_and_never_a_bare_number() {
        for tags in ["[2009]", "['Two Words']", "['']"] {
            let p = errs(&format!(
                "---\ntype: Concept\ntitle: C\ntags: {tags}\n---\nB\n"
            ));
            assert!(has(&p, "tag"), "{tags}: {p:?}");
        }
    }

    #[test]
    fn a_stamp_needs_who_and_an_iso_date() {
        for stamp in [
            "{ by: x }",
            "{ by: '', at: \"2026-11-06\" }",
            "{ by: x, at: \"yesterday\" }",
        ] {
            let p = errs(&format!(
                "---\ntype: Concept\ntitle: C\ngenerated: {stamp}\n---\nB\n"
            ));
            assert!(has(&p, "generated"), "{stamp}: {p:?}");
        }
    }

    #[test]
    fn the_trust_tier_agrees_with_who_verified_the_concept() {
        let file = |tier: &str, verified: &str| {
            format!("---\ntype: Concept\ntitle: C\ntrust_tier: {tier}\n{verified}---\nB\n")
        };
        let human = "verified: { by: \"human:ravi\", at: \"2026-11-06\" }\n";
        let model = "verified: { by: \"agent/claude-opus review\", at: \"2026-11-06\" }\n";
        assert!(parse_concept("c", &file("human-reviewed", human)).is_ok());
        assert!(parse_concept("c", &file("machine-confirmed", model)).is_ok());
        assert!(parse_concept("c", &file("unverified", "")).is_ok());
        for (tier, v) in [
            ("human-reviewed", ""),
            ("machine-confirmed", ""),
            ("machine-confirmed", human),
            ("human-reviewed", model),
            ("unverified", model),
        ] {
            let p = errs(&file(tier, v));
            assert!(has(&p, "verified"), "{tier} with {v:?}: {p:?}");
        }
    }

    #[test]
    fn stale_after_and_superseded_at_are_quoted_iso_dates() {
        let c = parse_concept(
            "c",
            "---\ntype: Concept\ntitle: C\nstale_after: \"2027-01-01\"\n---\nB\n",
        )
        .unwrap();
        assert_eq!(c.stale_after.as_deref(), Some("2027-01-01"));
        let p = errs("---\ntype: Concept\ntitle: C\nstale_after: \"soon\"\n---\nB\n");
        assert!(has(&p, "stale_after"), "{p:?}");
        let old = "---\ntype: Concept\ntitle: C\nstatus: superseded\nsuperseded_by: d\nsuperseded_at: \"1993-01-20\"\n---\nB\n";
        assert_eq!(
            parse_concept("c", old).unwrap().superseded_at.as_deref(),
            Some("1993-01-20")
        );
        let p = errs("---\ntype: Concept\ntitle: C\nsuperseded_at: \"1993-01-20\"\n---\nB\n");
        assert!(has(&p, "superseded_at"), "{p:?}");
        let p = errs(&old.replace("\"1993-01-20\"", "\"1993\""));
        assert!(has(&p, "superseded_at"), "{p:?}");
    }

    #[test]
    fn supersedes_lists_predecessors_and_resolves_slugs() {
        let new = "---\ntype: Concept\ntitle: New\nsupersedes: [old, /x/older.md]\n---\nB\n";
        let old =
            "---\ntype: Concept\ntitle: Old\nstatus: superseded\nsuperseded_by: new\n---\nB\n";
        let older = "---\ntype: Concept\ntitle: Older\nstatus: superseded\nsuperseded_by: /new.md\n---\nB\n";
        let dir = bundle_of(&[("new.md", new), ("y/old.md", old), ("x/older.md", older)]);
        let concepts = read_bundle(dir.path()).unwrap();
        let n = concepts.iter().find(|c| c.id == "new").unwrap();
        let got: Vec<&str> = n.supersedes.iter().map(|r| r.id.as_str()).collect();
        assert_eq!(got, ["y/old", "x/older"]);
        let p = errs("---\ntype: Concept\ntitle: C\nsupersedes: [c]\n---\nB\n");
        assert!(has(&p, "itself"), "{p:?}");
        let p = errs("---\ntype: Concept\ntitle: C\nsupersedes: ['Not A Path']\n---\nB\n");
        assert!(has(&p, "supersedes"), "{p:?}");
    }

    #[test]
    fn a_relation_may_carry_a_quoted_date_and_a_citation_as_its_source() {
        let c = parse_concept(
            "c",
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md, date: \"2019-03-01\", source: 2 }\n---\nB\n\n# Citations\n\n[1] [A](https://a.example)\n[2] [B](https://b.example)\n",
        )
        .unwrap();
        assert_eq!(c.relations[0].date.as_deref(), Some("2019-03-01"));
        assert_eq!(c.relations[0].source, Some(2));
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md, source: 3 }\n---\nB\n\n# Citations\n\n[1] [A](https://a.example)\n",
        );
        assert!(has(&p, "source") && has(&p, "[3]"), "{p:?}");
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md, date: \"March\" }\n---\nB\n",
        );
        assert!(has(&p, "date"), "{p:?}");
        // The same link with two dates is still one link listed twice.
        let p = errs(
            "---\ntype: Concept\ntitle: C\nrelations:\n  - { predicate: needs, object: /a.md, date: \"2019-03-01\" }\n  - { predicate: needs, object: /a.md, date: \"2020-03-01\" }\n---\nB\n",
        );
        assert!(has(&p, "twice"), "{p:?}");
    }

    #[test]
    fn the_references_folder_holds_mirrored_sources_not_concepts() {
        let dir = bundle_of(&[("a.md", MIN)]);
        write(
            dir.path(),
            "references/a-paper.md",
            "no frontmatter, a mirrored page",
        );
        write(dir.path(), "references/notes.html", "<p>x</p>");
        let ids: Vec<String> = read_bundle(dir.path())
            .unwrap()
            .into_iter()
            .map(|c| c.id)
            .collect();
        assert_eq!(ids, ["a"]);
        // Only at the root: a subject folder named references is a folder.
        write(dir.path(), "x/references/b.md", MIN);
        write_indexes(dir.path()).unwrap();
        let ids: Vec<String> = read_bundle(dir.path())
            .unwrap()
            .into_iter()
            .map(|c| c.id)
            .collect();
        assert_eq!(ids, ["a", "x/references/b"]);
    }

    #[test]
    fn a_superseded_concept_is_listed_with_its_successor() {
        let old = "---\ntype: Concept\ntitle: Old rule\nstatus: superseded\nsuperseded_by: /b/new.md\n---\nO\n";
        let new = "---\ntype: Concept\ntitle: New rule\nsupersedes: [old]\n---\nN\n";
        let dir = bundle_of(&[("a/old.md", old), ("b/new.md", new), ("a/same.md", MIN)]);
        let a = std::fs::read_to_string(dir.path().join("a/index.md")).unwrap();
        assert!(
            a.contains("- [Old rule](/a/old.md) (superseded by [New rule](/b/new.md))\n"),
            "{a}"
        );
        assert!(
            a.contains("- [T](/a/same.md)\n"),
            "a current one is unchanged: {a}"
        );
        assert!(read_bundle(dir.path()).is_ok());
        // An index that lists the old concept without its successor is stale.
        write(
            dir.path(),
            "a/index.md",
            &a.replace(" (superseded by [New rule](/b/new.md))", ""),
        );
        let p = problems(dir.path());
        assert!(
            p.contains("a/index.md") && p.contains("superseded by") && p.contains("/b/new.md"),
            "{p}"
        );
    }
}
