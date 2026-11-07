//! Question intent (gist 6.2): a cheap keyword classification of the
//! question that picks the predicate weights of the walk (gist 6.3).

/// What a question is after. The gist's `WHY`, `WHEN`, `ENTITY` and
/// `GENERAL`, its `HISTORICAL` bucket (7.7), and `USAGE`, added for a maths
/// bundle where "what is it used for" walks a prerequisite link backwards.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Intent {
    /// Nothing more specific matched.
    General,
    /// Why something holds: prerequisites explain it.
    Why,
    /// When something happened or holds.
    When,
    /// What a thing is: its definition.
    Entity,
    /// What a thing is used for: the concepts that need it.
    Usage,
    /// What was true before: lifts the exclusion of superseded concepts.
    Historical,
}

impl Intent {
    /// Every intent, in declaration order.
    pub const ALL: [Self; 6] = [
        Self::General,
        Self::Why,
        Self::When,
        Self::Entity,
        Self::Usage,
        Self::Historical,
    ];

    /// The lower case name used in `vocabulary.yaml`.
    pub fn name(self) -> &'static str {
        match self {
            Self::General => "general",
            Self::Why => "why",
            Self::When => "when",
            Self::Entity => "entity",
            Self::Usage => "usage",
            Self::Historical => "historical",
        }
    }

    /// The intent with this lower case name.
    pub fn from_name(name: &str) -> Option<Self> {
        Self::ALL.into_iter().find(|i| i.name() == name)
    }
}

/// Phrases for each intent, checked in this order, the first match winning:
/// a question about the past outranks one about uses, and so on down to
/// `Entity`. Each phrase matches whole words only.
const PHRASES: [(Intent, &[&str]); 5] = [
    (
        Intent::Historical,
        &[
            "historically",
            "history of",
            "originally",
            "formerly",
            "previously",
            "used to be",
            "superseded",
            "deprecated",
            "in the past",
            "older",
        ],
    ),
    (
        Intent::Usage,
        &[
            "used for",
            "used in",
            "uses of",
            "use of",
            "applications",
            "application of",
            "what needs",
            "where is",
            "where are",
            "good for",
            "built on",
        ],
    ),
    (
        Intent::Why,
        &["why", "how come", "reason for", "the reason", "what makes"],
    ),
    (
        Intent::When,
        &[
            "when",
            "what year",
            "what date",
            "since when",
            "how long ago",
        ],
    ),
    (
        Intent::Entity,
        &[
            "what is",
            "what are",
            "what s",
            "who is",
            "who was",
            "define",
            "definition",
            "meaning of",
            "what does",
        ],
    ),
];

/// Classify a question by keyword (gist 6.2). Deterministic and cheap: no
/// model call, so it can run on every question.
pub fn detect(question: &str) -> Intent {
    // Lower case, every run of characters that are not letters or digits as
    // one space, padded, so " why " can only match the whole word.
    let words: String = question
        .chars()
        .map(|c| if c.is_alphanumeric() { c } else { ' ' })
        .collect::<String>()
        .to_lowercase();
    let padded = format!(
        " {} ",
        words.split_whitespace().collect::<Vec<_>>().join(" ")
    );
    PHRASES
        .iter()
        .find(|(_, phrases)| phrases.iter().any(|p| padded.contains(&format!(" {p} "))))
        .map_or(Intent::General, |(intent, _)| *intent)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn questions_are_classified_by_their_words() {
        for (q, want) in [
            ("Why does a log turn a product into a sum?", Intent::Why),
            ("How come floats cannot hold 0.1 exactly?", Intent::Why),
            ("What is the dot product?", Intent::Entity),
            ("what's machine epsilon", Intent::Entity),
            ("Define cosine similarity", Intent::Entity),
            ("What is the dot product used for?", Intent::Usage),
            (
                "Where is the logarithm used in machine learning?",
                Intent::Usage,
            ),
            ("When was the logarithm invented?", Intent::When),
            (
                "What was the definition before it was superseded?",
                Intent::Historical,
            ),
            ("How was this done historically?", Intent::Historical),
            ("Dot product of two vectors", Intent::General),
            ("", Intent::General),
        ] {
            assert_eq!(detect(q), want, "{q}");
        }
    }

    #[test]
    fn a_phrase_matches_whole_words_only() {
        // "why" inside "whyever" is not "why"; "when" inside "whence" is not.
        assert_eq!(detect("whyever not"), Intent::General);
        assert_eq!(detect("whence it came"), Intent::General);
        assert_eq!(detect("the user is a definer"), Intent::General);
    }

    #[test]
    fn every_intent_has_a_name_that_reads_back() {
        for i in Intent::ALL {
            assert_eq!(Intent::from_name(i.name()), Some(i));
        }
        assert_eq!(Intent::from_name("mood"), None);
    }
}
