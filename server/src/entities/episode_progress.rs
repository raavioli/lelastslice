//! The `episode_progress` table: a learner's progress through one episode
//! (docs/erd.md, Learning records).

use sea_orm::entity::prelude::*;

/// When a learner finished a lecture, saw its handout and went through its
/// deck. Course and episode are natural keys with no foreign key.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "episode_progress")]
pub struct Model {
    /// Part of the primary key; the learner.
    #[sea_orm(primary_key, auto_increment = false)]
    pub user_id: Uuid,
    /// Part of the primary key; the course.
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    /// Part of the primary key; the episode.
    #[sea_orm(primary_key, auto_increment = false)]
    pub episode_slug: String,
    /// When the lecture was finished; `None` if not yet. Merges as the earlier value.
    pub lecture_done_at: Option<DateTimeUtc>,
    /// When the handout was seen; `None` if not yet. Merges as the earlier value.
    pub handout_seen_at: Option<DateTimeUtc>,
    /// When the deck was completed; `None` if not yet. Merges as the earlier value.
    pub deck_done_at: Option<DateTimeUtc>,
    /// When the server last changed this row.
    pub updated_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
