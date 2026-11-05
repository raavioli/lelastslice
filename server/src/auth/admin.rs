//! The first admin, made once by `lelastslice-server admin create --email`.
//! Every later grant is made by an admin in the app and names them in
//! `granted_by`; this is the only grant without one, and a unique index
//! makes sure there is never a second.

use chrono::Utc;
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{
    Condition, DatabaseConnection, PaginatorTrait as _, Set, SqlErr, TransactionTrait as _,
};
use uuid::Uuid;

use super::users;
use crate::entities::user_role;

/// Why [`create_first_admin`] refused or failed.
#[derive(Debug, thiserror::Error)]
pub enum AdminError {
    /// The address given is not an email address; carries the input.
    #[error("{0:?} is not an email address")]
    BadEmail(String),
    /// An admin grant already holds or the one time grant was made before.
    #[error("an admin already exists; the first admin can be created only once")]
    AdminExists,
    /// The account for the address was deleted and is not revived.
    #[error("the account for that address is deleted")]
    Deleted,
    /// Wraps the [`DbErr`] from the failed query or transaction.
    #[error("database error: {0}")]
    Db(#[from] DbErr),
}

/// Create the first admin: find or create the user with this email and
/// grant them admin with no `granted_by`. Refuses if any admin grant holds
/// or the one time grant was ever made. Returns the user's id.
///
/// # Errors
///
/// Returns [`AdminError`] when the address is not an email address, an admin
/// already exists or the one time grant was made before, the account is
/// deleted, or the database fails.
pub async fn create_first_admin(db: &DatabaseConnection, email: &str) -> Result<Uuid, AdminError> {
    let email = users::normalise_email(email).ok_or_else(|| AdminError::BadEmail(email.into()))?;
    let tx = db.begin().await?;
    let existing = user_role::Entity::find()
        .filter(
            Condition::any()
                .add(
                    Condition::all()
                        .add(user_role::Column::Role.eq("admin"))
                        .add(user_role::Column::RevokedAt.is_null()),
                )
                .add(user_role::Column::GrantedBy.is_null()),
        )
        .count(&tx)
        .await?;
    if existing > 0 {
        return Err(AdminError::AdminExists);
    }
    let user = users::find_or_create_by_email(&tx, &email)
        .await?
        .ok_or(AdminError::Deleted)?;
    users::link_identity(&tx, user.id, "email", &user.email).await?;
    let grant = user_role::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(user.id),
        role: Set("admin".into()),
        course_slug: Set(None),
        granted_by: Set(None),
        granted_at: Set(Utc::now()),
        revoked_by: Set(None),
        revoked_at: Set(None),
    };
    if let Err(e) = grant.insert(&tx).await {
        // Two commands at once: the unique index lets only one through.
        return Err(match e.sql_err() {
            Some(SqlErr::UniqueConstraintViolation(_)) => AdminError::AdminExists,
            _ => AdminError::Db(e),
        });
    }
    tx.commit().await?;
    Ok(user.id)
}
