//! `context_for(question)`: the gist's deliverable (sections 6 and 7.2).
//! Retrieve under the gist's policy, then serialise for a model: compact fact
//! lines for the links walked, and the seeds' prose with their citations,
//! every line saying how far to trust it, all inside a character budget.
//! When nothing clears the confidence gate, it says so instead.

use std::collections::HashMap;

use chrono::NaiveDate;
use sea_orm::{DatabaseConnection, DbErr, FromQueryResult};

use super::intent::{Intent, detect};
use super::retrieve::{
    Confidence, EmbeddingScorer, Hit, Link, Policy, Superseded, load_vocabulary, placeholders,
    retrieve, stmt, strings,
};
use super::vocabulary::Vocabulary;

/// Seeds taken for a context block.
pub const CONTEXT_SEEDS: usize = 5;
/// Concepts considered for a context block, seeds and neighbours.
pub const CONTEXT_HITS: usize = 30;
/// What the block says when the bundle does not cover the question.
pub const NO_MATCH: &str = "No confident match in the concept bundle for this question.";

/// A context block and what went into it.
#[derive(Debug, Clone, PartialEq)]
pub struct Context {
    /// The block itself, at most the budget in characters.
    pub text: String,
    /// The question's intent.
    pub intent: Intent,
    /// The confidence verdict.
    pub confidence: Confidence,
    /// Whether anything cleared the confidence gate.
    pub confident: bool,
    /// Fact lines included.
    pub facts: usize,
    /// Seed passages included, whole or cut.
    pub passages: usize,
    /// Whether the vector list took part.
    pub vectors: super::retrieve::VectorStatus,
}

#[derive(FromQueryResult)]
struct CitationRow {
    concept_id: String,
    n: i32,
    title: String,
    url: String,
}

/// A concept's status as a marker, naming it: stale or superseded, or none.
fn marker(h: &Hit, today: NaiveDate) -> Option<String> {
    if h.status == "superseded" {
        let to = h.superseded_by.as_deref().unwrap_or("?");
        return Some(match h.superseded_at {
            Some(d) => format!("{} superseded by /{to}.md as of {d}", h.title),
            None => format!("{} superseded by /{to}.md", h.title),
        });
    }
    match (h.stale_after.filter(|d| today >= *d), &h.stale_reason) {
        (Some(d), _) => Some(format!("{} stale since {d}", h.title)),
        (None, Some(r)) if h.status == "stale" => Some(format!("{} stale: {r}", h.title)),
        (None, None) if h.status == "stale" => Some(format!("{} stale", h.title)),
        _ => None,
    }
}

/// One fact line: `- Subject predicate Object, as of D (trust: T; source: [n]
/// title; markers)`. The subject is the concept whose file asserts the link.
fn fact_line(
    link: &Link,
    by_id: &HashMap<&str, &Hit>,
    citations: &HashMap<String, Vec<CitationRow>>,
    today: NaiveDate,
) -> Option<String> {
    let (s, o) = (by_id.get(link.from.as_str())?, by_id.get(link.to.as_str())?);
    let mut line = format!("- {} {} {}", s.title, link.predicate, o.title);
    if let Some(d) = link.date {
        line.push_str(&format!(", as of {d}"));
    }
    let mut notes = vec![format!("trust: {}", s.trust_tier)];
    if let Some(n) = link.source
        && let Some(c) = citations
            .get(&s.id)
            .and_then(|cs| cs.iter().find(|c| c.n == n))
    {
        notes.push(format!("source: [{n}] {}", c.title));
    }
    notes.extend([s, o].into_iter().filter_map(|h| marker(h, today)));
    line.push_str(&format!(" ({})", notes.join("; ")));
    Some(line)
}

/// A seed's header line: title, id, trust and status.
fn passage_header(h: &Hit, today: NaiveDate) -> String {
    let mut notes = vec![h.id.clone(), format!("trust: {}", h.trust_tier)];
    if let Some(old) = &h.resolved_from {
        notes.push(format!("stands in for /{old}.md, which it superseded"));
    }
    if let Some(m) = marker(h, today) {
        // The header already names the concept.
        notes.push(
            m.strip_prefix(&format!("{} ", h.title))
                .unwrap_or(&m)
                .to_owned(),
        );
    }
    // The id is followed by a semicolon like every other note.
    format!("## {} ({})", h.title, notes.join("; "))
}

/// A seed passage: header, body cut to `words` words (all when `None`), then
/// its citations, each `[n] title <url>`.
fn passage(h: &Hit, cites: &[CitationRow], words: Option<usize>, today: NaiveDate) -> String {
    let body = match words {
        None => h.body.clone(),
        Some(n) => {
            let cut: Vec<&str> = h.body.split_whitespace().take(n).collect();
            format!("{} ...", cut.join(" "))
        }
    };
    let mut out = format!("{}\n{body}\n", passage_header(h, today));
    if !cites.is_empty() {
        out.push('\n');
        for c in cites {
            out.push_str(&format!("[{}] {} <{}>\n", c.n, c.title, c.url));
        }
    }
    out
}

/// The facts section then the background section, for what was chosen.
fn render(facts: &[String], passages: &[String]) -> String {
    let mut out = String::new();
    if !facts.is_empty() {
        out.push_str("Facts:\n");
        for f in facts {
            out.push_str(f);
            out.push('\n');
        }
    }
    if !passages.is_empty() {
        if !out.is_empty() {
            out.push('\n');
        }
        out.push_str("Background:\n");
        out.push_str(&passages.join("\n"));
    }
    out
}

/// The links to state, inverse pairs once: `A needs B` and `B needed_by A`
/// say one thing, and the first written is kept.
fn without_inverse_pairs<'a>(links: &'a [Link], vocabulary: &Vocabulary) -> Vec<&'a Link> {
    let mut kept: Vec<&Link> = Vec::new();
    for l in links {
        let inverse = vocabulary
            .predicates
            .get(&l.predicate)
            .and_then(|p| p.inverse.as_deref());
        let twin = kept.iter().any(|k| {
            inverse.is_some_and(|inv| k.predicate == inv && k.from == l.to && k.to == l.from)
        });
        if !twin {
            kept.push(l);
        }
    }
    kept
}

/// The retrieval policy of `context_for` and `evaluate`: the gist's
/// supersession, the vocabulary's weights for the question's intent.
pub fn policy_for<'a>(vocabulary: &'a Vocabulary, question: &str, today: NaiveDate) -> Policy<'a> {
    Policy {
        seeds: CONTEXT_SEEDS,
        limit: CONTEXT_HITS,
        superseded: Superseded::Gist,
        vocabulary: Some(vocabulary),
        intent: detect(question),
        today,
    }
}

/// Build the context block for `question` in at most `budget` characters.
///
/// The best seed's passage is chosen first, then the fact lines best first,
/// then the other seeds' passages; each is added whole if it fits. A passage
/// that does not fit is cut to the words that do, keeping its header and
/// citations; a fact line is never cut.
///
/// # Errors
///
/// Returns the database error if a query fails.
pub async fn context_for(
    db: &DatabaseConnection,
    question: &str,
    budget: usize,
    today: NaiveDate,
    embeddings: &dyn EmbeddingScorer,
) -> Result<Context, DbErr> {
    let vocabulary = load_vocabulary(db).await?;
    let policy = policy_for(&vocabulary, question, today);
    let intent = policy.intent;
    let r = retrieve(db, question, &policy, embeddings).await?;
    let mut ctx = Context {
        text: String::new(),
        intent,
        confidence: r.confidence,
        confident: r.confidence.confident && !r.hits.is_empty(),
        facts: 0,
        passages: 0,
        vectors: r.vectors.clone(),
    };
    if !ctx.confident {
        ctx.text = NO_MATCH.chars().take(budget).collect();
        return Ok(ctx);
    }

    let ids: Vec<&str> = r.hits.iter().map(|h| h.id.as_str()).collect();
    let mut citations: HashMap<String, Vec<CitationRow>> = HashMap::new();
    for c in CitationRow::find_by_statement(stmt(
        &format!(
            "SELECT concept_id, n, title, url FROM concept_citation \
             WHERE concept_id IN ({}) ORDER BY concept_id, n",
            placeholders(ids.len(), 1)
        ),
        strings(&ids),
    ))
    .all(db)
    .await?
    {
        citations.entry(c.concept_id.clone()).or_default().push(c);
    }
    let by_id: HashMap<&str, &Hit> = r.hits.iter().map(|h| (h.id.as_str(), h)).collect();
    let none: Vec<CitationRow> = Vec::new();
    let cites_of = |h: &Hit| citations.get(&h.id).unwrap_or(&none);

    // Facts best first: a link scores as its weaker end.
    let mut facts: Vec<(f64, String)> = without_inverse_pairs(&r.links, &vocabulary)
        .into_iter()
        .filter_map(|l| {
            let score = by_id
                .get(l.from.as_str())?
                .score
                .min(by_id.get(l.to.as_str())?.score);
            Some((score, fact_line(l, &by_id, &citations, today)?))
        })
        .collect();
    facts.sort_by(|a, b| b.0.total_cmp(&a.0).then_with(|| a.1.cmp(&b.1)));
    let seeds: Vec<&Hit> = r.hits.iter().filter(|h| h.hop == 0).collect();

    let mut chosen_facts: Vec<String> = Vec::new();
    let mut chosen_passages: Vec<String> = Vec::new();
    let fits = |f: &[String], p: &[String]| render(f, p).chars().count() <= budget;
    let add_passage = |h: &Hit, f: &[String], p: &mut Vec<String>| {
        let whole = passage(h, cites_of(h), None, today);
        let mut trial = p.clone();
        trial.push(whole);
        if fits(f, &trial) {
            *p = trial;
            return;
        }
        // The most words that fit, keeping the header and the citations.
        let total = h.body.split_whitespace().count();
        let (mut lo, mut hi) = (0usize, total);
        while lo < hi {
            let mid = (lo + hi).div_ceil(2);
            let mut t = p.clone();
            t.push(passage(h, cites_of(h), Some(mid), today));
            if fits(f, &t) { lo = mid } else { hi = mid - 1 }
        }
        if lo > 0 {
            p.push(passage(h, cites_of(h), Some(lo), today));
        }
    };

    if let Some(best) = seeds.first() {
        add_passage(best, &chosen_facts, &mut chosen_passages);
    }
    for (_, line) in facts {
        let mut trial = chosen_facts.clone();
        trial.push(line);
        if fits(&trial, &chosen_passages) {
            chosen_facts = trial;
        }
    }
    for h in seeds.iter().skip(1) {
        add_passage(h, &chosen_facts, &mut chosen_passages);
    }

    ctx.facts = chosen_facts.len();
    ctx.passages = chosen_passages.len();
    ctx.text = render(&chosen_facts, &chosen_passages);
    Ok(ctx)
}
