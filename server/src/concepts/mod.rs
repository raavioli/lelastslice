//! The knowledge graph: the OKF concept bundle on disk (`bundle`), the
//! indexer that rebuilds the database tables from it (`index`), and the
//! read only search over those tables (`search`). Spec:
//! docs/specs/knowledge-graph.md.

pub mod bundle;
pub mod index;
pub mod search;

pub use search::routes;
