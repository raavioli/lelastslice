//! The access check: the one place that decides whether a learner may
//! open a course. It reads `entitlement` and nothing else. Nothing calls
//! it yet; which courses are paid, and where the check runs, are later
//! founder decisions (docs/specs/payments.md, The access check).

use chrono::{DateTime, Utc};
use sea_orm::{ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{Condition, ConnectionTrait, PaginatorTrait as _, QueryOrder as _};
use uuid::Uuid;

use crate::entities::entitlement::{self, Column};

/// Not revoked and not ended at `now`.
fn not_over(now: DateTime<Utc>) -> Condition {
    Condition::all().add(Column::RevokedAt.is_null()).add(
        Condition::any()
            .add(Column::ValidUntil.is_null())
            .add(Column::ValidUntil.gt(now)),
    )
}

/// May `user_id` open `course_slug` at `now`: an entitlement that is not
/// revoked, has started, has not ended, and covers the campus or that
/// course.
///
/// # Errors
///
/// Returns the database error if the query fails.
pub async fn may_open(
    db: &impl ConnectionTrait,
    user_id: Uuid,
    course_slug: &str,
    now: DateTime<Utc>,
) -> Result<bool, DbErr> {
    let n = entitlement::Entity::find()
        .filter(Column::UserId.eq(user_id))
        .filter(not_over(now))
        .filter(Column::ValidFrom.lte(now))
        .filter(
            Condition::any().add(Column::Scope.eq("campus")).add(
                Condition::all()
                    .add(Column::Scope.eq("course"))
                    .add(Column::CourseSlug.eq(course_slug)),
            ),
        )
        .count(db)
        .await?;
    Ok(n > 0)
}

/// The user's entitlements that are not revoked and not yet ended, those
/// starting later included, for the device's read only copy.
///
/// # Errors
///
/// Returns the database error if the query fails.
pub async fn current(
    db: &impl ConnectionTrait,
    user_id: Uuid,
    now: DateTime<Utc>,
) -> Result<Vec<entitlement::Model>, DbErr> {
    entitlement::Entity::find()
        .filter(Column::UserId.eq(user_id))
        .filter(not_over(now))
        .order_by_asc(Column::Scope)
        .order_by_asc(Column::CourseSlug)
        .order_by_asc(Column::ValidFrom)
        .all(db)
        .await
}
