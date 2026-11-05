//! The entitlement service: a verified provider event in, the payment
//! tables and `entitlement` brought up to date, exactly once.
//!
//! [`receive`] logs the event in `provider_event`, keyed by (`provider`,
//! `event_id`), and locks that row. An event already processed is a replay
//! and changes nothing. Otherwise the change is applied inside a savepoint
//! and `processed_at` set in the same transaction. A change that cannot be
//! applied yet, such as a refund for a payment not seen yet, is rolled back
//! to the savepoint and the event kept with its `error`, so a redelivery of
//! the same event applies it later.
//!
//! Order does not matter, by three rules (docs/specs/payments.md):
//! subscription state is replaced only by a state at least as new
//! (`state_at`); a campus entitlement only grows; a revocation is final.

use chrono::{DateTime, Utc};
use sea_orm::sea_query::{Expr, LockType, OnConflict};
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{
    Condition, ConnectionTrait as _, DatabaseConnection, DatabaseTransaction, DbBackend,
    QuerySelect as _, Set, Statement, TransactionTrait as _,
};
use uuid::Uuid;

use super::provider::{
    CancelReason, Change, Charge, Dispute, ProviderEvent, PurchasePaid, Refund, RefundReason,
    SubscriptionState, SubscriptionStatus,
};
use crate::entities::{
    app_user, entitlement, payment, price, product, provider_customer, provider_event, purchase,
    purchase_item, refund, subscription,
};

/// What [`receive`] did with an event.
#[derive(Debug, PartialEq, Eq)]
pub enum Outcome {
    /// The event was handled without error and marked processed. A repeat under
    /// a new event id, or a state older than the one held, may change nothing.
    Applied,
    /// Logged; the core does not act on this type.
    Ignored,
    /// Already processed: a replay, changing nothing.
    Duplicate,
    /// Logged with this reason and not applied; a redelivery retries it.
    NotApplied(String),
}

enum ApplyError {
    Unapplied(String),
    Db(DbErr),
}

impl From<DbErr> for ApplyError {
    fn from(e: DbErr) -> Self {
        Self::Db(e)
    }
}

fn unapplied(reason: impl Into<String>) -> ApplyError {
    ApplyError::Unapplied(reason.into())
}

/// Log and apply one verified event from `provider`.
///
/// # Errors
///
/// Returns the database error if any statement of the event's transaction
/// fails; the transaction is then rolled back.
pub async fn receive(
    db: &DatabaseConnection,
    provider: &str,
    event: &ProviderEvent,
) -> Result<Outcome, DbErr> {
    let tx = db.begin().await?;
    provider_event::Entity::insert(provider_event::ActiveModel {
        provider: Set(provider.to_owned()),
        event_id: Set(event.event_id.clone()),
        kind: Set(without_nul(&event.kind)),
        payload: Set(json_without_nul(&event.payload)),
        received_at: Set(Utc::now()),
        processed_at: Set(None),
        error: Set(None),
    })
    .on_conflict(
        OnConflict::columns([
            provider_event::Column::Provider,
            provider_event::Column::EventId,
        ])
        .do_nothing()
        .to_owned(),
    )
    .exec_without_returning(&tx)
    .await?;
    // The lock makes a concurrent delivery of the same event wait here, then
    // see it processed.
    let logged = provider_event::Entity::find_by_id((provider.to_owned(), event.event_id.clone()))
        .lock(LockType::Update)
        .one(&tx)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound("provider event just logged".into()))?;
    if logged.processed_at.is_some() {
        tx.commit().await?;
        return Ok(Outcome::Duplicate);
    }

    let savepoint = tx.begin().await?;
    let (outcome, error) = match apply(&savepoint, provider, event).await {
        Ok(true) => {
            savepoint.commit().await?;
            (Outcome::Applied, None)
        }
        Ok(false) => {
            savepoint.commit().await?;
            (Outcome::Ignored, None)
        }
        Err(ApplyError::Unapplied(reason)) => {
            savepoint.rollback().await?;
            (Outcome::NotApplied(reason.clone()), Some(reason))
        }
        Err(ApplyError::Db(e)) => return Err(e),
    };
    let mut row: provider_event::ActiveModel = logged.into();
    row.processed_at = Set(error.is_none().then(Utc::now));
    row.error = Set(error);
    row.update(&tx).await?;
    tx.commit().await?;
    Ok(outcome)
}

/// Apply the change. False for an event type the core does not act on.
async fn apply(
    tx: &DatabaseTransaction,
    provider: &str,
    event: &ProviderEvent,
) -> Result<bool, ApplyError> {
    let at = event.occurred_at;
    match &event.change {
        Change::Ignored => return Ok(false),
        Change::PurchasePaid(p) => purchase_paid(tx, provider, at, p).await?,
        Change::Subscription(s) => subscription_changed(tx, provider, at, s).await?,
        Change::Refund(r) => refunded(tx, provider, at, r).await?,
        Change::Dispute(d) => disputed(tx, provider, d).await?,
    }
    Ok(true)
}

fn is_currency(c: &str) -> bool {
    c.len() == 3 && c.bytes().all(|b| b.is_ascii_uppercase())
}

fn check_charge(c: &Charge) -> Result<(), ApplyError> {
    if !is_currency(&c.currency) || c.amount_minor < 0 {
        return Err(unapplied(format!(
            "charge {} has a bad currency or amount",
            c.provider_payment_id
        )));
    }
    Ok(())
}

/// The user must exist. Returns whether the account is live: a deleted
/// account's charges are still recorded, so they can be refunded or
/// disputed later, but nothing grants it access.
async fn user_is_live(tx: &DatabaseTransaction, id: Uuid) -> Result<bool, ApplyError> {
    app_user::Entity::find_by_id(id)
        .one(tx)
        .await?
        .map(|u| u.deleted_at.is_none())
        .ok_or_else(|| unapplied(format!("no user {id}")))
}

/// Postgres text and jsonb cannot hold a NUL character; a provider may
/// pass one through from what a customer typed. Replace it rather than
/// fail the event for good.
fn without_nul(s: &str) -> String {
    s.replace('\0', "\u{FFFD}")
}

fn json_without_nul(v: &serde_json::Value) -> serde_json::Value {
    use serde_json::Value;
    match v {
        Value::String(s) => Value::String(without_nul(s)),
        Value::Array(a) => Value::Array(a.iter().map(json_without_nul).collect()),
        Value::Object(o) => Value::Object(
            o.iter()
                .map(|(k, v)| (without_nul(k), json_without_nul(v)))
                .collect(),
        ),
        other => other.clone(),
    }
}

async fn remember_customer(
    tx: &DatabaseTransaction,
    user_id: Uuid,
    provider: &str,
    customer_id: Option<&str>,
) -> Result<(), DbErr> {
    let Some(customer_id) = customer_id else {
        return Ok(());
    };
    provider_customer::Entity::insert(provider_customer::ActiveModel {
        user_id: Set(user_id),
        provider: Set(provider.to_owned()),
        customer_id: Set(customer_id.to_owned()),
        created_at: Set(Utc::now()),
    })
    .on_conflict(OnConflict::new().do_nothing().to_owned())
    .exec_without_returning(tx)
    .await?;
    Ok(())
}

/// The payment with this provider id, locked when `lock` is set. Code that
/// also locks a subscription takes the subscription first, then the
/// payment, so two transactions never wait on each other in a circle.
async fn find_payment(
    tx: &DatabaseTransaction,
    provider: &str,
    provider_payment_id: &str,
    lock: bool,
) -> Result<Option<payment::Model>, DbErr> {
    let mut q = payment::Entity::find()
        .filter(payment::Column::Provider.eq(provider))
        .filter(payment::Column::ProviderPaymentId.eq(provider_payment_id));
    if lock {
        q = q.lock(LockType::Update);
    }
    q.one(tx).await
}

/// A course purchase is paid: the purchase, its items, the payment, and,
/// for a live account, one course entitlement per item from now with no
/// end. A deleted account's purchase is recorded but grants nothing.
async fn purchase_paid(
    tx: &DatabaseTransaction,
    provider: &str,
    at: DateTime<Utc>,
    p: &PurchasePaid,
) -> Result<(), ApplyError> {
    let charge = &p.charge;
    if charge.failure_reason.is_some() {
        return Err(unapplied("a paid purchase carries a failed charge"));
    }
    check_charge(charge)?;
    if p.items.is_empty() {
        return Err(unapplied("a paid purchase with no items"));
    }
    // Two events for one payment, under different event ids, can arrive at
    // once; while the payment row does not exist there is nothing to lock,
    // so hold a lock on its name until this transaction ends.
    tx.query_one_raw(Statement::from_sql_and_values(
        DbBackend::Postgres,
        "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        [format!("payment {provider} {}", charge.provider_payment_id).into()],
    ))
    .await?;
    if let Some(existing) = find_payment(tx, provider, &charge.provider_payment_id, true).await? {
        // Recorded already under another event id, if it is this user's
        // purchase; a charge id that belongs to anything else is refused.
        let owner = match existing.purchase_id {
            Some(pid) => purchase::Entity::find_by_id(pid)
                .one(tx)
                .await?
                .and_then(|p| p.user_id),
            None => None,
        };
        if owner == Some(p.user_id) {
            return Ok(());
        }
        return Err(unapplied(format!(
            "charge {} belongs to another purchase or subscription",
            charge.provider_payment_id
        )));
    }
    let live = user_is_live(tx, p.user_id).await?;

    let mut lines = Vec::with_capacity(p.items.len());
    let mut total: i64 = 0;
    for (i, item) in p.items.iter().enumerate() {
        let price = price::Entity::find_by_id(item.price_id)
            .one(tx)
            .await?
            .ok_or_else(|| unapplied(format!("no price {}", item.price_id)))?;
        let product = product::Entity::find_by_id(price.product_id)
            .one(tx)
            .await?
            .ok_or_else(|| unapplied(format!("no product for price {}", price.id)))?;
        let ("course", Some(course), None) =
            (product.kind.as_str(), product.course_slug, &price.interval)
        else {
            return Err(unapplied(format!(
                "price {} is not a one time course price",
                price.id
            )));
        };
        if price.currency != charge.currency || item.amount_minor < 0 {
            return Err(unapplied(format!(
                "item for price {} has a bad currency or amount",
                price.id
            )));
        }
        total = total
            .checked_add(item.amount_minor)
            .ok_or_else(|| unapplied("purchase total overflows"))?;
        let line = i32::try_from(i + 1).map_err(|_| unapplied("too many items"))?;
        lines.push((line, item, course));
    }
    remember_customer(tx, p.user_id, provider, p.customer_id.as_deref()).await?;

    let now = Utc::now();
    let purchase_id = Uuid::new_v4();
    purchase::ActiveModel {
        id: Set(purchase_id),
        user_id: Set(Some(p.user_id)),
        status: Set("paid".into()),
        currency: Set(charge.currency.clone()),
        total_minor: Set(total),
        provider_checkout_id: Set(p.checkout_id.clone()),
        created_at: Set(now),
        paid_at: Set(Some(at)),
    }
    .insert(tx)
    .await?;
    purchase_item::Entity::insert_many(lines.iter().map(|(line, item, course)| {
        purchase_item::ActiveModel {
            purchase_id: Set(purchase_id),
            line: Set(*line),
            price_id: Set(item.price_id),
            course_slug: Set(course.clone()),
            amount_minor: Set(item.amount_minor),
        }
    }))
    .exec_without_returning(tx)
    .await?;
    payment::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(Some(p.user_id)),
        purchase_id: Set(Some(purchase_id)),
        subscription_id: Set(None),
        status: Set("succeeded".into()),
        amount_minor: Set(charge.amount_minor),
        currency: Set(charge.currency.clone()),
        failure_reason: Set(None),
        provider: Set(provider.to_owned()),
        provider_payment_id: Set(charge.provider_payment_id.clone()),
        at: Set(at),
    }
    .insert(tx)
    .await?;
    if !live {
        return Ok(());
    }
    entitlement::Entity::insert_many(lines.iter().map(|(line, _, course)| {
        entitlement::ActiveModel {
            id: Set(Uuid::new_v4()),
            user_id: Set(p.user_id),
            scope: Set("course".into()),
            course_slug: Set(Some(course.clone())),
            source: Set("purchase".into()),
            purchase_id: Set(Some(purchase_id)),
            purchase_line: Set(Some(*line)),
            subscription_id: Set(None),
            granted_by: Set(None),
            valid_from: Set(now),
            valid_until: Set(None),
            revoked_at: Set(None),
            revoke_reason: Set(None),
        }
    }))
    .exec_without_returning(tx)
    .await?;
    Ok(())
}

/// The provider's state of a subscription, with the charge that made it.
async fn subscription_changed(
    tx: &DatabaseTransaction,
    provider: &str,
    at: DateTime<Utc>,
    s: &SubscriptionState,
) -> Result<(), ApplyError> {
    let price = price::Entity::find_by_id(s.price_id)
        .one(tx)
        .await?
        .ok_or_else(|| unapplied(format!("no price {}", s.price_id)))?;
    let product = product::Entity::find_by_id(price.product_id)
        .one(tx)
        .await?
        .ok_or_else(|| unapplied(format!("no product for price {}", price.id)))?;
    if product.kind != "subscription" || price.interval.is_none() {
        return Err(unapplied(format!("price {} is not a plan price", price.id)));
    }
    if s.current_period_end < s.current_period_start {
        return Err(unapplied("the period ends before it starts"));
    }
    if let Some(c) = &s.charge {
        check_charge(c)?;
        if c.currency != price.currency {
            return Err(unapplied(format!(
                "charge {} is not in the plan's currency",
                c.provider_payment_id
            )));
        }
    }
    // A paid period grants access to a live account: an active state whose
    // charge, if it carries one, succeeded. An active state with a declined
    // charge is not a paid period.
    let live = user_is_live(tx, s.user_id).await?;
    let grants = live
        && matches!(s.status, SubscriptionStatus::Active)
        && s.charge.as_ref().is_none_or(|c| c.failure_reason.is_none());
    remember_customer(tx, s.user_id, provider, s.customer_id.as_deref()).await?;

    let (status, canceled_at) = match s.status {
        SubscriptionStatus::Active => ("active", None),
        SubscriptionStatus::PastDue => ("past_due", None),
        SubscriptionStatus::Canceled { at, .. } => ("canceled", Some(at)),
        SubscriptionStatus::Ended => ("ended", None),
    };
    subscription::Entity::insert(subscription::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(Some(s.user_id)),
        price_id: Set(s.price_id),
        status: Set(status.into()),
        current_period_start: Set(s.current_period_start),
        current_period_end: Set(s.current_period_end),
        cancel_at_period_end: Set(s.cancel_at_period_end),
        canceled_at: Set(canceled_at),
        provider: Set(provider.to_owned()),
        provider_subscription_id: Set(s.provider_subscription_id.clone()),
        state_at: Set(at),
    })
    .on_conflict(
        OnConflict::columns([
            subscription::Column::Provider,
            subscription::Column::ProviderSubscriptionId,
        ])
        .do_nothing()
        .to_owned(),
    )
    .exec_without_returning(tx)
    .await?;
    // Locking the subscription serialises every change to it and to its
    // entitlement.
    let sub = subscription::Entity::find()
        .filter(subscription::Column::Provider.eq(provider))
        .filter(subscription::Column::ProviderSubscriptionId.eq(&s.provider_subscription_id))
        .lock(LockType::Update)
        .one(tx)
        .await?
        .ok_or_else(|| DbErr::RecordNotFound("subscription just upserted".into()))?;
    if sub.user_id.is_some_and(|u| u != s.user_id) {
        return Err(unapplied(format!(
            "subscription {} belongs to another user",
            s.provider_subscription_id
        )));
    }
    if at > sub.state_at {
        let mut row: subscription::ActiveModel = sub.clone().into();
        row.price_id = Set(s.price_id);
        row.status = Set(status.into());
        row.current_period_start = Set(s.current_period_start);
        row.current_period_end = Set(s.current_period_end);
        row.cancel_at_period_end = Set(s.cancel_at_period_end);
        row.canceled_at = Set(canceled_at);
        row.state_at = Set(at);
        row.update(tx).await?;
    }

    if let Some(c) = &s.charge {
        payment::Entity::insert(payment::ActiveModel {
            id: Set(Uuid::new_v4()),
            user_id: Set(Some(s.user_id)),
            purchase_id: Set(None),
            subscription_id: Set(Some(sub.id)),
            status: Set(if c.failure_reason.is_some() {
                "failed"
            } else {
                "succeeded"
            }
            .into()),
            amount_minor: Set(c.amount_minor),
            currency: Set(c.currency.clone()),
            failure_reason: Set(c.failure_reason.as_deref().map(without_nul)),
            provider: Set(provider.to_owned()),
            provider_payment_id: Set(c.provider_payment_id.clone()),
            at: Set(at),
        })
        .on_conflict(
            OnConflict::columns([
                payment::Column::Provider,
                payment::Column::ProviderPaymentId,
            ])
            .do_nothing()
            .to_owned(),
        )
        .exec_without_returning(tx)
        .await?;
        // The row is this charge, or one recorded before under its id.
        let pay = find_payment(tx, provider, &c.provider_payment_id, false)
            .await?
            .ok_or_else(|| DbErr::RecordNotFound("payment just upserted".into()))?;
        if pay.subscription_id != Some(sub.id) {
            return Err(unapplied(format!(
                "charge {} belongs to another purchase or subscription",
                c.provider_payment_id
            )));
        }
        // One charge id reported failed and then succeeded: success wins,
        // in either order, and a failure never overwrites it.
        if pay.status == "failed" && c.failure_reason.is_none() {
            let mut row: payment::ActiveModel = pay.into();
            row.status = Set("succeeded".into());
            row.failure_reason = Set(None);
            row.update(tx).await?;
        }
    }

    // From this event's own state, not the stored one, so a late event
    // still counts: a paid period extends, a cancellation revokes.
    match s.status {
        SubscriptionStatus::Active if grants => {
            extend_campus(tx, sub.id, s.user_id, s.current_period_end).await?;
        }
        SubscriptionStatus::Active | SubscriptionStatus::PastDue | SubscriptionStatus::Ended => {}
        SubscriptionStatus::Canceled { reason, .. } => {
            let reason = match reason {
                CancelReason::Admin => "admin",
                CancelReason::Refund => "refund",
                CancelReason::FailedRenewal => "failed_renewal",
            };
            revoke_campus(tx, sub.id, s.user_id, s.current_period_end, reason).await?;
        }
    }
    Ok(())
}

async fn campus_entitlement(
    tx: &DatabaseTransaction,
    subscription_id: Uuid,
) -> Result<Option<entitlement::Model>, DbErr> {
    entitlement::Entity::find()
        .filter(entitlement::Column::SubscriptionId.eq(subscription_id))
        .one(tx)
        .await
}

fn new_campus(
    subscription_id: Uuid,
    user_id: Uuid,
    until: DateTime<Utc>,
) -> entitlement::ActiveModel {
    entitlement::ActiveModel {
        id: Set(Uuid::new_v4()),
        user_id: Set(user_id),
        scope: Set("campus".into()),
        course_slug: Set(None),
        source: Set("subscription".into()),
        purchase_id: Set(None),
        purchase_line: Set(None),
        subscription_id: Set(Some(subscription_id)),
        granted_by: Set(None),
        valid_from: Set(Utc::now()),
        valid_until: Set(Some(until)),
        revoked_at: Set(None),
        revoke_reason: Set(None),
    }
}

/// A paid period: the campus entitlement runs at least until `until`. It
/// never shrinks, and a revoked one stays revoked.
async fn extend_campus(
    tx: &DatabaseTransaction,
    subscription_id: Uuid,
    user_id: Uuid,
    until: DateTime<Utc>,
) -> Result<(), DbErr> {
    match campus_entitlement(tx, subscription_id).await? {
        None => {
            new_campus(subscription_id, user_id, until)
                .insert(tx)
                .await?;
        }
        Some(e) if e.revoked_at.is_none() && e.valid_until.is_none_or(|v| v < until) => {
            let mut row: entitlement::ActiveModel = e.into();
            row.valid_until = Set(Some(until));
            row.update(tx).await?;
        }
        Some(_) => {}
    }
    Ok(())
}

/// Revoke the campus entitlement now, for good. If none exists yet, write
/// it already revoked, so a late paid period cannot open it.
async fn revoke_campus(
    tx: &DatabaseTransaction,
    subscription_id: Uuid,
    user_id: Uuid,
    until: DateTime<Utc>,
    reason: &str,
) -> Result<(), DbErr> {
    let now = Utc::now();
    match campus_entitlement(tx, subscription_id).await? {
        None => {
            let mut row = new_campus(subscription_id, user_id, until);
            row.revoked_at = Set(Some(now));
            row.revoke_reason = Set(Some(reason.into()));
            row.insert(tx).await?;
        }
        Some(e) if e.revoked_at.is_none() => {
            let mut row: entitlement::ActiveModel = e.into();
            row.revoked_at = Set(Some(now));
            row.revoke_reason = Set(Some(reason.into()));
            row.update(tx).await?;
        }
        Some(_) => {}
    }
    Ok(())
}

/// Revoke the live entitlements of a purchase, or of one of its lines.
async fn revoke_purchase(
    tx: &DatabaseTransaction,
    purchase_id: Uuid,
    line: Option<i32>,
    reason: &str,
) -> Result<(), DbErr> {
    let mut which = Condition::all()
        .add(entitlement::Column::PurchaseId.eq(purchase_id))
        .add(entitlement::Column::RevokedAt.is_null());
    if let Some(line) = line {
        which = which.add(entitlement::Column::PurchaseLine.eq(line));
    }
    entitlement::Entity::update_many()
        .col_expr(entitlement::Column::RevokedAt, Expr::value(Utc::now()))
        .col_expr(entitlement::Column::RevokeReason, Expr::value(reason))
        .filter(which)
        .exec(tx)
        .await?;
    Ok(())
}

/// Money returned: record it, and for a purchase revoke the refunded
/// item's entitlement, or every item's for a whole refund.
async fn refunded(
    tx: &DatabaseTransaction,
    provider: &str,
    at: DateTime<Utc>,
    r: &Refund,
) -> Result<(), ApplyError> {
    let pay = find_payment(tx, provider, &r.provider_payment_id, true)
        .await?
        .ok_or_else(|| unapplied(format!("no payment {} yet", r.provider_payment_id)))?;
    if pay.status == "failed" {
        return Err(unapplied(format!(
            "payment {} failed; there is nothing to refund",
            r.provider_payment_id
        )));
    }
    let seen = refund::Entity::find()
        .filter(refund::Column::PaymentId.eq(pay.id))
        .filter(refund::Column::ProviderRefundId.eq(&r.provider_refund_id))
        .one(tx)
        .await?;
    if seen.is_some() {
        return Ok(());
    }
    if r.amount_minor <= 0 {
        return Err(unapplied("a refund of nothing"));
    }
    let item_purchase = match (r.purchase_line, pay.purchase_id) {
        (None, _) => None,
        (Some(_), None) => return Err(unapplied("a subscription payment has no lines")),
        (Some(line), Some(pid)) => {
            purchase_item::Entity::find_by_id((pid, line))
                .one(tx)
                .await?
                .ok_or_else(|| unapplied(format!("purchase has no line {line}")))?;
            Some(pid)
        }
    };
    refund::ActiveModel {
        id: Set(Uuid::new_v4()),
        payment_id: Set(pay.id),
        purchase_id: Set(item_purchase),
        purchase_line: Set(r.purchase_line),
        amount_minor: Set(r.amount_minor),
        reason: Set(match r.reason {
            RefundReason::Requested => "requested",
            RefundReason::Dispute => "dispute",
            RefundReason::Other => "other",
        }
        .into()),
        provider_refund_id: Set(r.provider_refund_id.clone()),
        at: Set(at),
    }
    .insert(tx)
    .await?;

    // The whole charge is refunded once the refunds add up to it. A refund
    // of part of the charge that names no item revokes nothing.
    let refunds = refund::Entity::find()
        .filter(refund::Column::PaymentId.eq(pay.id))
        .all(tx)
        .await?;
    let refunded = refunds
        .iter()
        .fold(0i64, |sum, x| sum.saturating_add(x.amount_minor));
    let covered = refunded >= pay.amount_minor;
    let reason = match r.reason {
        RefundReason::Dispute => "dispute",
        RefundReason::Requested | RefundReason::Other => "refund",
    };
    let whole = match pay.purchase_id {
        None => covered,
        Some(pid) => {
            if covered {
                revoke_purchase(tx, pid, None, reason).await?;
            } else if let Some(line) = r.purchase_line {
                revoke_purchase(tx, pid, Some(line), reason).await?;
            }
            let items = purchase_item::Entity::find()
                .filter(purchase_item::Column::PurchaseId.eq(pid))
                .all(tx)
                .await?;
            let whole = covered
                || items
                    .iter()
                    .all(|i| refunds.iter().any(|x| x.purchase_line == Some(i.line)));
            let mut row: purchase::ActiveModel = purchase::Entity::find_by_id(pid)
                .one(tx)
                .await?
                .ok_or_else(|| DbErr::RecordNotFound("purchase of a payment".into()))?
                .into();
            row.status = Set(if whole { "refunded" } else { "part_refunded" }.into());
            row.update(tx).await?;
            whole
        }
    };
    let mut row: payment::ActiveModel = pay.into();
    row.status = Set(if whole { "refunded" } else { "part_refunded" }.into());
    row.update(tx).await?;
    Ok(())
}

/// A dispute: revoke everything the payment bought, for good.
async fn disputed(tx: &DatabaseTransaction, provider: &str, d: &Dispute) -> Result<(), ApplyError> {
    // Not locked: the subscription is locked below, and it comes first.
    let pay = find_payment(tx, provider, &d.provider_payment_id, false)
        .await?
        .ok_or_else(|| unapplied(format!("no payment {} yet", d.provider_payment_id)))?;
    if let Some(pid) = pay.purchase_id {
        revoke_purchase(tx, pid, None, "dispute").await?;
    } else if let Some(sid) = pay.subscription_id {
        let sub = subscription::Entity::find_by_id(sid)
            .lock(LockType::Update)
            .one(tx)
            .await?
            .ok_or_else(|| DbErr::RecordNotFound("subscription of a payment".into()))?;
        if let Some(user) = sub.user_id {
            revoke_campus(tx, sid, user, sub.current_period_end, "dispute").await?;
        }
    }
    Ok(())
}
