//! Evaluate (gist 7.5): retrieval quality, measured. The bundle's own cases
//! in `evaluate.json` and a fixed set of off domain canaries run through the
//! same retrieval `context_for` uses; a case fails when the expected concept
//! does not seed first with confidence, or when a question the bundle does
//! not cover is answered with confidence. `concepts index` runs it after
//! every rebuild as a hard gate.

use std::path::Path;

use super::bundle::Concept;

/// The cases file's name, at the bundle root.
pub const CASES_FILE: &str = "evaluate.json";

/// One evaluation case, as written in `evaluate.json`.
#[derive(Debug, Clone, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(deny_unknown_fields)]
pub struct Case {
    /// The question asked.
    pub question: String,
    /// The concept that must seed first: an id, a root path or a slug.
    #[serde(
        rename = "expectSeed",
        default,
        skip_serializing_if = "Option::is_none"
    )]
    pub expect_seed: Option<String>,
    /// True when the bundle must say it has no confident match.
    #[serde(rename = "expectNoMatch", default, skip_serializing_if = "is_false")]
    pub expect_no_match: bool,
}

#[expect(
    clippy::trivially_copy_pass_by_ref,
    reason = "serde's skip_serializing_if passes the field by reference"
)]
fn is_false(b: &bool) -> bool {
    !*b
}

/// Off domain questions every bundle must decline (gist 7.5's canaries,
/// plus the false positives the gist found at 10.4 and 10.5).
pub const CANARIES: [&str; 6] = [
    "How do I fix a flat bicycle tire?",
    "What is a good sourdough bread recipe?",
    "How do I make a pasta sauce from fresh tomatoes?",
    "What is the airspeed velocity of an unladen swallow?",
    "How do I center a div in CSS?",
    "Who won the football world cup in 1966?",
];

/// Parse the text of `evaluate.json`: an array of cases, each with a
/// question and exactly one of `expectSeed` and `expectNoMatch: true`.
///
/// # Errors
///
/// Returns one message per problem.
pub fn parse_cases(text: &str) -> Result<Vec<Case>, Vec<String>> {
    let cases: Vec<Case> =
        serde_json::from_str(text).map_err(|e| vec![format!("not a JSON array of cases: {e}")])?;
    let mut problems = Vec::new();
    for (i, c) in cases.iter().enumerate() {
        if c.question.trim().is_empty() {
            problems.push(format!("case {}: the question is empty", i + 1));
        }
        if c.expect_seed.is_some() == c.expect_no_match {
            problems.push(format!(
                "case {} ({}): needs exactly one of expectSeed and expectNoMatch: true",
                i + 1,
                c.question
            ));
        }
    }
    if problems.is_empty() {
        Ok(cases)
    } else {
        Err(problems)
    }
}

/// Read `evaluate.json` from the bundle root: `Ok(None)` when there is none.
///
/// # Errors
///
/// Returns the problems when the file exists but cannot be read or parsed.
pub fn read_cases(dir: &Path) -> Result<Option<Vec<Case>>, Vec<String>> {
    let path = dir.join(CASES_FILE);
    if !path.exists() {
        return Ok(None);
    }
    let text = std::fs::read_to_string(&path)
        .map_err(|e| vec![format!("{CASES_FILE}: cannot read: {e}")])?;
    parse_cases(&text).map(Some).map_err(|ps| {
        ps.into_iter()
            .map(|p| format!("{CASES_FILE}: {p}"))
            .collect()
    })
}

/// The concept id an `expectSeed` names: an id, `/id.md`, or a unique slug.
pub fn resolve_seed<'a>(expect: &str, concepts: &'a [Concept]) -> Option<&'a str> {
    let id = expect
        .strip_prefix('/')
        .and_then(|p| p.strip_suffix(".md"))
        .unwrap_or(expect);
    if let Some(c) = concepts.iter().find(|c| c.id == id) {
        return Some(&c.id);
    }
    let mut by_slug = concepts.iter().filter(|c| c.slug() == id);
    match (by_slug.next(), by_slug.next()) {
        (Some(c), None) => Some(&c.id),
        _ => None,
    }
}

/// One `expectSeed` case per concept, its own title as the question: what
/// `concepts reindex` writes when a bundle has no `evaluate.json` yet, so it
/// never runs with no cases (gist 7.5). It exercises the exact title signal
/// only; curated questions are to be added by hand.
pub fn seed_cases(concepts: &[Concept]) -> Vec<Case> {
    concepts
        .iter()
        .filter(|c| c.status != "superseded")
        .map(|c| Case {
            question: c.title.clone(),
            expect_seed: Some(c.id.clone()),
            expect_no_match: false,
        })
        .collect()
}

/// One case's outcome.
#[derive(Debug, Clone, PartialEq)]
pub struct CaseResult {
    /// The question asked.
    pub question: String,
    /// True for a built in canary, false for a bundle case.
    pub canary: bool,
    /// The concept expected to seed first, resolved to its id when it exists.
    pub expected: Option<String>,
    /// The concept that did seed first, if any.
    pub got: Option<String>,
    /// The expected concept's place among the seeds, 1 first.
    pub rank: Option<usize>,
    /// Whether retrieval was confident.
    pub confident: bool,
    /// The signals behind that verdict: title, coverage, cosine.
    pub confidence: super::retrieve::Confidence,
    /// Whether the vector list took part for this case (`used`, `off`, ...).
    pub vectors: &'static str,
    /// Whether the case passed.
    pub passed: bool,
    /// Why it failed, in a few words; empty when it passed.
    pub note: String,
}

/// An evaluation run.
#[derive(Debug, Clone, PartialEq)]
pub struct Report {
    /// Every case, bundle cases first, then the canaries.
    pub results: Vec<CaseResult>,
    /// `expectSeed` cases run.
    pub seed_cases: usize,
    /// Of those, how many seeded the expected concept first, with confidence.
    pub seed_hits: usize,
    /// Mean reciprocal rank of the expected concept among the seeds.
    pub mrr: f64,
    /// No match cases run, canaries included.
    pub no_match_cases: usize,
    /// Of those, how many were declined.
    pub no_match_passed: usize,
}

impl Report {
    /// True when every case passed.
    pub fn passed(&self) -> bool {
        self.results.iter().all(|r| r.passed)
    }
}

/// Run `cases`, then the canaries, against the index.
///
/// # Errors
///
/// Returns the database error if a query fails.
pub async fn evaluate(
    db: &sea_orm::DatabaseConnection,
    cases: &[Case],
    today: chrono::NaiveDate,
    embeddings: &dyn super::retrieve::EmbeddingScorer,
) -> Result<Report, sea_orm::DbErr> {
    use sea_orm::FromQueryResult as _;

    #[derive(sea_orm::FromQueryResult)]
    struct Id {
        id: String,
    }

    let vocabulary = super::retrieve::load_vocabulary(db).await?;
    let all: Vec<(Case, bool)> = cases
        .iter()
        .cloned()
        .map(|c| (c, false))
        .chain(CANARIES.iter().map(|q| {
            (
                Case {
                    question: (*q).to_owned(),
                    expect_seed: None,
                    expect_no_match: true,
                },
                true,
            )
        }))
        .collect();
    let mut report = Report {
        results: Vec::new(),
        seed_cases: 0,
        seed_hits: 0,
        mrr: 0.0,
        no_match_cases: 0,
        no_match_passed: 0,
    };
    let mut reciprocal = 0.0;
    for (case, canary) in all {
        let policy = super::context::policy_for(&vocabulary, &case.question, today);
        let mut r = super::retrieve::retrieve(db, &case.question, &policy, embeddings).await?;
        // The gate, not a learner: one slow answer from the provider must not
        // decide a case, so a question whose vectors were unavailable is
        // asked once more. The learner path never retries.
        if matches!(r.vectors, super::retrieve::VectorStatus::Unavailable(_)) {
            r = super::retrieve::retrieve(db, &case.question, &policy, embeddings).await?;
        }
        let seeds: Vec<&str> = r
            .hits
            .iter()
            .filter(|h| h.hop == 0)
            .map(|h| h.id.as_str())
            .collect();
        let confident = r.confidence.confident && !seeds.is_empty();
        let got = seeds.first().map(|s| (*s).to_owned());
        let mut result = CaseResult {
            question: case.question.clone(),
            canary,
            expected: None,
            got,
            rank: None,
            confident,
            confidence: r.confidence,
            vectors: r.vectors.name(),
            passed: false,
            note: String::new(),
        };
        if let Some(want) = &case.expect_seed {
            report.seed_cases += 1;
            let key = want
                .strip_prefix('/')
                .and_then(|p| p.strip_suffix(".md"))
                .unwrap_or(want);
            // As lint's `resolve_seed`: an id, a root path, or a slug naming
            // exactly one concept. Two matches cannot happen while slugs are
            // unique, which the check and the `slug` column both enforce;
            // should they, the case is refused rather than guessed.
            let ids: Vec<String> = Id::find_by_statement(super::retrieve::stmt(
                "SELECT id FROM concept WHERE id = $1 OR slug = $1 ORDER BY id LIMIT 2",
                vec![key.into()],
            ))
            .all(db)
            .await?
            .into_iter()
            .map(|r| r.id)
            .collect();
            match ids.as_slice() {
                [] => result.note = format!("expects `{want}`, which names no concept"),
                [_, _, ..] => {
                    result.note = format!("expects `{want}`, which names more than one concept");
                }
                [id] => {
                    let id = id.clone();
                    result.rank = seeds.iter().position(|s| *s == id).map(|i| i + 1);
                    if let Some(k) = result.rank {
                        reciprocal += 1.0 / k as f64;
                    }
                    result.passed = confident && result.rank == Some(1);
                    if !result.passed {
                        result.note = match (&result.got, confident) {
                            (_, false) => "no confident match".to_owned(),
                            (Some(g), true) => format!("seeded `{g}` first"),
                            (None, true) => "nothing seeded".to_owned(),
                        };
                    }
                    if result.passed {
                        report.seed_hits += 1;
                    }
                    result.expected = Some(id);
                }
            }
        } else {
            report.no_match_cases += 1;
            result.passed = !confident;
            if result.passed {
                report.no_match_passed += 1;
            } else {
                result.note = format!(
                    "answered with confidence (title {}, coverage {}, cosine {})",
                    r.confidence.exact_title,
                    r.confidence
                        .coverage
                        .map_or("none".to_owned(), |c| format!("{c:.2}")),
                    r.confidence
                        .cosine
                        .map_or("none".to_owned(), |c| format!("{c:.2}"))
                );
            }
        }
        report.results.push(result);
    }
    if report.seed_cases > 0 {
        report.mrr = reciprocal / report.seed_cases as f64;
    }
    Ok(report)
}

/// Write [`seed_cases`] to `evaluate.json` when the bundle has none yet, so
/// it never runs with no cases. Returns how many were written; `None` when
/// the file exists already (curated cases are never replaced) or the bundle
/// does not read cleanly (the check reports why).
///
/// # Errors
///
/// Returns the I/O error if the file cannot be written.
pub fn write_seed_cases_if_missing(dir: &Path) -> std::io::Result<Option<usize>> {
    if dir.join(CASES_FILE).exists() {
        return Ok(None);
    }
    let Ok(concepts) = super::bundle::read_concepts(dir) else {
        return Ok(None);
    };
    let cases = seed_cases(&concepts);
    let text = serde_json::to_string_pretty(&cases).map_err(std::io::Error::other)?;
    std::fs::write(dir.join(CASES_FILE), format!("{text}\n"))?;
    Ok(Some(cases.len()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cases_parse_and_each_needs_exactly_one_expectation() {
        let ok = parse_cases(
            r#"[{"question": "What is a log?", "expectSeed": "foundations/logarithm"},
                {"question": "Sourdough?", "expectNoMatch": true}]"#,
        )
        .unwrap();
        assert_eq!(ok.len(), 2);
        assert!(ok[1].expect_no_match);
        for bad in [
            r#"[{"question": "q"}]"#,
            r#"[{"question": "q", "expectSeed": "a", "expectNoMatch": true}]"#,
            r#"[{"question": " ", "expectNoMatch": true}]"#,
            r#"[{"question": "q", "expectNoMatch": true, "colour": 1}]"#,
            r#"{"cases": []}"#,
            "not json",
        ] {
            assert!(parse_cases(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn a_missing_file_is_none_and_a_bad_one_names_itself() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(read_cases(dir.path()).unwrap(), None);
        std::fs::write(dir.path().join(CASES_FILE), "[").unwrap();
        let p = read_cases(dir.path()).unwrap_err();
        assert!(p[0].contains(CASES_FILE), "{p:?}");
    }

    #[test]
    fn written_cases_read_back_in_the_gists_key_names() {
        let c = vec![Case {
            question: "Logarithm".into(),
            expect_seed: Some("foundations/logarithm".into()),
            expect_no_match: false,
        }];
        let text = serde_json::to_string(&c).unwrap();
        assert_eq!(
            text,
            r#"[{"question":"Logarithm","expectSeed":"foundations/logarithm"}]"#
        );
        assert_eq!(parse_cases(&text).unwrap(), c);
    }
}
