//! The knowledge graph: the OKF concept bundle on disk (`bundle`) and its
//! governed vocabulary (`vocabulary`), the indexer that rebuilds the
//! database tables from it (`index`), the retrieval pipeline over those
//! tables (`retrieve`, with `intent`), the search endpoint (`search`), the
//! context block for a model (`context`), and the operations around them
//! (`lint`, `evaluate`, `ingest`). Spec: docs/specs/knowledge-graph.md; the
//! audit against the OKF Graph Wiki gist:
//! docs/specs/knowledge-graph-gist-gaps.md.

pub mod bundle;
pub mod context;
pub mod embed;
pub mod evaluate;
pub mod index;
pub mod ingest;
pub mod intent;
pub mod lint;
pub mod retrieve;
pub mod search;
pub mod vocabulary;

