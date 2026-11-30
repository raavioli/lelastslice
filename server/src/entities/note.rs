//! The `note` table: a learner's desk note, one row per course and note id
//! (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md).

use sea_orm::entity::prelude::*;

/// A note, or the tombstone of a deleted one. Live when `deleted_at` is
/// `None` or `updated_at` is later than it.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "note")]
pub struct Model {
    /// Part of the primary key; the learner.
    #[sea_orm(primary_key, auto_increment = false)]
    pub user_id: Uuid,
    /// Part of the primary key; `school/course`.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_key: String,
    /// Part of the primary key; the client's note id (text, not a UUID).
    #[sea_orm(primary_key, auto_increment = false)]
    pub id: String,
    /// The live text; empty while the note is deleted.
    pub text: String,
    /// When the note was made, as the device sent it; empty while deleted.
    pub at: String,
    /// The live item's `updatedAt`; equal to `deleted_at` while deleted.
    pub updated_at: DateTimeUtc,
    /// When the note was deleted, if ever.
    pub deleted_at: Option<DateTimeUtc>,
}

impl ActiveModelBehavior for ActiveModel {}
