//! Embeddings providers (founder decision, 2026-11-06): `nomic-embed-text`
//! v1.5 through Ollama by default, or any `OpenAI` compatible embeddings API.
//! One provider for the whole server, set by the operator in the
//! environment. The model profile carries the task prefixes a model wants
//! (nomic: `search_document: ` for what is indexed, `search_query: ` for
//! questions), so no prefix is hard coded at a call site.
//!
//! Environment:
//!
//! | Variable | Default | Meaning |
//! | --- | --- | --- |
//! | `EMBEDDINGS` | `ollama` | `ollama`, `openai_compatible`, or `off` |
//! | `EMBEDDINGS_URL` | `http://ollama:11434` for Ollama | Base URL; for `openai_compatible` the part before `/embeddings`, for example `https://api.openai.com/v1` |
//! | `EMBEDDINGS_MODEL` | `nomic-embed-text:v1.5` for Ollama | Model id; required for `openai_compatible` |
//! | `EMBEDDINGS_API_KEY` | none | Sent as a bearer token; never logged |
//! | `EMBEDDINGS_DIMENSIONS` | none | Ask the provider for this many dimensions |
//! | `EMBEDDINGS_TIMEOUT_MS` | `2000` | Per question; past it, search goes on without vectors |
//! | `EMBEDDINGS_INDEX_TIMEOUT_MS` | `120000` | Per batch of documents at index time |
//! | `EMBEDDINGS_DOCUMENT_PREFIX`, `EMBEDDINGS_QUERY_PREFIX` | from the model profile | Override the task prefixes |
//! | `EMBEDDINGS_CONFIDENT_COSINE` | from the model profile (nomic 0.69, others none) | The cosine from which a vector match alone is confident |

use std::future::Future;
use std::pin::Pin;
use std::time::Duration;

use openidconnect::reqwest;

/// The default Ollama address: the compose service.
pub const DEFAULT_OLLAMA_URL: &str = "http://ollama:11434";
/// The default model, as Ollama names it.
pub const DEFAULT_MODEL: &str = "nomic-embed-text:v1.5";
/// nomic-embed-text v1.5's confidence bar on this bundle: strictly above
/// the highest cosine of an off bundle question in the calibration set
/// (0.686, "What is a Markov chain?"), rounded up to 0.01; measured
/// 2026-11-07 (docs/specs/knowledge-graph-gist-gaps.md, "Vector threshold").
pub const NOMIC_CONFIDENT_COSINE: f64 = 0.69;

/// The default per request timeout for a question.
pub const DEFAULT_TIMEOUT: Duration = Duration::from_millis(2000);
/// The default per request timeout for a batch of documents: a model on a
/// cold CPU took 19.65 s for the 158 concepts of the bundle (measured
/// 2026-11-06), so a batch gets two minutes.
pub const DEFAULT_INDEX_TIMEOUT: Duration = Duration::from_secs(120);

/// Which API the provider speaks.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ProviderKind {
    /// Ollama's own `POST /api/embed`.
    Ollama,
    /// `POST {base}/embeddings` with the `OpenAI` request and response shape.
    OpenAiCompatible,
}

impl ProviderKind {
    /// The name used in `EMBEDDINGS` and stored with the index.
    pub fn name(self) -> &'static str {
        match self {
            Self::Ollama => "ollama",
            Self::OpenAiCompatible => "openai_compatible",
        }
    }
}

/// The text a model wants before each input, by task.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct ModelProfile {
    /// Before a text that is indexed.
    pub document_prefix: String,
    /// Before a question.
    pub query_prefix: String,
    /// The cosine from which a vector match alone makes retrieval
    /// confident (gist 10.5), calibrated on this bundle per model; `None`
    /// for a model nobody calibrated: its vectors rank, but never confirm.
    pub confident_cosine: Option<f64>,
}

impl ModelProfile {
    /// The profile of a model by its id: nomic embed models are trained
    /// with `search_document: ` and `search_query: ` (the model card on
    /// Hugging Face); others get none.
    pub fn for_model(model: &str) -> Self {
        if model.starts_with("nomic-embed-text") || model.starts_with("nomic-ai/nomic-embed-text") {
            Self {
                document_prefix: "search_document: ".to_owned(),
                query_prefix: "search_query: ".to_owned(),
                confident_cosine: Some(NOMIC_CONFIDENT_COSINE),
            }
        } else {
            Self::default()
        }
    }
}

/// The operator's provider configuration.
#[derive(Clone, PartialEq)]
pub struct EmbedConfig {
    /// The API it speaks.
    pub kind: ProviderKind,
    /// Base URL, no trailing slash.
    pub base_url: String,
    /// Model id.
    pub model: String,
    /// Bearer token, if the provider needs one. Never printed.
    pub api_key: Option<String>,
    /// Dimensions to ask for, if any.
    pub dimensions: Option<usize>,
    /// Per request timeout for a question.
    pub timeout: Duration,
    /// Per request timeout for a batch of documents at index time.
    pub index_timeout: Duration,
    /// The task prefixes.
    pub profile: ModelProfile,
}

impl std::fmt::Debug for EmbedConfig {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("EmbedConfig")
            .field("kind", &self.kind)
            .field("base_url", &self.base_url)
            .field("model", &self.model)
            .field("api_key", &self.api_key.as_ref().map(|_| "<redacted>"))
            .field("dimensions", &self.dimensions)
            .field("timeout", &self.timeout)
            .field("index_timeout", &self.index_timeout)
            .field("profile", &self.profile)
            .finish()
    }
}

/// Why the configuration was refused; names the variable.
#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum EmbedConfigError {
    /// A variable has a value it cannot take.
    #[error("{0}: {1}")]
    Bad(&'static str, String),
}

impl EmbedConfig {
    /// Read the configuration through `get` (the environment in the
    /// binary). `Ok(None)` when `EMBEDDINGS=off`.
    ///
    /// # Errors
    ///
    /// Returns [`EmbedConfigError`] naming the variable that is wrong.
    pub fn from_lookup(
        get: impl Fn(&str) -> Option<String>,
    ) -> Result<Option<Self>, EmbedConfigError> {
        let var = |k: &str| {
            get(k)
                .map(|v| v.trim().to_owned())
                .filter(|v| !v.is_empty())
        };
        let bad = |k: &'static str, why: String| EmbedConfigError::Bad(k, why);
        let kind = match var("EMBEDDINGS").as_deref() {
            None | Some("ollama") => ProviderKind::Ollama,
            Some("openai_compatible") => ProviderKind::OpenAiCompatible,
            Some("off") => return Ok(None),
            Some(other) => {
                return Err(bad(
                    "EMBEDDINGS",
                    format!("`{other}` is not ollama, openai_compatible or off"),
                ));
            }
        };
        let base_url = match (var("EMBEDDINGS_URL"), kind) {
            (Some(u), _) => u,
            (None, ProviderKind::Ollama) => DEFAULT_OLLAMA_URL.to_owned(),
            (None, ProviderKind::OpenAiCompatible) => {
                return Err(bad(
                    "EMBEDDINGS_URL",
                    "required for openai_compatible".to_owned(),
                ));
            }
        };
        if !(base_url.starts_with("http://") || base_url.starts_with("https://")) {
            return Err(bad(
                "EMBEDDINGS_URL",
                format!("`{base_url}` must start with http:// or https://"),
            ));
        }
        // A secret in the URL could reach an error message or a log line;
        // the key goes in EMBEDDINGS_API_KEY. The value is not echoed.
        let parsed = url::Url::parse(&base_url)
            .map_err(|e| bad("EMBEDDINGS_URL", format!("not a URL: {e}")))?;
        if !parsed.username().is_empty() || parsed.password().is_some() {
            return Err(bad(
                "EMBEDDINGS_URL",
                "must not carry a user or password; put a key in EMBEDDINGS_API_KEY".to_owned(),
            ));
        }
        if parsed.query().is_some() || parsed.fragment().is_some() {
            return Err(bad(
                "EMBEDDINGS_URL",
                "must not carry a query or fragment; put a key in EMBEDDINGS_API_KEY".to_owned(),
            ));
        }
        let base_url = base_url.trim_end_matches('/').to_owned();
        let model = match (var("EMBEDDINGS_MODEL"), kind) {
            (Some(m), _) => m,
            (None, ProviderKind::Ollama) => DEFAULT_MODEL.to_owned(),
            (None, ProviderKind::OpenAiCompatible) => {
                return Err(bad(
                    "EMBEDDINGS_MODEL",
                    "required for openai_compatible".to_owned(),
                ));
            }
        };
        let positive = |k: &'static str| -> Result<Option<u64>, EmbedConfigError> {
            var(k)
                .map(|v| {
                    v.parse::<u64>()
                        .ok()
                        .filter(|n| *n > 0)
                        .ok_or_else(|| bad(k, format!("`{v}` is not a positive whole number")))
                })
                .transpose()
        };
        let timeout =
            positive("EMBEDDINGS_TIMEOUT_MS")?.map_or(DEFAULT_TIMEOUT, Duration::from_millis);
        let index_timeout = positive("EMBEDDINGS_INDEX_TIMEOUT_MS")?
            .map_or(DEFAULT_INDEX_TIMEOUT, Duration::from_millis);
        let dimensions = positive("EMBEDDINGS_DIMENSIONS")?
            .map(|d| {
                usize::try_from(d).map_err(|_| bad("EMBEDDINGS_DIMENSIONS", "too large".to_owned()))
            })
            .transpose()?;
        let mut profile = ModelProfile::for_model(&model);
        // An override may set a prefix to nothing, so it reads the raw value.
        if let Some(p) = get("EMBEDDINGS_DOCUMENT_PREFIX") {
            profile.document_prefix = p;
        }
        if let Some(p) = get("EMBEDDINGS_QUERY_PREFIX") {
            profile.query_prefix = p;
        }
        if let Some(v) = var("EMBEDDINGS_CONFIDENT_COSINE") {
            let bar = v
                .parse::<f64>()
                .ok()
                .filter(|c| *c > 0.0 && *c <= 1.0)
                .ok_or_else(|| {
                    bad(
                        "EMBEDDINGS_CONFIDENT_COSINE",
                        format!("`{v}` must be above 0 and at most 1"),
                    )
                })?;
            profile.confident_cosine = Some(bar);
        }
        Ok(Some(Self {
            kind,
            base_url,
            model,
            api_key: var("EMBEDDINGS_API_KEY"),
            dimensions,
            timeout,
            index_timeout,
            profile,
        }))
    }

    /// The identity of the vectors this provider makes: compared with the
    /// one the index was built with before any two vectors are compared.
    pub fn space(&self) -> Space {
        Space {
            provider: self.kind.name().to_owned(),
            model: self.model.clone(),
            document_prefix: self.profile.document_prefix.clone(),
            query_prefix: self.profile.query_prefix.clone(),
            dimensions: self.dimensions,
        }
    }
}

/// What makes two sets of vectors comparable: the same provider, model,
/// prefixes, and dimensions.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Space {
    /// `ollama` or `openai_compatible`.
    pub provider: String,
    /// Model id.
    pub model: String,
    /// The prefix the documents were embedded with.
    pub document_prefix: String,
    /// The prefix questions are embedded with.
    pub query_prefix: String,
    /// The dimensions, when known (the index always knows them).
    pub dimensions: Option<usize>,
}

impl Space {
    /// Why vectors of `self` (configured) cannot be compared with vectors
    /// of `indexed`; `None` when they can. Dimensions are compared only when
    /// both sides know them.
    pub fn mismatch(&self, indexed: &Self) -> Option<String> {
        let show = |s: &Self| {
            format!(
                "{} {} (prefixes {:?} {:?}{})",
                s.provider,
                s.model,
                s.document_prefix,
                s.query_prefix,
                s.dimensions
                    .map(|d| format!(", {d} dimensions"))
                    .unwrap_or_default()
            )
        };
        let dims_differ =
            matches!((self.dimensions, indexed.dimensions), (Some(a), Some(b)) if a != b);
        (self.provider != indexed.provider
            || self.model != indexed.model
            || self.document_prefix != indexed.document_prefix
            || self.query_prefix != indexed.query_prefix
            || dims_differ)
            .then(|| {
                format!(
                    "the index holds vectors of {}, but {} is configured",
                    show(indexed),
                    show(self)
                )
            })
    }
}

/// What a text is embedded for.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Task {
    /// A text that is indexed.
    Document,
    /// A question.
    Query,
}

/// Why embedding failed.
#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum EmbedError {
    /// No answer within the timeout.
    #[error("the embeddings provider did not answer within {0:?}")]
    Timeout(Duration),
    /// The provider could not be reached.
    #[error("the embeddings provider cannot be reached: {0}")]
    Unreachable(String),
    /// The provider answered with an error status.
    #[error("the embeddings provider answered {0}")]
    Status(u16),
    /// The answer was not what the API promises.
    #[error("the embeddings provider's answer is not usable: {0}")]
    BadResponse(String),
}

/// What [`Embedder::embed`] returns: one vector per input, in order.
pub type Embedded<'a> =
    Pin<Box<dyn Future<Output = Result<Vec<Vec<f32>>, EmbedError>> + Send + 'a>>;

/// Something that turns texts into vectors.
pub trait Embedder: Send + Sync + std::fmt::Debug {
    /// Embed `texts` for `task`, the model's prefix added; one vector per
    /// text, in order.
    fn embed<'a>(&'a self, texts: &'a [String], task: Task) -> Embedded<'a>;
    /// The identity of the vectors it makes.
    fn space(&self) -> Space;
    /// The cosine from which a match alone is confident, if calibrated.
    fn confident_cosine(&self) -> Option<f64> {
        None
    }
}

#[derive(serde::Deserialize)]
struct OllamaReply {
    embeddings: Vec<Vec<f32>>,
}

#[derive(serde::Deserialize)]
struct OpenAiItem {
    index: usize,
    embedding: Vec<f32>,
}

#[derive(serde::Deserialize)]
struct OpenAiReply {
    data: Vec<OpenAiItem>,
}

/// The vectors of a provider's answer, in input order.
fn parse(kind: ProviderKind, bytes: &[u8]) -> Result<Vec<Vec<f32>>, EmbedError> {
    let bad = |e: serde_json::Error| EmbedError::BadResponse(e.to_string());
    match kind {
        ProviderKind::Ollama => Ok(serde_json::from_slice::<OllamaReply>(bytes)
            .map_err(bad)?
            .embeddings),
        ProviderKind::OpenAiCompatible => {
            let mut data = serde_json::from_slice::<OpenAiReply>(bytes)
                .map_err(bad)?
                .data;
            data.sort_by_key(|d| d.index);
            Ok(data.into_iter().map(|d| d.embedding).collect())
        }
    }
}

/// An [`Embedder`] over HTTP, for either provider kind.
#[derive(Debug, Clone)]
pub struct HttpEmbedder {
    config: EmbedConfig,
    client: reqwest::Client,
}

impl HttpEmbedder {
    /// A client for `config`, with its timeout.
    ///
    /// # Errors
    ///
    /// Returns the client's build error.
    pub fn new(config: EmbedConfig) -> Result<Self, reqwest::Error> {
        // The whole request's timeout is set per request, by task; the
        // connection must be quick either way.
        let client = reqwest::Client::builder()
            .connect_timeout(config.timeout)
            .build()?;
        Ok(Self { config, client })
    }
}

impl Embedder for HttpEmbedder {
    fn embed<'a>(&'a self, texts: &'a [String], task: Task) -> Embedded<'a> {
        Box::pin(async move {
            let c = &self.config;
            let (prefix, timeout) = match task {
                Task::Document => (&c.profile.document_prefix, c.index_timeout),
                Task::Query => (&c.profile.query_prefix, c.timeout),
            };
            let input: Vec<String> = texts.iter().map(|t| format!("{prefix}{t}")).collect();
            let mut body = serde_json::Map::new();
            body.insert("model".to_owned(), c.model.clone().into());
            body.insert("input".to_owned(), input.into());
            let url = match c.kind {
                ProviderKind::Ollama => format!("{}/api/embed", c.base_url),
                ProviderKind::OpenAiCompatible => {
                    body.insert("encoding_format".to_owned(), "float".into());
                    format!("{}/embeddings", c.base_url)
                }
            };
            if let Some(d) = c.dimensions {
                body.insert("dimensions".to_owned(), d.into());
            }
            let body = serde_json::Value::Object(body);
            let mut req = self
                .client
                .post(url)
                .timeout(timeout)
                .header("content-type", "application/json")
                .body(body.to_string());
            if let Some(key) = &c.api_key {
                req = req.bearer_auth(key);
            }
            // The URL is stripped from the error before it is kept: it may
            // reach the log and the command line.
            let failed = |e: reqwest::Error| {
                if e.is_timeout() {
                    EmbedError::Timeout(timeout)
                } else {
                    EmbedError::Unreachable(e.without_url().to_string())
                }
            };
            let resp = req.send().await.map_err(failed)?;
            if !resp.status().is_success() {
                return Err(EmbedError::Status(resp.status().as_u16()));
            }
            let bytes = resp.bytes().await.map_err(failed)?;
            let vectors = parse(c.kind, &bytes)?;
            if vectors.len() != texts.len() {
                return Err(EmbedError::BadResponse(format!(
                    "{} vectors for {} inputs",
                    vectors.len(),
                    texts.len()
                )));
            }
            Ok(vectors)
        })
    }

    fn space(&self) -> Space {
        self.config.space()
    }

    fn confident_cosine(&self) -> Option<f64> {
        self.config.profile.confident_cosine
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    use std::collections::HashMap;
    use std::sync::{Arc, Mutex};

    fn env(pairs: &[(&str, &str)]) -> impl Fn(&str) -> Option<String> {
        let map: HashMap<String, String> = pairs
            .iter()
            .map(|(k, v)| ((*k).to_owned(), (*v).to_owned()))
            .collect();
        move |k| map.get(k).cloned()
    }

    #[test]
    fn the_default_is_nomic_through_ollama_with_its_task_prefixes() {
        let c = EmbedConfig::from_lookup(env(&[])).unwrap().unwrap();
        assert_eq!(c.kind, ProviderKind::Ollama);
        assert_eq!(c.base_url, DEFAULT_OLLAMA_URL);
        assert_eq!(c.model, DEFAULT_MODEL);
        assert_eq!(c.timeout, DEFAULT_TIMEOUT);
        assert_eq!(c.index_timeout, DEFAULT_INDEX_TIMEOUT);
        assert!(
            DEFAULT_INDEX_TIMEOUT >= Duration::from_secs(60),
            "a cold CPU model takes tens of seconds"
        );
        assert_eq!(c.profile.document_prefix, "search_document: ");
        assert_eq!(c.profile.query_prefix, "search_query: ");
        assert_eq!(c.profile.confident_cosine, Some(NOMIC_CONFIDENT_COSINE));
        assert_eq!(c.api_key, None);
        assert!(
            EmbedConfig::from_lookup(env(&[("EMBEDDINGS", "off")]))
                .unwrap()
                .is_none()
        );
    }

    #[test]
    fn a_third_party_provider_needs_its_url_and_model() {
        let c = EmbedConfig::from_lookup(env(&[
            ("EMBEDDINGS", "openai_compatible"),
            ("EMBEDDINGS_URL", "https://api.example/v1/"),
            ("EMBEDDINGS_MODEL", "text-embedding-3-small"),
            ("EMBEDDINGS_API_KEY", "sk-test"),
            ("EMBEDDINGS_DIMENSIONS", "256"),
            ("EMBEDDINGS_TIMEOUT_MS", "500"),
        ]))
        .unwrap()
        .unwrap();
        assert_eq!(c.kind, ProviderKind::OpenAiCompatible);
        assert_eq!(c.base_url, "https://api.example/v1", "no trailing slash");
        assert_eq!(c.api_key.as_deref(), Some("sk-test"));
        assert_eq!(c.dimensions, Some(256));
        assert_eq!(c.timeout, Duration::from_millis(500));
        assert_eq!(
            c.profile,
            ModelProfile::default(),
            "no prefixes and no calibrated bar for this model"
        );
        for (pairs, var) in [
            (
                &[
                    ("EMBEDDINGS", "openai_compatible"),
                    ("EMBEDDINGS_MODEL", "m"),
                ][..],
                "EMBEDDINGS_URL",
            ),
            (
                &[
                    ("EMBEDDINGS", "openai_compatible"),
                    ("EMBEDDINGS_URL", "https://x"),
                ][..],
                "EMBEDDINGS_MODEL",
            ),
            (&[("EMBEDDINGS", "magic")][..], "EMBEDDINGS"),
            (
                &[("EMBEDDINGS_TIMEOUT_MS", "soon")][..],
                "EMBEDDINGS_TIMEOUT_MS",
            ),
            (
                &[("EMBEDDINGS_TIMEOUT_MS", "0")][..],
                "EMBEDDINGS_TIMEOUT_MS",
            ),
            (
                &[("EMBEDDINGS_DIMENSIONS", "0")][..],
                "EMBEDDINGS_DIMENSIONS",
            ),
            (&[("EMBEDDINGS_URL", "ftp://x")][..], "EMBEDDINGS_URL"),
            // Credentials belong in EMBEDDINGS_API_KEY, never in the URL,
            // where an error message or a log line could carry them.
            (
                &[("EMBEDDINGS_URL", "http://user:secret@ollama:11434")][..],
                "EMBEDDINGS_URL",
            ),
            (
                &[("EMBEDDINGS_URL", "https://api.example/v1?key=secret")][..],
                "EMBEDDINGS_URL",
            ),
            (
                &[("EMBEDDINGS_URL", "https://api.example/v1#frag")][..],
                "EMBEDDINGS_URL",
            ),
        ] {
            let e = EmbedConfig::from_lookup(env(pairs)).unwrap_err();
            assert!(e.to_string().starts_with(var), "{pairs:?}: {e}");
        }
    }

    #[test]
    fn the_prefixes_can_be_overridden_by_the_operator() {
        let c = EmbedConfig::from_lookup(env(&[
            ("EMBEDDINGS_MODEL", "mxbai-embed-large"),
            (
                "EMBEDDINGS_QUERY_PREFIX",
                "Represent this sentence for searching relevant passages: ",
            ),
        ]))
        .unwrap()
        .unwrap();
        assert_eq!(c.profile.document_prefix, "");
        assert_eq!(
            c.profile.query_prefix,
            "Represent this sentence for searching relevant passages: "
        );
        assert_eq!(c.profile.confident_cosine, None);
        let c = EmbedConfig::from_lookup(env(&[("EMBEDDINGS_CONFIDENT_COSINE", "0.8")]))
            .unwrap()
            .unwrap();
        assert_eq!(c.profile.confident_cosine, Some(0.8));
        for bad in ["0", "1.5", "high"] {
            let e =
                EmbedConfig::from_lookup(env(&[("EMBEDDINGS_CONFIDENT_COSINE", bad)])).unwrap_err();
            assert!(
                e.to_string().starts_with("EMBEDDINGS_CONFIDENT_COSINE"),
                "{bad}: {e}"
            );
        }
    }

    #[test]
    fn spaces_differ_by_provider_model_prefix_or_dimensions() {
        let a = EmbedConfig::from_lookup(env(&[])).unwrap().unwrap().space();
        assert_eq!(a.mismatch(&a), None);
        let mut indexed = a.clone();
        indexed.dimensions = Some(768);
        assert_eq!(
            a.mismatch(&indexed),
            None,
            "unknown configured dimensions match any"
        );
        let mut b = a.clone();
        b.model = "other".into();
        assert!(a.mismatch(&b).unwrap().contains("other"));
        let mut c = a.clone();
        c.provider = "openai_compatible".into();
        assert!(a.mismatch(&c).is_some());
        let mut d = a.clone();
        d.query_prefix = String::new();
        assert!(a.mismatch(&d).is_some());
        let mut e = a;
        e.dimensions = Some(256);
        assert!(e.mismatch(&indexed).unwrap().contains("256"));
    }

    /// A fake provider: answers each POST with `reply`, after `delay`,
    /// recording the path, the authorization header and the body.
    async fn fake(
        status: u16,
        reply: &'static str,
        delay: Duration,
    ) -> (
        String,
        Arc<Mutex<Vec<(String, Option<String>, serde_json::Value)>>>,
    ) {
        use axum::extract::{Request, State};
        use axum::http::StatusCode;
        type Seen = Arc<Mutex<Vec<(String, Option<String>, serde_json::Value)>>>;
        let seen: Seen = Arc::default();
        let app = axum::Router::new()
            .fallback(move |State(seen): State<Seen>, req: Request| async move {
                let path = req.uri().path().to_owned();
                let auth = req
                    .headers()
                    .get("authorization")
                    .and_then(|v| v.to_str().ok())
                    .map(str::to_owned);
                let body = axum::body::to_bytes(req.into_body(), 1 << 20)
                    .await
                    .unwrap();
                seen.lock()
                    .unwrap()
                    .push((path, auth, serde_json::from_slice(&body).unwrap()));
                tokio::time::sleep(delay).await;
                (StatusCode::from_u16(status).unwrap(), reply)
            })
            .with_state(seen.clone());
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();
        tokio::spawn(async move { axum::serve(listener, app).await.unwrap() });
        (format!("http://{addr}"), seen)
    }

    fn config(kind: &str, url: &str, extra: &[(&str, &str)]) -> EmbedConfig {
        let mut pairs = vec![
            ("EMBEDDINGS", kind),
            ("EMBEDDINGS_URL", url),
            ("EMBEDDINGS_TIMEOUT_MS", "300"),
        ];
        if kind == "openai_compatible" {
            pairs.push(("EMBEDDINGS_MODEL", "text-embedding-3-small"));
        }
        pairs.extend_from_slice(extra);
        EmbedConfig::from_lookup(env(&pairs)).unwrap().unwrap()
    }

    #[tokio::test]
    async fn ollama_gets_the_model_the_prefixed_inputs_and_answers_in_order() {
        let (url, seen) = fake(
            200,
            r#"{"model":"nomic-embed-text:v1.5","embeddings":[[1.0,0.0],[0.0,1.0]]}"#,
            Duration::ZERO,
        )
        .await;
        let e =
            HttpEmbedder::new(config("ollama", &url, &[("EMBEDDINGS_DIMENSIONS", "2")])).unwrap();
        let v = e
            .embed(&["a".into(), "b".into()], Task::Document)
            .await
            .unwrap();
        assert_eq!(v, [vec![1.0, 0.0], vec![0.0, 1.0]]);
        let (path, auth, body) = seen.lock().unwrap()[0].clone();
        assert_eq!(path, "/api/embed");
        assert_eq!(auth, None);
        assert_eq!(body["model"], "nomic-embed-text:v1.5");
        assert_eq!(
            body["input"],
            serde_json::json!(["search_document: a", "search_document: b"])
        );
        assert_eq!(body["dimensions"], 2);
        e.embed(&["q".into()], Task::Query).await.unwrap_err();
        assert_eq!(
            seen.lock().unwrap()[1].2["input"],
            serde_json::json!(["search_query: q"])
        );
    }

    #[tokio::test]
    async fn an_openai_compatible_provider_gets_a_bearer_token_and_answers_by_index() {
        let (url, seen) = fake(
            200,
            r#"{"object":"list","data":[{"object":"embedding","index":1,"embedding":[0.0,1.0]},{"object":"embedding","index":0,"embedding":[1.0,0.0]}],"model":"m","usage":{"prompt_tokens":2,"total_tokens":2}}"#,
            Duration::ZERO,
        )
        .await;
        let e = HttpEmbedder::new(config(
            "openai_compatible",
            &format!("{url}/v1"),
            &[("EMBEDDINGS_API_KEY", "sk-test")],
        ))
        .unwrap();
        let v = e
            .embed(&["a".into(), "b".into()], Task::Document)
            .await
            .unwrap();
        assert_eq!(v, [vec![1.0, 0.0], vec![0.0, 1.0]], "sorted by index");
        let (path, auth, body) = seen.lock().unwrap()[0].clone();
        assert_eq!(path, "/v1/embeddings");
        assert_eq!(auth.as_deref(), Some("Bearer sk-test"));
        assert_eq!(body["model"], "text-embedding-3-small");
        assert_eq!(body["input"], serde_json::json!(["a", "b"]));
        assert_eq!(body["encoding_format"], "float");
    }

    #[tokio::test]
    async fn documents_get_the_index_timeout_and_questions_the_short_one() {
        let (slow, _) = fake(200, r#"{"embeddings":[[1.0]]}"#, Duration::from_millis(600)).await;
        let e = HttpEmbedder::new(config(
            "ollama",
            &slow,
            &[("EMBEDDINGS_INDEX_TIMEOUT_MS", "3000")],
        ))
        .unwrap();
        assert_eq!(
            e.embed(&["a".into()], Task::Document).await,
            Ok(vec![vec![1.0]])
        );
        assert_eq!(
            e.embed(&["a".into()], Task::Query).await,
            Err(EmbedError::Timeout(Duration::from_millis(300)))
        );
        let e = HttpEmbedder::new(config(
            "ollama",
            &slow,
            &[("EMBEDDINGS_INDEX_TIMEOUT_MS", "100")],
        ))
        .unwrap();
        assert_eq!(
            e.embed(&["a".into()], Task::Document).await,
            Err(EmbedError::Timeout(Duration::from_millis(100)))
        );
    }

    #[tokio::test]
    async fn a_slow_down_or_broken_provider_is_an_error_not_a_hang() {
        let (slow, _) = fake(200, r#"{"embeddings":[[1.0]]}"#, Duration::from_secs(5)).await;
        let started = std::time::Instant::now();
        let e = HttpEmbedder::new(config("ollama", &slow, &[])).unwrap();
        assert!(matches!(
            e.embed(&["a".into()], Task::Query).await,
            Err(EmbedError::Timeout(_))
        ));
        assert!(
            started.elapsed() < Duration::from_secs(2),
            "{:?}",
            started.elapsed()
        );

        // Nothing listens on port 9 of localhost; the error names no URL.
        let e = HttpEmbedder::new(config("ollama", "http://127.0.0.1:9", &[])).unwrap();
        match e.embed(&["a".into()], Task::Query).await {
            Err(EmbedError::Unreachable(why)) => assert!(!why.contains("127.0.0.1"), "{why}"),
            other => panic!("{other:?}"),
        }

        let (failing, _) = fake(500, "boom", Duration::ZERO).await;
        let e = HttpEmbedder::new(config("ollama", &failing, &[])).unwrap();
        assert_eq!(
            e.embed(&["a".into()], Task::Query).await,
            Err(EmbedError::Status(500))
        );

        let (short, _) = fake(200, r#"{"embeddings":[[1.0]]}"#, Duration::ZERO).await;
        let e = HttpEmbedder::new(config("ollama", &short, &[])).unwrap();
        assert!(matches!(
            e.embed(&["a".into(), "b".into()], Task::Query).await,
            Err(EmbedError::BadResponse(_))
        ));
    }
}
