# Synced progress

Status: spec for the synced progress lane, 2026-11-05. It builds the
"accounts plus synced progress" slice of `docs/erd.md`, "What we build
first", on top of the Registrar's Office (`docs/architecture.md`).

## Goal

A signed in learner's progress follows them across devices. Progress is saved
only while signed in: a signed out learner who marks something is told to sign
in, and nothing is kept (decision-7, "Refuse it").

## Tables built

Migration `m20261105_000005_progress_sync`. All are user rows, with no
foreign key to a content table (course and episode slugs are natural keys).

| Table | Columns that matter | Key |
| --- | --- | --- |
| `episode_progress` | `lecture_done_at`, `handout_seen_at`, `deck_done_at` (all nullable), `updated_at` | (`user_id`, `course_slug`, `episode_slug`) |
| `device` | `user_id`, `platform`, `label`, `token_hash` (null; reserved for the Tauri refresh token), `created_at`, `last_seen_at`, `revoked_at` | `id`, a UUID made on the device |
| `change_log` | `user_id`, `device_id` (nullable), `entity`, `row_key`, `op`, `row_after`, `at` | `seq`, a bigserial |
| `sync_cursor` | `last_seq` | (`device_id`, `stream`); the stream is `records` for progress or `note` for desk notes (`backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`) |

`user_id` references `app_user` with ON DELETE CASCADE, so deleting an
account erases these rows (ERD, retention). `change_log.device_id`
references `device` with ON DELETE SET NULL: removing a device must never
delete the account's history of changes, because other devices still pull
it. `sync_cursor` rows do go with their device.

### Decided out of this lane

- `classroom_doc` and `doc_update`: the Yjs canvas is a later slice.
- `note`, `bookmark`, `reminder` (whiteboard): moved to
  `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md` (LLS-2), which adds
  them as entities of this
  protocol, one slice each; notes are first. The paragraph that follows is the
  original reason for deferring them. The ERD defers them to the
  classroom slice, and the notes window today keeps a different shape (a
  bookmark is a web address or, since the classroom redesign of
  2026-11-07, a cheat sheet or deck folder; a reminder has no course or
  episode key). The classroom redesign kept them on the device; their sync
  is the slice after it (`classroom.md`, "Next").
  Syncing them now would mean inventing the row shapes twice. The protocol
  below names an `entity` per change, so adding them later is a new entity
  and a new merge rule, not a new protocol.
- `test_attempt`, `answer`, `test_score`, `card_review`: no practice test or
  deck page exists, and the ERD builds them with the practice tests.
- `enrolment`, payments, the knowledge graph.

## Conflict rule

`episode_progress` has three timestamp fields. Per field: a value beats
none; when both sides have a value, the earlier one wins (the first time the
learner did it). Nothing is ever un set. This merge is commutative,
associative and idempotent, so devices that push in any order, or twice,
end up with the same row, and no device clock has to be right. Timestamps
are RFC 3339, kept to the millisecond. `updated_at` is the server's time of
the last change.

## Protocol

The device keeps a local copy and an outbox (rows with changes the server
has not confirmed). The server keeps one ordered log per user.

Both calls need a session (401 `signed_out` otherwise) and, being POSTs, the
existing CSRF rule (Origin equal to `SITE_ORIGIN` plus `X-CSRF-Token`
matching `lls_csrf`; 403 `csrf` otherwise). The user is always the
session's user, and every query is filtered by it, so one learner can never
read or write another's rows, log or devices. A request may carry
`expectUser`, the account the client believes is signed in. It selects
nothing; it is only an assertion. If it differs from the cookie's user the
server does nothing and answers 409 `wrong_user`, which catches a tab whose
idea of who is signed in went stale when another tab signed out and in. Every
200 answer carries `userId`, the session's user, which the client checks
again. Each user may make 300 sync requests a minute (a burst of 150); more
is 429 `rate`, built on the same governor limiter as the sign in limits and
kept in the server's memory, so it resets on a restart. Users whose limit has
recovered are forgotten every ten minutes by a task that holds only a weak
handle to the limiter; it stops at its first tick after the router is
dropped, so up to ten minutes later, not at once.

`POST /api/sync/push`

```json
{ "deviceId": "uuid", "expectUser": "uuid", "platform": "web",
  "label": "Chrome",
  "changes": [ { "entity": "episode_progress",
                 "key": { "courseSlug": "c", "episodeSlug": "e" },
                 "row": { "lectureDoneAt": "2026-11-05T10:00:00.000Z" } } ] }
```

The server, in one transaction under a per user advisory lock: registers or
touches the device (a device id that belongs to another user, or is
revoked, is 403 `device`); for each change whose course and episode exist in
the catalogue, merges it into the stored row; if the merge changed the row,
writes it and appends a `change_log` entry with `row_after` holding the
whole merged row. A change that changes nothing writes nothing, so pushing
the same batch twice is harmless (idempotent). A change naming an episode
the catalogue does not hold (a stale client, or an episode removed by a
content load) is skipped and counted, not refused: refusing the batch would
block a learner's other progress for ever. The client counts a skipped change
as accepted: it clears the row's pending flag and never resends it, because
the answer would be the same every time and the row would otherwise be pushed
on every sync for ever. The mark stays on that device only; if the episode
returns in a later content load, the learner marks it again. The lock makes
`seq` order equal commit order for a user, so a reader never skips an entry
that commits late.
Answer: `{ "userId", "applied": n, "skipped": n, "lastSeq": n }`.

Refused whole with 400 `invalid`, nothing applied: more than 500 changes;
an unknown entity (`note` is an entity too, see
`backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`); a slug that is not
the catalogue's pattern
(`^[a-z0-9]+(-[a-z0-9]+)*$`, up to 200 characters); a bad timestamp; a
`platform` outside web, macos, windows, linux, ios and android; a `label`
over 100 characters or holding a control character. When the fault is in
one change (entity, slug or timestamp) the answer names it,
`{ "error": "invalid", "index": 3 }`, counting from 0; a fault in the request
as a whole names none.

`POST /api/sync/pull`

```json
{ "deviceId": "uuid", "expectUser": "uuid", "after": 12, "limit": 200 }
```

An optional `"entity"` (`episode_progress`, the default, or `note`) selects
which entity's entries come back and which `sync_cursor` stream the call reads
and records (`records` for progress, `note` for notes); any other value is 400
`invalid`. See `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`.

Returns the user's log entries of that entity with `seq` greater than
`after`, in `seq` order, at most `limit` (default 200; above 500 is capped
to 500; 0 or a negative `after` is 400 `invalid`): `userId`, `changes`
(each with `seq`, `entity`, `key`, `op`, `row` and `at`), `lastSeq`, and
`more`. Entries include the device's own pushes; applying them again is
harmless.

The cursor in `sync_cursor` is how far the device says it has applied, so it
moves only to the `after` the device sends, and only forward (the upsert
keeps the greater value, so two racing pulls cannot move it back). A pull
without `after` reads from the stored cursor and does not advance it: the
server cannot know the entries it just returned were applied. A device that
lost its local cursor can recover from the stored one.

## Web client

- Local store: Dexie on IndexedDB (`lls-progress`), as the architecture says:
  a `progress` table keyed by course and episode with a `pending` flag and a
  `rev` counter, and a `meta` table (owner, cursor, one device id per
  account). Written first, always, by a signed in learner; the server is never
  needed to mark progress.
- Device ids: one per account on this browser, kept across switches. The
  server ties a device id to the account that first used it (403 for any
  other), so a second account sharing the browser needs its own id; a fresh
  id on every switch would instead pile up devices.
- Sync client: when signed in, it pushes pending rows, then pulls until
  `more` is false, merging with the rule above. It runs on sign in, after a
  local change, when the tab regains focus or the network returns, and every
  60 seconds, one run at a time; a request that arrives during a run is
  remembered and runs next, so a sign in is never lost behind a sync that was
  already going.
- Failures: a failed push does not stop the pull (the rows stay pending and
  the failure is reported afterwards). A 400 names the refused change
  when it can (`"index"`): the client logs and gives up just that row, then
  pushes the rest, so one bad row is not retried for ever. A 400 that names no
  row is a fault of the whole request (say a version mismatch): every row
  stays pending and the push fails until the cause is fixed. One sync gives up
  at most 25 rows this way; past that it treats the requests, not the rows, as
  at fault. 429 and 5xx are temporary.
- Who is signed in: the page learns it once from `/api/me`, but the cookie
  can change in another tab. A sync therefore starts by asking `/api/me`
  again and does nothing, not even adopting or claiming rows, unless the
  cookie belongs to the account the sync was asked for; offline, that
  request fails and the store is left exactly as it was. Every request then
  carries `expectUser`; a 401, a
  409, or an answer whose `userId` differs makes the client stop before
  confirming a push or applying a pull, and ask `/api/me` again. The owner of
  the local rows is also checked inside the same IndexedDB transaction that
  confirms a push or applies a pulled page and its cursor, so a sync that was
  in flight when the account changed or the learner signed out applies
  nothing and leaves no cursor behind. A store that is claimed by the next
  account starts its cursor at 0.
- Owner: the store remembers which account its rows belong to (none until
  the first sign in).
- Server rows reach the device by one path only, `applyPull(owner, rows,
  lastSeq)`, which checks the owner and stores the rows and the cursor in one
  transaction. A pulled `lastSeq` that is not a number, goes backwards, or
  (while the server says there is more) does not advance is an error: the
  sync stops and the cursor is not stored.
- A mark made while signed in carries the signed in account, and the store
  refuses it, inside the same transaction as the write, if the device no
  longer belongs to that account: a stale tab after another account signed in
  there, or after another tab signed out and left the device with no owner.
  The tab then asks `/api/me` again so it learns who is signed in. The mark
  buttons are also off from the start of a sign out until it ends (the learner
  shown as signed out after the clearing, or after the five second wait for it
  ran out, or the logout failed), because a mark made then would stop the
  clearing.
- Marks made signed out are refused (decision-7). `mark` needs the signed in
  account; with none (signed out, even if the device still has an owner left by
  a failed clear) it writes nothing and throws `SignedOutError`, and the page
  says "Sign in to save your progress." in a status line (in the Course window
  and under the mark button on an episode page). The line is always on the
  page, empty until a mark is refused, and is cleared and set again on each
  refusal so a screen reader announces it again. A tab whose session went
  stale (another tab signed out) shows it on its first click too. It is empty
  again once the learner is signed in. Answers given before the learner
  notices the prompt are not saved; that cost was accepted. Nothing marked
  signed out is ever on the device for a later account, so no account can
  receive another's marks.
- On sign in as account A:
  - owner none (a fresh device, or after an explicit sign out): the device
    becomes A's with a cursor of 0 and A's progress is pulled. Rows found on an
    ownerless device (left by a version that kept signed out marks) are
    dropped, not claimed;
  - owner A: normal sync;
  - owner B, another account: B's rows are dropped locally (they live on the
    server) before A's are pulled, so progress never leaks between accounts
    on a shared device. Unsynced changes of B made offline are lost; this is
    the price of that rule.
  Until the store belongs to the signed in account, the Course window shows
  no progress and its buttons are disabled, so nothing is shown that is
  another account's and no mark is made that the switch would wipe or send to
  the wrong account.
- Sign out: only an explicit sign out clears the device. It first pauses the
  sync runner (waiting for a sync already in flight and holding back new
  ones) and makes one last push while the session still exists. Only once
  the logout request has succeeded does it clear the rows, the cursor and the
  owner (the device ids stay): the sign out hooks' `after` step is told
  whether the logout happened, and a failed logout leaves the learner signed
  in with their rows and owner intact. The learner is shown as signed out only
  after the clearing has finished, so normally no date of the old account is on
  screen or on the device by then. Two exceptions: unpushed rows are kept (the
  offline rule below), and the wait for the clearing is itself bounded at about
  five seconds, after which the learner is shown as signed out whatever the
  clearing has done. A logout request that gets no answer in about five seconds
  counts as failed. So do five other web app requests: the catalogue, the
  roadmap, the provider list, the magic link request and the magic link
  confirmation. A lesson or a test that gets no answer in about five seconds
  counts as failed too, and once the answer has started its body has about
  thirty seconds; each passkey request (start and finish) has about five
  seconds and the passkey prompt has no limit; the request that fetches the
  CSRF cookie has about five seconds.
  A catalogue with no answer shows the campus error line, "Could not load the
  campus: " with the reason and then "Check your connection, then reload the
  page.", a roadmap or provider list with no answer is dropped silently (the
  course keeps the catalogue's map, the page keeps the email only default), a
  magic link
  request with no answer shows "We could not send the email, try again." (the
  email may still arrive after that message when the mail relay is slow, because
  the server holds the request open while it sends) and
  a confirmation with no answer shows "Could not confirm your sign in. Try
  again in a moment."; in both magic link cases the button can be used again.
  The server may already have spent the link when its answer is late, in which
  case a second press reports the link as used and the learner asks for a
  fresh one (or reloads, if the session was set). Sign out
  waits for the pause and the
  last push for at most about five seconds, so a hung request cannot keep
  the learner signed in; the runner resumes once the clearing has settled, or
  at once after a failed logout. When the
  wait runs out the hook is told to stand down (an abort signal), and
  clearing also checks, inside its transaction, that the device still belongs
  to the account that signed out, so a hung sign out that finishes late
  cannot clear the next account. A second sign out while one is running joins
  it. A late `/api/me` answer, including one from a timed out sync, cannot
  make the device signed in again or adopt the old account: an answer asked
  for before the sign out is ignored, and a sync that began before it is dead
  for good (its `alive` check fails after the clearing). Decided by the
  founder (2026-11-05): if that last push fails (offline), nothing is cleared.
  The unpushed marks stay on the device with their account and are pushed
  at that learner's next sign in there. The trade: until then their dates are
  visible on that browser to whoever uses it, and if a different account
  signs in there first, those marks are dropped (see the owner rule above).
  The client must not clear on merely seeing "signed
  out": the page also reports "out" when `/api/me` fails for a moment or the
  30 day session expires, and wiping on those would lose unpushed progress.
- UI: the Roadmap window links each episode's pages, and the three that
  record progress (Lecture, Cheat sheet, Flash cards) each keep a Mark tick,
  an empty box with the word "Mark" that is not offered while nobody is
  signed in; once marked it shows the learner's local calendar date. The
  episode pages call the same store.

## Out of scope

Un marking, deleting progress, device management screens or revocation
endpoints, the refresh token, conflict UI, realtime push (pull is polling),
log compaction, offline sign in, a rate limit shared between server
instances, and everything listed under "Decided out of this lane".
