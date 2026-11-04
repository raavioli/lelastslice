use sea_orm::entity::prelude::*;

/// When a learner finished a lecture, saw its handout and went through its
/// deck. Course and episode are natural keys with no foreign key.
#[sea_orm::model]
#[derive(Clone, Debug, PartialEq, Eq, DeriveEntityModel)]
#[sea_orm(table_name = "episode_progress")]
pub struct Model {
    #[sea_orm(primary_key, auto_increment = false)]
    pub user_id: Uuid,
    #[sea_orm(primary_key, auto_increment = false)]
    pub course_slug: String,
    #[sea_orm(primary_key, auto_increment = false)]
    pub episode_slug: String,
    pub lecture_done_at: Option<DateTimeUtc>,
    pub handout_seen_at: Option<DateTimeUtc>,
    pub deck_done_at: Option<DateTimeUtc>,
    pub updated_at: DateTimeUtc,
}

impl ActiveModelBehavior for ActiveModel {}
