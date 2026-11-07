//! The bundle's vocabulary (gist section 8): every concept `type` and every
//! relation predicate a concept file may use, written down as it is coined,
//! in `vocabulary.yaml` at the bundle root. The vocabulary stays open (add a
//! line to coin a word) but governed: the check refuses a word nobody wrote
//! down. Each predicate also records its inverse (gist 9.1), whether it holds
//! one object per subject (for the contradiction lint, gist 7.3), and its
//! weight per question intent (gist 6.2, 6.3).

use std::collections::BTreeMap;
use std::path::Path;

use super::intent::Intent;

/// The vocabulary file's name, at the bundle root.
pub const VOCABULARY_FILE: &str = "vocabulary.yaml";

/// One declared predicate.
#[derive(Debug, Clone, PartialEq)]
pub struct Predicate {
    /// What a relation with this predicate says, in one line.
    pub meaning: String,
    /// The predicate the object asserts back (gist 9.1); the predicate itself
    /// when it is symmetric; `None` when it has no inverse.
    pub inverse: Option<String>,
    /// True when a subject holds at most one object for it, so two objects
    /// are a contradiction (gist 7.3).
    pub single: bool,
    /// Weight per intent, each in `(0, 1]`; `general` is always present and
    /// is the fallback for an intent not listed.
    pub weights: BTreeMap<Intent, f64>,
}

impl Predicate {
    /// The weight of this predicate for a question of `intent`.
    pub fn weight(&self, intent: Intent) -> f64 {
        self.weights
            .get(&intent)
            .or_else(|| self.weights.get(&Intent::General))
            .copied()
            .unwrap_or(1.0)
    }
}

/// The parsed `vocabulary.yaml`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct Vocabulary {
    /// Declared `type` values and what each is for.
    pub types: BTreeMap<String, String>,
    /// Declared predicates.
    pub predicates: BTreeMap<String, Predicate>,
    /// Names reserved for a proposal nobody has accepted yet: a file may not
    /// use them, and they may not also be declared.
    pub proposed: BTreeMap<String, String>,
}

impl Vocabulary {
    /// The weight of `predicate` followed in `direction` for `intent`. A link
    /// followed backwards (`in`) weighs as its declared inverse would, since
    /// that is what it says read from the other end; an undeclared predicate
    /// weighs 1.
    pub fn weight(&self, predicate: &str, backwards: bool, intent: Intent) -> f64 {
        let Some(p) = self.predicates.get(predicate) else {
            return 1.0;
        };
        let read_as = if backwards {
            p.inverse
                .as_deref()
                .and_then(|i| self.predicates.get(i))
                .unwrap_or(p)
        } else {
            p
        };
        read_as.weight(intent)
    }
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct RawVocabulary {
    #[serde(default)]
    types: BTreeMap<String, String>,
    #[serde(default)]
    predicates: BTreeMap<String, RawPredicate>,
    #[serde(default)]
    proposed: BTreeMap<String, String>,
}

#[derive(serde::Deserialize)]
#[serde(deny_unknown_fields)]
struct RawPredicate {
    meaning: String,
    inverse: Option<String>,
    #[serde(default)]
    single: bool,
    weights: BTreeMap<String, f64>,
}

/// A predicate name: lower case words of letters and digits joined by `_`.
fn is_predicate_name(s: &str) -> bool {
    !s.is_empty()
        && !s.starts_with('_')
        && !s.ends_with('_')
        && s.chars()
            .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '_')
}

/// Parse the text of `vocabulary.yaml`, reporting every problem found.
///
/// # Errors
///
/// Returns one message per problem: bad YAML, a bad name, an inverse that is
/// not declared or does not point back, a missing `general` weight, a weight
/// outside `(0, 1]`, an unknown intent, or a proposed name also declared.
pub fn parse_vocabulary(text: &str) -> Result<Vocabulary, Vec<String>> {
    let raw: RawVocabulary = match serde_yaml_ng::from_str(text) {
        Ok(r) => r,
        Err(e) => return Err(vec![format!("not a valid vocabulary: {e}")]),
    };
    let mut problems = Vec::new();
    for (name, meaning) in &raw.types {
        if name.trim().is_empty() || name.trim() != name {
            problems.push(format!(
                "type `{name}` must be a non empty name with no outer spaces"
            ));
        }
        if meaning.trim().is_empty() {
            problems.push(format!("type `{name}` needs a meaning"));
        }
    }
    let mut predicates = BTreeMap::new();
    for (name, p) in raw.predicates {
        if !is_predicate_name(&name) {
            problems.push(format!(
                "predicate `{name}` must be lower case letters and digits joined by _"
            ));
        }
        if p.meaning.trim().is_empty() {
            problems.push(format!("predicate `{name}` needs a meaning"));
        }
        let mut weights = BTreeMap::new();
        for (intent, w) in p.weights {
            let Some(i) = Intent::from_name(&intent) else {
                problems.push(format!(
                    "predicate `{name}`: `{intent}` is not an intent ({})",
                    Intent::ALL.map(Intent::name).join(", ")
                ));
                continue;
            };
            if !(w > 0.0 && w <= 1.0) {
                problems.push(format!(
                    "predicate `{name}`: weight {w} for {intent} must be above 0 and at most 1"
                ));
            }
            weights.insert(i, w);
        }
        if !weights.contains_key(&Intent::General) {
            problems.push(format!("predicate `{name}` needs a `general` weight"));
        }
        predicates.insert(
            name,
            Predicate {
                meaning: p.meaning,
                inverse: p.inverse,
                single: p.single,
                weights,
            },
        );
    }
    for (name, p) in &predicates {
        let Some(inv) = &p.inverse else { continue };
        match predicates.get(inv) {
            None => problems.push(format!(
                "predicate `{name}`: inverse `{inv}` is not declared"
            )),
            Some(back) if back.inverse.as_deref() != Some(name.as_str()) => {
                problems.push(format!(
                    "predicate `{name}`: inverse `{inv}` must point back with `inverse: {name}`"
                ));
            }
            Some(_) => {}
        }
    }
    for name in raw.proposed.keys() {
        if predicates.contains_key(name) || raw.types.contains_key(name) {
            problems.push(format!(
                "`{name}` is both declared and proposed; a proposal leaves `proposed` once accepted"
            ));
        }
    }
    if problems.is_empty() {
        Ok(Vocabulary {
            types: raw.types,
            predicates,
            proposed: raw.proposed,
        })
    } else {
        Err(problems)
    }
}

/// Read `vocabulary.yaml` from the bundle root.
///
/// # Errors
///
/// Returns the problems as lines naming the file, including a missing file.
pub fn read_vocabulary(dir: &Path) -> Result<Vocabulary, Vec<String>> {
    let text = std::fs::read_to_string(dir.join(VOCABULARY_FILE)).map_err(|e| {
        vec![format!(
            "{VOCABULARY_FILE}: cannot read ({e}); every bundle declares its types and predicates there"
        )]
    })?;
    parse_vocabulary(&text).map_err(|ps| {
        ps.into_iter()
            .map(|p| format!("{VOCABULARY_FILE}: {p}"))
            .collect()
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const GOOD: &str = "\
types:
  Concept: An idea of mathematics.
predicates:
  needs:
    meaning: The subject needs the object first.
    inverse: needed_by
    weights: { general: 1.0, usage: 0.4 }
  needed_by:
    meaning: The object needs the subject first.
    inverse: needs
    weights: { general: 0.6, usage: 1.0 }
  equals:
    meaning: Two names for one thing.
    inverse: equals
    single: true
    weights: { general: 1.0 }
proposed:
  illustrated_by: A kitchen mapping of the story bible.
";

    fn errs(text: &str) -> Vec<String> {
        parse_vocabulary(text).expect_err("should be refused")
    }

    fn has(problems: &[String], needle: &str) -> bool {
        problems.iter().any(|p| p.contains(needle))
    }

    #[test]
    fn a_good_vocabulary_parses_every_field() {
        let v = parse_vocabulary(GOOD).unwrap();
        assert_eq!(v.types.keys().collect::<Vec<_>>(), ["Concept"]);
        let needs = &v.predicates["needs"];
        assert_eq!(needs.inverse.as_deref(), Some("needed_by"));
        assert!(!needs.single);
        assert!(v.predicates["equals"].single);
        assert_eq!(needs.weight(Intent::Usage), 0.4);
        assert_eq!(needs.weight(Intent::Why), 1.0, "falls back to general");
        assert!(v.proposed.contains_key("illustrated_by"));
    }

    #[test]
    fn a_link_followed_backwards_weighs_as_its_inverse() {
        let v = parse_vocabulary(GOOD).unwrap();
        assert_eq!(v.weight("needs", false, Intent::General), 1.0);
        assert_eq!(v.weight("needs", true, Intent::General), 0.6);
        assert_eq!(v.weight("needs", true, Intent::Usage), 1.0);
        assert_eq!(v.weight("unknown", false, Intent::Why), 1.0);
    }

    #[test]
    fn an_inverse_must_be_declared_and_point_back() {
        let p = errs(
            "predicates:\n  needs:\n    meaning: m\n    inverse: ghost\n    weights: { general: 1 }\n",
        );
        assert!(has(&p, "ghost"), "{p:?}");
        let p = errs(
            "predicates:\n  a:\n    meaning: m\n    inverse: b\n    weights: { general: 1 }\n  b:\n    meaning: m\n    weights: { general: 1 }\n",
        );
        assert!(has(&p, "point back"), "{p:?}");
    }

    #[test]
    fn weights_need_general_known_intents_and_a_range() {
        let p = errs("predicates:\n  a:\n    meaning: m\n    weights: { why: 1 }\n");
        assert!(has(&p, "general"), "{p:?}");
        let p = errs("predicates:\n  a:\n    meaning: m\n    weights: { general: 1, mood: 1 }\n");
        assert!(has(&p, "mood"), "{p:?}");
        for w in ["0", "1.5", "-1"] {
            let p = errs(&format!(
                "predicates:\n  a:\n    meaning: m\n    weights: {{ general: {w} }}\n"
            ));
            assert!(has(&p, "weight"), "{w}: {p:?}");
        }
    }

    #[test]
    fn names_are_checked_and_a_proposal_is_not_also_declared() {
        let p = errs("predicates:\n  Needs-It:\n    meaning: m\n    weights: { general: 1 }\n");
        assert!(has(&p, "Needs-It"), "{p:?}");
        let p = errs("types:\n  ' ': blank\n");
        assert!(has(&p, "type"), "{p:?}");
        let p = errs(
            "predicates:\n  a:\n    meaning: m\n    weights: { general: 1 }\nproposed:\n  a: also\n",
        );
        assert!(has(&p, "proposed"), "{p:?}");
        let p = errs("predicates:\n  a:\n    meaning: ''\n    weights: { general: 1 }\n");
        assert!(has(&p, "meaning"), "{p:?}");
    }

    #[test]
    fn unknown_keys_and_bad_yaml_are_refused() {
        assert!(has(&errs("colours: [blue]\n"), "vocabulary"));
        assert!(has(&errs("types: [unclosed\n"), "vocabulary"));
    }

    #[test]
    fn a_missing_file_names_itself() {
        let dir = tempfile::tempdir().unwrap();
        let p = read_vocabulary(dir.path()).unwrap_err();
        assert!(has(&p, VOCABULARY_FILE), "{p:?}");
    }
}
