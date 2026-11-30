//! Synced progress and desk notes: `POST /api/sync/push` and `POST /api/sync/pull`.
//!
//! The protocol, the merge rule and the limits are in
//! docs/specs/synced-progress.md; the `note` entity (merge rule, caps, stream
//! per entity) is in backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md. Every handler starts from the session's
//! user and filters every query by it; no request carries a user id. The
//! CSRF and Origin guard (`auth::protect`) covers both POSTs.

use std::cmp::Ordering;
use std::collections::HashMap;
use std::num::NonZeroU32;
use std::sync::Arc;

use axum::body::Bytes;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::post;
use axum::{Json, Router};
use axum_extra::extract::cookie::CookieJar;
use chrono::{DateTime, Duration, SecondsFormat, Utc};
use governor::clock::Clock;
use governor::middleware::RateLimitingMiddleware;
use governor::state::keyed::DefaultKeyedStateStore;
use governor::{DefaultKeyedRateLimiter, Quota, RateLimiter};
use sea_orm::sea_query::{Expr, OnConflict};
use sea_orm::{ActiveModelTrait as _, ColumnTrait as _, DbErr, EntityTrait as _, QueryFilter as _};
use sea_orm::{
    ConnectionTrait, DatabaseConnection, DatabaseTransaction, PaginatorTrait as _, QueryOrder as _,
    QuerySelect as _, Set, TransactionTrait as _,
};
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use uuid::Uuid;

use crate::auth::current_session;
use crate::entities::{change_log, device, episode, episode_progress, note, sync_cursor};

const MAX_CHANGES: usize = 500;
const DEFAULT_PAGE: u64 = 200;
const MAX_PAGE: u64 = 500;
const MAX_SLUG: usize = 200;
const MAX_LABEL: usize = 100;
/// Requests per minute and user across both endpoints; a client makes a few a minute.
const REQUESTS_PER_MINUTE: NonZeroU32 = NonZeroU32::new(300).unwrap();
/// How many requests may arrive at once before the limit bites.
const BURST: NonZeroU32 = NonZeroU32::new(150).unwrap();
const PLATFORMS: [&str; 6] = ["web", "macos", "windows", "linux", "ios", "android"];
const ENTITY: &str = "episode_progress";
const STREAM: &str = "records";
const NOTE: &str = "note";
/// The `sync_cursor` stream and the `change_log` entity a pull reads: the
/// server derives the stream from the entity and never trusts one from the
/// client, so one runner cannot move another's cursor on the same device.
fn stream_of(entity: &str) -> Option<&'static str> {
    match entity {
        ENTITY => Some(STREAM),
        NOTE => Some(NOTE),
        _ => None,
    }
}
/// Live notes an account may hold (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 3).
const MAX_LIVE_NOTES: u64 = 2000;
const MAX_NOTE_TEXT: usize = 20_000;
const MAX_NOTE_AT: usize = 64;
/// A note dated further ahead than this is refused at push time.
const MAX_AHEAD_DAYS: i64 = 1;
/// The first half of the two integer advisory lock key a user's pushes take.
/// Postgres keeps the two integer form apart from the single bigint form the
/// payments code uses (`hashtextextended`), so the two can never share a lock.
const LOCK_CLASS: i32 = 0x5359_4e43; // "SYNC"

#[derive(Clone)]
struct SyncState {
    db: DatabaseConnection,
    limiter: Arc<DefaultKeyedRateLimiter<Uuid>>,
}

/// The sync router: `POST /api/sync/push` and `POST /api/sync/pull`, rate limited per user.
///
/// Spawns a background sweep task when a Tokio runtime is running.
pub fn routes(db: DatabaseConnection) -> Router {
    let quota = Quota::per_minute(REQUESTS_PER_MINUTE).allow_burst(BURST);
    let limiter = Arc::new(RateLimiter::keyed(quota));
    // Forget keys that have fully recovered, on the same ten minute beat as the
    // sign in limiters (main.rs). The task holds only a weak handle, so it ends
    // at its first tick after the router is dropped (up to ten minutes later).
    // Without a runtime (never in the server) nothing sweeps, and `user_id` still sweeps when the table grows large.
    if let Ok(rt) = tokio::runtime::Handle::try_current() {
        let weak = Arc::downgrade(&limiter);
        rt.spawn(async move {
            let mut tick = tokio::time::interval(std::time::Duration::from_secs(600));
            loop {
                tick.tick().await;
                match weak.upgrade() {
                    Some(l) => {
                        sweep(&l);
                    }
                    None => break,
                }
            }
        });
    }
    Router::new()
        .route("/api/sync/push", post(push))
        .route("/api/sync/pull", post(pull))
        .with_state(SyncState { db, limiter })
}

/// Forget every user whose limit has fully recovered, so the table does not
/// grow without bound; returns how many users are still tracked.
pub fn sweep<C: Clock, M: RateLimitingMiddleware<C::Instant>>(
    limiter: &RateLimiter<Uuid, DefaultKeyedStateStore<Uuid>, C, M>,
) -> usize {
    limiter.retain_recent();
    limiter.shrink_to_fit();
    limiter.len()
}

#[derive(Debug)]
enum SyncError {
    SignedOut,
    Invalid,
    /// One change of a push is refused; the answer names it.
    InvalidAt(usize),
    /// The change at this index would take the live note count over the cap.
    OverCap(usize),
    Device,
    Rate,
    WrongUser,
    Internal(String),
}

impl From<DbErr> for SyncError {
    fn from(e: DbErr) -> Self {
        Self::Internal(e.to_string())
    }
}

impl IntoResponse for SyncError {
    fn into_response(self) -> Response {
        let (status, code) = match self {
            Self::SignedOut => (StatusCode::UNAUTHORIZED, "signed_out"),
            Self::Invalid => (StatusCode::BAD_REQUEST, "invalid"),
            Self::InvalidAt(index) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "error": "invalid", "index": index })),
                )
                    .into_response();
            }
            Self::OverCap(index) => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(json!({ "error": "over_cap", "index": index })),
                )
                    .into_response();
            }
            Self::Device => (StatusCode::FORBIDDEN, "device"),
            Self::Rate => (StatusCode::TOO_MANY_REQUESTS, "rate"),
            Self::WrongUser => (StatusCode::CONFLICT, "wrong_user"),
            Self::Internal(e) => {
                tracing::error!(error = %e, "sync request failed");
                (StatusCode::INTERNAL_SERVER_ERROR, "internal")
            }
        };
        (status, Json(json!({ "error": code }))).into_response()
    }
}

/// The signed in user's id, or `SignedOut`; refuses a user over the rate limit,
/// and a client whose idea of who is signed in differs from the cookie's.
async fn user_id(
    st: &SyncState,
    jar: &CookieJar,
    expect: impl Fn(&Bytes) -> Option<Uuid>,
    body: &Bytes,
) -> Result<Uuid, SyncError> {
    let user = match current_session(&st.db, jar).await? {
        Some(c) => c.user.id,
        None => return Err(SyncError::SignedOut),
    };
    if st.limiter.len() > 10_000 {
        sweep(&st.limiter);
    }
    st.limiter.check_key(&user).map_err(|_| SyncError::Rate)?;
    if expect(body).is_some_and(|u| u != user) {
        return Err(SyncError::WrongUser);
    }
    Ok(user)
}

/// The `expectUser` a request body names, if it is JSON and has one.
fn expected_user(body: &Bytes) -> Option<Uuid> {
    serde_json::from_slice::<Value>(body)
        .ok()?
        .get("expectUser")?
        .as_str()?
        .parse()
        .ok()
}

fn parse<T: serde::de::DeserializeOwned>(body: &Bytes) -> Result<T, SyncError> {
    serde_json::from_slice(body).map_err(|_| SyncError::Invalid)
}

/// An RFC 3339 time, cut to the millisecond (what the web client writes).
fn parse_time(s: &str) -> Result<DateTime<Utc>, SyncError> {
    let t = DateTime::parse_from_rfc3339(s).map_err(|_| SyncError::Invalid)?;
    DateTime::from_timestamp_millis(t.timestamp_millis()).ok_or(SyncError::Invalid)
}

fn show(t: Option<DateTime<Utc>>) -> Value {
    t.map_or(Value::Null, |t| {
        Value::String(t.to_rfc3339_opts(SecondsFormat::Millis, true))
    })
}

/// The merge rule for one time field: a value beats none, and of two values
/// the earlier wins. Commutative, associative and idempotent.
fn earliest(a: Option<DateTime<Utc>>, b: Option<DateTime<Utc>>) -> Option<DateTime<Utc>> {
    match (a, b) {
        (Some(x), Some(y)) => Some(x.min(y)),
        (x, None) => x,
        (None, y) => y,
    }
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PushReq {
    device_id: Uuid,
    #[serde(default = "web")]
    platform: String,
    #[serde(default)]
    label: String,
    changes: Vec<ChangeIn>,
    #[serde(default)]
    #[expect(
        dead_code,
        reason = "read from the raw body by expected_user; the field stays so a malformed expectUser is still refused when the body is parsed"
    )]
    expect_user: Option<Uuid>,
}

fn web() -> String {
    "web".into()
}

#[derive(Deserialize)]
struct ChangeIn {
    entity: String,
    key: Value,
    row: Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct KeyIn {
    course_slug: String,
    episode_slug: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RowIn {
    #[serde(default)]
    lecture_done_at: Option<String>,
    #[serde(default)]
    handout_seen_at: Option<String>,
    #[serde(default)]
    deck_done_at: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NoteKeyIn {
    course_key: String,
    id: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NoteRowIn {
    #[serde(default)]
    text: Option<String>,
    #[serde(default)]
    at: Option<String>,
    #[serde(default)]
    updated_at: Option<String>,
    #[serde(default)]
    deleted_at: Option<String>,
}

/// A change that has passed validation.
enum Valid {
    Progress {
        course: String,
        episode: String,
        lecture: Option<DateTime<Utc>>,
        handout: Option<DateTime<Utc>>,
        deck: Option<DateTime<Utc>>,
    },
    Note {
        course_key: String,
        id: String,
        state: NoteState,
    },
}

/// The live half of a note: its text, when it was made (as sent) and its `updatedAt`.
#[derive(Clone, Debug, PartialEq, Eq)]
struct LiveNote {
    text: String,
    at: String,
    updated: DateTime<Utc>,
}

/// What is known of one note: an optional live item and an optional tombstone time.
#[derive(Clone, Debug, PartialEq, Eq, Default)]
struct NoteState {
    live: Option<LiveNote>,
    deleted: Option<DateTime<Utc>>,
}

impl NoteState {
    /// Drop a live item that a tombstone is not earlier than.
    fn normal(mut self) -> Self {
        if let (Some(l), Some(d)) = (&self.live, self.deleted)
            && l.updated <= d
        {
            self.live = None;
        }
        self
    }

    fn from_row(r: &note::Model) -> Self {
        Self {
            live: r
                .deleted_at
                .is_none_or(|d| r.updated_at > d)
                .then(|| LiveNote {
                    text: r.text.clone(),
                    at: r.at.clone(),
                    updated: r.updated_at,
                }),
            deleted: r.deleted_at,
        }
    }
}

/// The item as JavaScript `JSON.stringify` writes it with its keys sorted: the
/// text a tie on `updatedAt` is broken by (backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md, section 2).
fn canonical(id: &str, l: &LiveNote) -> String {
    json!({ "at": l.at, "id": id, "text": l.text, "updatedAt": show(Some(l.updated)) }).to_string()
}

/// Of two live items: the later `updatedAt`; on a tie the smaller canonical
/// text in UTF-16 code unit order (what JavaScript `<=` does; Rust's own string
/// order is by bytes, which disagrees for an astral character against
/// U+E000 to U+FFFF).
fn later_note<'a>(id: &str, a: &'a LiveNote, b: &'a LiveNote) -> &'a LiveNote {
    match a.updated.cmp(&b.updated) {
        Ordering::Greater => a,
        Ordering::Less => b,
        Ordering::Equal => {
            let order = canonical(id, a)
                .encode_utf16()
                .cmp(canonical(id, b).encode_utf16()); // rule: note-tie-utf16
            if order == Ordering::Greater { b } else { a }
        }
    }
}

/// The merge rule for a note: commutative, associative and idempotent, and it
/// reads no clock.
fn merge_note(id: &str, a: &NoteState, b: &NoteState) -> NoteState {
    let live = match (&a.live, &b.live) {
        (Some(x), Some(y)) => Some(later_note(id, x, y).clone()),
        (Some(x), None) | (None, Some(x)) => Some(x.clone()),
        (None, None) => None,
    };
    NoteState {
        live,
        deleted: a.deleted.max(b.deleted),
    }
    .normal()
}

/// The catalogue's slug pattern, `^[a-z0-9]+(-[a-z0-9]+)*$`, up to 200 characters.
fn slug_ok(s: &str) -> bool {
    s.len() <= MAX_SLUG
        && s.split('-').all(|p| {
            !p.is_empty()
                && p.bytes()
                    .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())
        })
}

fn validate(req: &PushReq) -> Result<Vec<Valid>, SyncError> {
    if req.changes.len() > MAX_CHANGES
        || !PLATFORMS.contains(&req.platform.as_str())
        || req.label.chars().count() > MAX_LABEL
        || req.label.chars().any(char::is_control)
    {
        return Err(SyncError::Invalid);
    }
    let now = Utc::now();
    req.changes
        .iter()
        .enumerate()
        .map(|(i, c)| match c.entity.as_str() {
            ENTITY => validate_progress(i, c),
            NOTE => validate_note(i, c, now),
            _ => Err(SyncError::InvalidAt(i)),
        })
        .collect()
}

fn validate_progress(i: usize, c: &ChangeIn) -> Result<Valid, SyncError> {
    let bad = |_| SyncError::InvalidAt(i);
    let key: KeyIn = serde_json::from_value(c.key.clone()).map_err(bad)?;
    let row: RowIn = serde_json::from_value(c.row.clone()).map_err(bad)?;
    if !slug_ok(&key.course_slug) || !slug_ok(&key.episode_slug) {
        return Err(SyncError::InvalidAt(i));
    }
    let opt = |s: &Option<String>| {
        s.as_deref()
            .map(parse_time)
            .transpose()
            .map_err(|_| SyncError::InvalidAt(i))
    };
    Ok(Valid::Progress {
        course: key.course_slug,
        episode: key.episode_slug,
        lecture: opt(&row.lecture_done_at)?,
        handout: opt(&row.handout_seen_at)?,
        deck: opt(&row.deck_done_at)?,
    })
}

/// `school/course`: exactly one '/', each part the catalogue's slug pattern.
fn course_key_ok(k: &str) -> bool {
    k.split_once('/')
        .is_some_and(|(school, course)| slug_ok(school) && slug_ok(course)) // rule: note-course-key
}

fn validate_note(i: usize, c: &ChangeIn, now: DateTime<Utc>) -> Result<Valid, SyncError> {
    let bad = |_| SyncError::InvalidAt(i);
    let key: NoteKeyIn = serde_json::from_value(c.key.clone()).map_err(bad)?;
    let row: NoteRowIn = serde_json::from_value(c.row.clone()).map_err(bad)?;
    if !course_key_ok(&key.course_key)
        || key.id.is_empty()
        || key.id.chars().count() > MAX_SLUG
        || key.id.chars().any(char::is_control)
    {
        return Err(SyncError::InvalidAt(i));
    }
    let time = |s: &str| {
        let t = parse_time(s).map_err(|_| SyncError::InvalidAt(i))?;
        let too_far = t > now + Duration::days(MAX_AHEAD_DAYS); // rule: note-future-cap
        if too_far {
            return Err(SyncError::InvalidAt(i));
        }
        Ok(t)
    };
    let live = match (row.text, row.at, row.updated_at) {
        (Some(text), Some(at), Some(updated)) => {
            if text.chars().count() > MAX_NOTE_TEXT
                || text.contains('\0') // rule: note-text-no-nul (Postgres text cannot hold U+0000)
                || at.chars().count() > MAX_NOTE_AT
                || at.chars().any(char::is_control)
            {
                return Err(SyncError::InvalidAt(i));
            }
            Some(LiveNote {
                text,
                at,
                updated: time(&updated)?,
            })
        }
        (None, None, None) => None,
        _ => return Err(SyncError::InvalidAt(i)),
    };
    let deleted = row.deleted_at.as_deref().map(time).transpose()?;
    if live.is_none() && deleted.is_none() {
        return Err(SyncError::InvalidAt(i));
    }
    Ok(Valid::Note {
        course_key: key.course_key,
        id: key.id,
        state: NoteState { live, deleted }.normal(),
    })
}

/// Register the device for this user, or refresh it. A device id that
/// belongs to another user, or is revoked, is refused.
async fn touch_device(
    tx: &DatabaseTransaction,
    user: Uuid,
    id: Uuid,
    platform: &str,
    label: &str,
) -> Result<(), SyncError> {
    let now = Utc::now();
    device::Entity::insert(device::ActiveModel {
        id: Set(id),
        user_id: Set(user),
        platform: Set(platform.to_owned()),
        label: Set(label.to_owned()),
        token_hash: Set(None),
        created_at: Set(now),
        last_seen_at: Set(now),
        revoked_at: Set(None),
    })
    .on_conflict(
        OnConflict::column(device::Column::Id)
            .do_nothing()
            .to_owned(),
    )
    .exec_without_returning(tx)
    .await?;
    let d = device::Entity::find_by_id(id)
        .one(tx)
        .await?
        .ok_or_else(|| SyncError::Internal("device just inserted".into()))?;
    if d.user_id != user || d.revoked_at.is_some() {
        return Err(SyncError::Device);
    }
    device::ActiveModel {
        id: Set(id),
        platform: Set(platform.to_owned()),
        label: Set(label.to_owned()),
        last_seen_at: Set(now),
        ..Default::default()
    }
    .update(tx)
    .await?;
    Ok(())
}

/// Serialise one user's pushes, so `seq` order is commit order for them and
/// a reader never skips an entry that commits late. Held to the commit.
async fn lock_user(tx: &DatabaseTransaction, user: Uuid) -> Result<(), SyncError> {
    tx.execute_unprepared(&format!(
        "SELECT pg_advisory_xact_lock({LOCK_CLASS}, hashtext('{user}'))"
    ))
    .await?;
    Ok(())
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PushRes {
    user_id: Uuid,
    applied: usize,
    skipped: usize,
    last_seq: i64,
}

async fn push(State(st): State<SyncState>, jar: CookieJar, body: Bytes) -> Response {
    match push_inner(&st, &jar, &body).await {
        Ok(r) => Json(r).into_response(),
        Err(e) => e.into_response(),
    }
}

async fn push_inner(st: &SyncState, jar: &CookieJar, body: &Bytes) -> Result<PushRes, SyncError> {
    let user = user_id(st, jar, expected_user, body).await?;
    let db = &st.db;
    let req: PushReq = parse(body)?;
    let changes = validate(&req)?;
    let tx = db.begin().await?;
    lock_user(&tx, user).await?;
    touch_device(&tx, user, req.device_id, &req.platform, &req.label).await?;
    let mut applied = 0;
    let mut skipped = 0;
    let mut known: HashMap<(String, String), bool> = HashMap::new();
    let mut live_notes: Option<u64> = None;
    for (index, c) in changes.into_iter().enumerate() {
        let (course, episode, lecture, handout, deck) = match c {
            Valid::Progress {
                course,
                episode,
                lecture,
                handout,
                deck,
            } => (course, episode, lecture, handout, deck),
            Valid::Note {
                course_key,
                id,
                state,
            } => {
                let a = NoteChange {
                    user,
                    device: req.device_id,
                    index,
                    course_key: &course_key,
                    id: &id,
                    incoming: &state,
                };
                if apply_note(&tx, &a, &mut live_notes).await? {
                    applied += 1;
                }
                continue;
            }
        };
        let key = (course.clone(), episode.clone());
        let there = if let Some(&there) = known.get(&key) {
            there
        } else {
            let there = episode::Entity::find_by_id(key.clone())
                .one(&tx)
                .await?
                .is_some();
            known.insert(key.clone(), there);
            there
        };
        if !there {
            skipped += 1;
            continue;
        }
        let existing =
            episode_progress::Entity::find_by_id((user, course.clone(), episode.clone()))
                .one(&tx)
                .await?;
        let (l0, h0, d0) = existing.as_ref().map_or((None, None, None), |e| {
            (e.lecture_done_at, e.handout_seen_at, e.deck_done_at)
        });
        let (l, h, d) = (
            earliest(l0, lecture),
            earliest(h0, handout),
            earliest(d0, deck),
        );
        if (l, h, d) == (l0, h0, d0) {
            continue;
        }
        let now = Utc::now();
        let row = episode_progress::ActiveModel {
            user_id: Set(user),
            course_slug: Set(course.clone()),
            episode_slug: Set(episode.clone()),
            lecture_done_at: Set(l),
            handout_seen_at: Set(h),
            deck_done_at: Set(d),
            updated_at: Set(now),
        };
        if existing.is_some() {
            row.update(&tx).await?;
        } else {
            row.insert(&tx).await?;
        }
        change_log::ActiveModel {
            user_id: Set(user),
            device_id: Set(Some(req.device_id)),
            entity: Set(ENTITY.to_owned()),
            row_key: Set(json!({ "courseSlug": course, "episodeSlug": episode })),
            op: Set("upsert".to_owned()),
            row_after: Set(Some(json!({
                "lectureDoneAt": show(l),
                "handoutSeenAt": show(h),
                "deckDoneAt": show(d),
            }))),
            at: Set(now),
            ..Default::default()
        }
        .insert(&tx)
        .await?;
        applied += 1;
    }
    let last_seq = last_seq(&tx, user).await?;
    tx.commit().await?;
    Ok(PushRes {
        user_id: user,
        applied,
        skipped,
        last_seq,
    })
}

/// One note change, validated, with where it comes from.
struct NoteChange<'a> {
    user: Uuid,
    device: Uuid,
    index: usize,
    course_key: &'a str,
    id: &'a str,
    incoming: &'a NoteState,
}

/// Merge one note change into its row; write the row and a text free log entry
/// if it changed. `live_notes` is the account's live count, read on first use.
/// Returns whether the stored row changed.
async fn apply_note(
    tx: &DatabaseTransaction,
    a: &NoteChange<'_>,
    live_notes: &mut Option<u64>,
) -> Result<bool, SyncError> {
    let existing = note::Entity::find_by_id((a.user, a.course_key.to_owned(), a.id.to_owned()))
        .one(tx)
        .await?;
    let before = existing
        .as_ref()
        .map_or_else(NoteState::default, NoteState::from_row);
    let after = merge_note(a.id, &before, a.incoming);
    let (text, at, updated) = after.live.as_ref().map_or_else(
        || (String::new(), String::new(), after.deleted),
        |l| (l.text.clone(), l.at.clone(), Some(l.updated)),
    );
    let Some(updated) = updated else {
        return Err(SyncError::Internal(
            "note with neither text nor tombstone".into(),
        ));
    };
    if existing.as_ref().is_some_and(|e| {
        e.text == text && e.at == at && e.updated_at == updated && e.deleted_at == after.deleted
    }) {
        return Ok(false);
    }
    let count = match *live_notes {
        Some(n) => n,
        None => {
            note::Entity::find()
                .filter(note::Column::UserId.eq(a.user))
                .filter(Expr::cust(
                    "(deleted_at IS NULL OR updated_at > deleted_at)",
                ))
                .count(tx)
                .await?
        }
    };
    let was = before.live.is_some();
    let is = after.live.is_some();
    let count = if is && !was {
        let full = count >= MAX_LIVE_NOTES; // rule: note-live-cap
        if full {
            return Err(SyncError::OverCap(a.index));
        }
        count + 1
    } else if was && !is {
        count - 1
    } else {
        count
    };
    *live_notes = Some(count);
    let row = note::ActiveModel {
        user_id: Set(a.user),
        course_key: Set(a.course_key.to_owned()),
        id: Set(a.id.to_owned()),
        text: Set(text),
        at: Set(at),
        updated_at: Set(updated),
        deleted_at: Set(after.deleted),
    };
    if existing.is_some() {
        row.update(tx).await?;
    } else {
        row.insert(tx).await?;
    }
    change_log::ActiveModel {
        user_id: Set(a.user),
        device_id: Set(Some(a.device)),
        entity: Set(NOTE.to_owned()),
        row_key: Set(json!({ "courseKey": a.course_key, "id": a.id })),
        op: Set(if is { "upsert" } else { "delete" }.to_owned()),
        row_after: Set(Some(json!({ // rule: note-log-has-no-text
            "updatedAt": show(Some(updated)),
            "deletedAt": show(after.deleted),
        }))),
        at: Set(Utc::now()),
        ..Default::default()
    }
    .insert(tx)
    .await?;
    Ok(true)
}

async fn last_seq(db: &impl ConnectionTrait, user: Uuid) -> Result<i64, SyncError> {
    Ok(change_log::Entity::find()
        .filter(change_log::Column::UserId.eq(user))
        .order_by_desc(change_log::Column::Seq)
        .one(db)
        .await?
        .map_or(0, |r| r.seq))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PullReq {
    device_id: Uuid,
    #[serde(default)]
    #[expect(
        dead_code,
        reason = "read from the raw body by expected_user; the field stays so a malformed expectUser is still refused when the body is parsed"
    )]
    expect_user: Option<Uuid>,
    after: Option<i64>,
    limit: Option<u64>,
    /// Which entity's entries to read; absent means `episode_progress`.
    entity: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PullRes {
    user_id: Uuid,
    changes: Vec<Value>,
    last_seq: i64,
    more: bool,
}

async fn pull(State(st): State<SyncState>, jar: CookieJar, body: Bytes) -> Response {
    match pull_inner(&st, &jar, &body).await {
        Ok(r) => Json(r).into_response(),
        Err(e) => e.into_response(),
    }
}

async fn pull_inner(st: &SyncState, jar: &CookieJar, body: &Bytes) -> Result<PullRes, SyncError> {
    let user = user_id(st, jar, expected_user, body).await?;
    let db = &st.db;
    let req: PullReq = parse(body)?;
    if req.after.is_some_and(|a| a < 0) || req.limit == Some(0) {
        return Err(SyncError::Invalid);
    }
    let limit = req.limit.unwrap_or(DEFAULT_PAGE).min(MAX_PAGE);
    let entity = req.entity.as_deref().unwrap_or(ENTITY);
    let stream = stream_of(entity).ok_or(SyncError::Invalid)?;
    let tx = db.begin().await?;
    // A pull may be the first call a device makes; its platform is unknown.
    touch_known_device(&tx, user, req.device_id).await?;
    let stored = sync_cursor::Entity::find_by_id((req.device_id, stream.to_owned()))
        .one(&tx)
        .await?
        .map_or(0, |c| c.last_seq);
    let after = req.after.unwrap_or(stored);
    let mut rows = change_log::Entity::find()
        .filter(change_log::Column::UserId.eq(user))
        .filter(change_log::Column::Entity.eq(entity)) // rule: pull-filters-by-entity
        .filter(change_log::Column::Seq.gt(after))
        .order_by_asc(change_log::Column::Seq)
        .limit(limit + 1)
        .all(&tx)
        .await?;
    let more = rows.len() as u64 > limit;
    rows.truncate(limit as usize);
    // The cursor is how far the device says it has applied, never back.
    let cursor = stored.max(after);
    record_stream_cursor(&tx, req.device_id, stream, cursor).await?;
    let last_seq = rows.last().map_or(after, |r| r.seq);
    let mut changes = Vec::with_capacity(rows.len());
    for r in rows {
        // A note's row is read from its table as it is now: the log holds no text.
        let row = if r.entity == NOTE {
            note_row(&tx, user, &r.row_key).await?
        } else {
            r.row_after
        };
        changes.push(json!({
            "seq": r.seq,
            "entity": r.entity,
            "key": r.row_key,
            "op": r.op,
            "row": row,
            "at": r.at.to_rfc3339_opts(SecondsFormat::Millis, true),
        }));
    }
    tx.commit().await?;
    Ok(PullRes {
        user_id: user,
        changes,
        last_seq,
        more,
    })
}

/// A note's wire row, read from the `note` table. All four keys are always
/// present, null where the note holds nothing.
async fn note_row(
    db: &impl ConnectionTrait,
    user: Uuid,
    key: &Value,
) -> Result<Option<Value>, SyncError> {
    let (Some(course), Some(id)) = (
        key.get("courseKey").and_then(Value::as_str),
        key.get("id").and_then(Value::as_str),
    ) else {
        return Ok(None);
    };
    let Some(r) = note::Entity::find_by_id((user, course.to_owned(), id.to_owned()))
        .one(db)
        .await?
    else {
        return Ok(None);
    };
    let s = NoteState::from_row(&r);
    Ok(Some(json!({
        "text": s.live.as_ref().map(|l| l.text.clone()),
        "at": s.live.as_ref().map(|l| l.at.clone()),
        "updatedAt": s.live.as_ref().map(|l| show(Some(l.updated))),
        "deletedAt": show(s.deleted),
    })))
}

/// Register the device (as a web device if new) and refuse another user's or
/// a revoked one.
async fn touch_known_device(
    tx: &DatabaseTransaction,
    user: Uuid,
    id: Uuid,
) -> Result<(), SyncError> {
    match device::Entity::find_by_id(id).one(tx).await? {
        Some(d) if d.user_id == user && d.revoked_at.is_none() => {
            device::ActiveModel {
                id: Set(id),
                last_seen_at: Set(Utc::now()),
                ..Default::default()
            }
            .update(tx)
            .await?;
            Ok(())
        }
        Some(_) => Err(SyncError::Device),
        None => touch_device(tx, user, id, "web", "").await,
    }
}

/// Record how far a device has read the records stream. The stored value
/// only ever grows, even when two pulls from one device race.
///
/// # Errors
///
/// Returns the database error if the upsert fails.
pub async fn record_cursor(
    db: &impl ConnectionTrait,
    device_id: Uuid,
    seq: i64,
) -> Result<(), DbErr> {
    record_stream_cursor(db, device_id, STREAM, seq).await
}

/// Record how far a device has read one stream; same rule as [`record_cursor`].
async fn record_stream_cursor(
    db: &impl ConnectionTrait,
    device_id: Uuid,
    stream: &str,
    seq: i64,
) -> Result<(), DbErr> {
    sync_cursor::Entity::insert(sync_cursor::ActiveModel {
        device_id: Set(device_id),
        stream: Set(stream.to_owned()),
        last_seq: Set(seq),
    })
    .on_conflict(
        OnConflict::columns([sync_cursor::Column::DeviceId, sync_cursor::Column::Stream])
            .value(
                sync_cursor::Column::LastSeq,
                Expr::cust("GREATEST(sync_cursor.last_seq, EXCLUDED.last_seq)"),
            )
            .to_owned(),
    )
    .exec_without_returning(db)
    .await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use std::num::NonZeroU32;
    use std::time::Duration;

    use governor::Quota;
    use governor::clock::FakeRelativeClock;

    use super::*;

    #[test]
    fn sweep_forgets_users_whose_limit_has_recovered_and_keeps_the_rest() {
        let clock = FakeRelativeClock::default();
        let quota = Quota::per_minute(NonZeroU32::new(60).unwrap()); // one cell a second
        let limiter = RateLimiter::dashmap_with_clock(quota, clock.clone());
        let (a, b) = (Uuid::new_v4(), Uuid::new_v4());
        limiter.check_key(&a).unwrap();
        limiter.check_key(&b).unwrap();
        // Nothing has recovered yet: both are still tracked.
        assert_eq!(sweep(&limiter), 2);
        // Past the window both have recovered, except one used again just now.
        clock.advance(Duration::from_secs(10));
        limiter.check_key(&b).unwrap();
        assert_eq!(sweep(&limiter), 1, "only the user active just now is kept");
        clock.advance(Duration::from_secs(10));
        assert_eq!(sweep(&limiter), 0);
    }
}
