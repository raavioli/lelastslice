//! `SeaORM` entities. The catalogue: schools hold courses, courses hold
//! seasons, seasons hold episodes, and courses name prerequisite courses.
//! Identity and access: users, their sign in identities and passkeys,
//! sessions, one time links, pending challenges, and roles.
//! The knowledge graph: the index of the OKF concept bundle.

pub mod app_user;
pub mod auth_challenge;
pub mod auth_identity;
pub mod change_log;
pub mod concept;
pub mod concept_citation;
pub mod concept_episode;
pub mod concept_link;
pub mod concept_predicate;
pub mod course;
pub mod course_prerequisite;
pub mod device;
pub mod episode;
pub mod episode_progress;
pub mod magic_link_token;
pub mod note;
pub mod passkey_credential;
pub mod role;
pub mod school;
pub mod season;
pub mod session;
pub mod sync_cursor;
pub mod trust_tier;
pub mod user_role;

// Payments and access (docs/specs/payments.md).
pub mod entitlement;
pub mod payment;
pub mod price;
pub mod product;
pub mod provider_customer;
pub mod provider_event;
pub mod purchase;
pub mod purchase_item;
pub mod refund;
pub mod subscription;
