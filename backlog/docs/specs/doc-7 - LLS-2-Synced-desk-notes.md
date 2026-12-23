---
id: doc-7
title: LLS-2 Synced desk notes
type: specification
created_date: '2026-11-29 14:03'
---

Status: spec for LLS-2, 2026-11-13. It extends the protocol of
`docs/specs/synced-progress.md` (read that first: sessions, CSRF, `expectUser`,
rate limit, devices, the change log and the cursor all work the same way) with
three more entities, built in three slices in strict order:

1. Slice 1: desk notes (`note`). Migration `m20261113_000011_notes`.
2. Slice 2: bookmarks (`bookmark`). Not built yet.
3. Slice 3: reminders (`reminder`). Not built yet; its due time and fired state
   rules are written here before its code.

This file states slice 1. Slices 2 and 3 add their own sections to it.
Acceptance criterion 1 of LLS-2 (a note, bookmark or reminder made on one
device appears on another after sign in) is met for notes only until slices 2
and 3 land.

## Who decides what

- decision-10: notes made while signed out keep working on the device; at the
  first sign in on that device they upload to whichever account signs in; sign
  out does a last push and then wipes the device copy. The known cost: on a
  shared computer, notes a stranger wrote while signed out can land in the next
  account that signs in. decision-7 (refuse marks made signed out) does not
  govern notes.
- decision-11: notes are stored in plain columns, deleted with the account by
  cascade, and the privacy page says that notes are stored. No encryption at
  rest in LLS-2. The note text sits in plain text in the database, readable by
  anyone with database access.

## 1. Row shape (server, built in slice 1)

The client keys notes by `course_key`: the school slug, a '/', then the course
slug (for example `isogridz/math`, built in `apps/web/src/windows/courses.ts`).
Exactly one '/', and each part is checked with the catalogue slug pattern
(`^[a-z0-9]+(-[a-z0-9]+)*$`, up to 200 characters). The pattern is not applied
to the whole key, because it forbids '/' and would refuse every real note. There
is no foreign key to a content table: a content load never touches a note.

Table `note`. Primary key (`user_id`, `course_key`, `id`), matching the client,
which merges notes per course.

| Column | Type | Meaning |
| --- | --- | --- |
| `user_id` | uuid, references `app_user` ON DELETE CASCADE | the learner |
| `course_key` | text | `school/course` |
| `id` | text | the note's id; not a UUID, because a v1 item's id is whatever the older build made. Up to 200 characters, no control character |
| `text` | text | the live text; blank (`''`) while the note is deleted |
| `at` | text | when the note was made, stored exactly as sent (up to 64 characters, no control character); `''` while deleted |
| `updated_at` | timestamptz | the live item's `updatedAt`; equal to `deleted_at` while deleted |
| `deleted_at` | timestamptz, nullable | the tombstone's `deletedAt`, if the note was ever deleted |

A note is live when `deleted_at` is null or `updated_at` is later than
`deleted_at`. A note whose `text` is longer than 20000 characters is refused.

Wire form, in `changes[]` of a push and in `changes[]` of a pull:

```json
{ "entity": "note",
  "key": { "courseKey": "isogridz/math", "id": "n1" },
  "row": { "text": "Two cups.", "at": "2026-11-12T10:00:00.000Z",
           "updatedAt": "2026-11-12T10:00:00.000Z", "deletedAt": null } }
```

In a push, `text`, `at` and `updatedAt` are given together or all left out or
null; `deletedAt` is optional; at least one of the two groups must be present
(a tombstone alone is `{ "deletedAt": "..." }`). Times are RFC 3339, cut to the
millisecond and shown as `...Z` with three decimals. A pulled row always has
all four keys, null where the note holds nothing: a deleted note pulls as
`{ "text": null, "at": null, "updatedAt": null, "deletedAt": "..." }`.

## 2. Merge rule

Per note id the state is a live item (optional) and a tombstone time
(optional). Merging two states:

1. Of two live items, the later `updatedAt` wins.
2. A tie on equal `updatedAt` goes to the smaller canonical text: the item as
   JSON with its keys sorted (`at`, `id`, `text`, `updatedAt`), as JavaScript
   `JSON.stringify` writes it, with `at` as sent. Texts are compared by UTF-16
   code unit order, which is what JavaScript `<=` does. The server compares with
   `encode_utf16`, never with Rust's default byte order, which disagrees for a
   character outside the Basic Multilingual Plane against U+E000 to U+FFFF.
3. Of two tombstones, the later `deletedAt` wins.
4. A tombstone beats a live item whose `updatedAt` is not later than it.
   Otherwise the live item stays and the tombstone time is kept beside it.

The merge reads no clock, so it is commutative, associative and idempotent:
devices that push in any order, or twice, end with the same row.

Future cap, checked at push time and never inside the merge. A push holding a
change whose `updatedAt` or `deletedAt` is more than one day after the server's
now is refused whole with 400 `invalid` and that change's `index`. It is refused
and not clamped: clamping would store a different time from the device's, and
the two would disagree on the winner. A device whose clock is over a day ahead
loses those notes from sync. Because the client measures a day against its own
clock, such a device cannot set them aside before the push: each costs one round
trip and one of the 25 refusals a sync allows (section 5). With 26 or more such
changes in one sync the push stops at the 26th refusal, and the valid changes in
that batch and in later batches do not land until the clock is right; batches
confirmed before it stay landed. This is a known limit, not a fix: the server
returns one refused index per push.

The shared fixture `server/tests/fixtures/notes-merge.json` pins the rule. It is
read by the server test and by the web test, has no clock input, and carries
real `school/course` keys, equal time ties, a tombstone tie, and the astral
against U+FFxx text pair.

## 3. Caps and tombstones

Caps count live notes only: 2000 per account. A push that would take the live
count above the cap is refused whole with 400 `over_cap` and the `index` of the
first change over. An edit or delete of an existing note is never refused for
the cap. The check counts changes in order, so deleting one note earlier in the
same push makes room for a later add.

A tombstone is kept forever as a small row with the text blanked. Tombstone
growth is NOT bounded by the cap (one small row per id ever created); a pruning
rule is a follow up. A push holds at most 500 changes (the progress limit), so a
signed out upload of 2000 notes is four pushes.

## 4. Protocol changes to push and pull

Push. `changes[].entity` is `episode_progress` or `note`, and a push may mix
them. The key and row are read by the entity's own shape; a key or row that does
not fit its entity is 400 `invalid` with the change's `index`. An unknown entity
is 400 `invalid` with its `index`. The answer is as for progress: `applied`
counts notes whose stored row changed, `skipped` counts only progress changes
for an episode the catalogue lacks (a note is never skipped).

Pull. The request gains an optional `entity`, `episode_progress` or `note`;
absent means `episode_progress`, so existing progress clients are unchanged. An
unknown value is 400 `invalid`. The server filters the change log by that entity
and derives the `sync_cursor` stream from it: `records` for progress (unchanged)
and `note` for notes. A stream value is never taken from the client. A device
uses one device id for both runners; two streams keep one runner from moving the
other's cursor.

Change log. Notes put no text in `change_log.row_after`: it holds only
`updatedAt` and `deletedAt`, and the log entry's `op` is `delete` when the note
ended dead and `upsert` otherwise. A pull builds each row from the `note` table
as it is now, so deleting a note removes its text everywhere and no earlier log
entry holds it. An entry whose row is older than the current row pulls the
current row, which applying again is harmless. The change log is never pruned.

Wire fixture. `server/tests/fixtures/notes-wire.json` holds one push body's
changes and the pull answer for them (entity, key, op and row of each change;
`seq` and `at` vary). `server/tests/note_sync.rs` pushes the first and asserts
the second; the web client's sync test feeds the same file to its sync runner,
so a renamed key on one side fails the other side's test.

Privacy follow up (a ticket to file; the privacy page itself is out of scope):
the page must say that notes are stored in plain text, that note text is kept
out of the change log, and that tombstones are kept.

## 5. Web client (built in slice 1)

The client lives in `apps/web/src/notes-sync/`; the layout mounts its provider
(`NotesSyncProvider`, in `AppLayout.tsx`) so sign out reaches the notes on every
route, the demo and the 404 page too. The windows take the layout's store when
there is one.

- Sign out does a last push while the session exists; once the logout succeeds
  it wipes. A last push that failed, or any note the server lacks, clears
  nothing (founder ruling 2026-11-05). The check reads storage first (the store
  reloads), so a note another tab saved and this tab has not yet heard of counts
  as a note the server lacks. Like the progress clearing, it also checks that
  the device still belongs to the account that signed out (the stored owner is
  that account's); a sign out that finishes late, after another account has
  signed in, clears nothing.
  A known gap, shared with progress sync: a sign out by an account that never
  claimed the device (every one of its syncs failed before the claim) leaves
  the previous account's notes on the device, because the owner check cannot
  tell that case from a late sign out.
- A sync reads storage before it looks at the device's owner, so a tab that
  missed storage events (restored from the back/forward cache) never wipes the
  next account's unpushed note on a stale owner. It reads storage and notes the
  epoch before it waits for `/api/me`, and checks once the answer is in that
  storage is still in that epoch; if another tab's sign out or account switch
  wiped the device meanwhile, the run ends and claims nothing, so it can neither adopt the wipe's
  epoch as its own nor claim the device for the account it was syncing. The
  owner check and the switch wipe then run on what storage holds.
  A sync run of the runner that ends because the store's epoch moved (a
  `DeviceClearedError`, during the `/api/me` wait or at any later write of the
  run, including under this tab's own sign out) makes the tab ask the auth
  session again, as a stale session does, so it stops showing an account that
  is no longer signed in. The last push of a sign out runs outside the runner
  and its error is not reported; a sign out whose logout succeeds sets the tab
  signed out itself, and if the logout request fails the tab keeps showing the
  account until its next run finds the session gone. After another tab's sign
  out, a note written next is stored with no owner and, as decision-10 says,
  goes up to whichever account signs in next; after another tab's account
  switch, that tab has already claimed the device, so the note is stored for
  the account now signed in. If the refresh's `/api/me` call itself fails, the
  tab shows signed out until the next sign in or reload; no note is lost by
  it.
- The wipe is a store level `clear()` for notes only: it drops each course's
  notes and note tombstones and keeps bookmarks, reminders and their tombstones,
  which have no server copy until slices 2 and 3 (each slice widens the wipe by
  its own kind). It rewrites `lls.notes.v1` without its notes rather than
  removing it, and keeps `lls.notes.v2.unreadable`, the one copy of a corrupt
  blob whose notes never reached the server. The same notes only wipe runs when
  a different account signs in on the device. The cost, as in
  `synced-progress.md`: notes the server lacks are dropped when a different
  account signs in, including notes written signed out while the device still
  belonged to the previous account (for example when that account's last push
  failed at sign out, so the wipe was blocked). Those notes are not uploaded to
  the new account, which is stricter than the letter of decision-10 (open
  founder call, see the ticket).
- A tab that finds a newer epoch in storage drops only its own notes and merges
  the stored ones, which all belong to the new epoch. Clearing a corrupt blob
  copies it once to `lls.notes.v2.unreadable` first.
  The sign out wipe keeps only the fields this build knows and drops unknown
  top level and course level fields, which a normal save carries (open founder
  call, privacy against forward compatibility; see the release notes).
- The client sends a lone surrogate in a note's text as U+FFFD (the server
  refuses JSON holding one, for the whole body). The server refuses note text
  holding U+0000 (Postgres text cannot store it) as `invalid` with its index.
- Sync state (`epoch`, `owner`, `cursor`, `pushed`, `refused`) lives at the top
  of the v2 blob, which is now format 3. `epoch` counts wipes and is checked on
  save and on reload, so a tab holding pre wipe notes cannot save them back.
  Builds that know only format 2 treat format 3 as newer and never write it.
- The client lists its pending changes in a fixed order: deletes (tombstones)
  first, then edits of notes the server already holds, then new adds, so at the
  account cap a refused add never keeps a delete or an edit from landing and a
  delete earlier in the push makes room for a later add. When the server
  answers `over_cap` for a change, the client sets aside that change and every
  later new add of the push at once (not one per round trip), and sends the
  rest.
- Before any push the client sets aside, without a round trip and without
  counting toward the 25, every pending change the server would refuse as
  `invalid` on its own face: text over 20000 characters (counted in code points,
  not UTF-16 units) or holding U+0000; an `at` over 64 characters or holding a
  control character; an id over 200 characters or holding a control character;
  and a stamp (`updatedAt` or `deletedAt`) more than a day past the device's own
  now. Each is recorded in `refused`, stays on the device, and is checked again
  at every sync, so a device with many such notes still lands its deletes, edits
  and valid adds. The server's check stays the authority for what the client
  cannot tell: a clock that differs by a moment at the day edge, and every
  stamp on a device whose own clock is over a day fast (section 2 states that
  limit).
- The client pushes in batches of at most 500. A change the server refuses by
  naming it (`over_cap`, a future dated or `invalid` change) is recorded in the
  `refused` set and not marked pushed; it stays on the device, is retried on
  later syncs, and blocks the wipe while it is not pushed. A run stops with an
  error at the 26th refusing answer; an `over_cap` answer counts once, however
  many adds it sets aside.
- A note tombstone older than the 30 day keep (`TOMBSTONE_DAYS`) is still aged
  out, except while the device has an owner and the server has not confirmed
  that delete (`pushed[course/id]` differs from its `deletedAt`): an
  unconfirmed delete is never dropped, so a delete made signed out, offline or
  just before a tab closed still reaches the server however long it waits.
- While the device's notes belong to another account (the stored `owner` is
  set and is not the signed in account's), the Notes window shows no notes and
  its note controls (the new note box and its Add button; with no note listed
  there is no remove button) are disabled, so nothing is shown that is another
  account's and no note is written that the switch would wipe. That is the
  time from sign in until a sync of the signed in account has passed the owner
  check, wiped the other account's notes and claimed the device. Three
  different `/api/me` calls bear on the gate, and a failure of the first has
  the opposite effect to a failure of the other two; they are named apart
  here. The first is the notes sync's own call:
  every sync run asks `/api/me` before it touches the device. While that call
  gets no answer (no network, a timeout, a server error) the run ends without
  claiming, so on a device another account owns the gate stays closed for as
  long as it keeps failing. If it answers that nobody, or a different
  account, is signed in, the tab asks the session again, as for a stale
  session. The second is the session check at page load, below. The third is
  the auth provider's refresh, that asking again: it runs after a stale
  answer to the notes sync's own call, after a `DeviceClearedError`, and after
  a stale answer to the progress sync's own `/api/me` call or to a progress
  mark. The tab keeps the account it shows while the refresh runs, so the
  gate does not move until it ends. Its effect is then the session check's:
  if it fails or answers that nobody is signed in, the tab becomes signed out
  and the gate opens; if it answers with an account, the gate is judged for
  that account. A device with no owner is not gated
  (founder ruling 2026-11-30): as decision-10 says, its notes go up to the
  account that signs in, and no wipe follows a null owner, so nothing shown is
  another account's and nothing written is lost. Signed out, nothing changes:
  the notes on the device are shown and a note may be written (decision-10).
  The session check is the auth provider's `/api/me` call at page load. While
  it runs nobody is known yet, so a device with an owner is gated (its notes
  may be another account's) and a device with no owner is not (founder ruling
  2026-11-30). So only a device with no owner shows no empty flash. A device
  with an owner shows the empty, disabled Notes section on every page load
  until the session check ends: to the learner whose device it is, and to a
  signed out visitor on a device that still has an owner (an expired session,
  cleared cookies, or a sign out whose wipe a failed last push blocked). When
  the session check answers that the device's own account is signed in, or
  that nobody is, the gate opens; when it fails, the tab becomes signed out
  and the gate opens too. Only when it answers with another account does the
  gate stay closed, until the notes sync has claimed the device.
  The words typed in the new note box and not yet added are part of this: the
  box is emptied when the gate closes, and when the device stops belonging to
  the account it belonged to (a wipe at sign out or at an account switch, in
  this tab or another), gate or no gate, so one account's unsent words are
  never shown to, or added for, the next. A claim of a device nobody owned
  empties nothing. A wipe this tab hears of only after the same account has
  claimed the device again changes no owner here, so it empties nothing
  either; the words are that account's own.
  If the gate closes, or the device stops belonging to its account, while
  focus is in the Notes section (the new note box, its Add button, or a remove
  button in the list) and that leaves focus on a control that is now disabled
  or gone, focus moves to the Notes window itself (where Escape from a box
  already puts it), so it never drops to the page and the next Escape acts on
  the Notes window. Focus that is still on a usable control stays there, and
  focus that had really moved to a control outside the section is not taken.
  Leaving the tab or the browser window is not such a move (the control still
  holds the page's focus), so a gate that closes while the learner is away
  still leaves focus in the Notes window for their return.
  The gate is `notesReady` and `useNotesReady` in `NotesSyncProvider.tsx`. It
  differs from `progressReady` in two ways: a device with no owner is let
  through, and there is no `loaded` input, because the notes store is read
  from storage when it is made. The store tells `subscribeOwner` listeners
  when its owner changes, a refused call included, since a claim changes no
  note.
  Bookmarks and reminders are not gated: the switch wipe keeps them, they
  have no server copy until slices 2 and 3, and each slice widens the gate by
  its own kind.
- Not built: the Notes window subtitle now reads "Your notes are kept on this
  device." (`NotesWindow.tsx`, founder approved in LLS-163). That holds while
  sign in is shut, but for a signed in learner notes go up to the account at
  sign in and are wiped from the device at sign out, so the subtitle is false
  for them. It is learner visible, goes through `lls-ui-builder`, and needs
  founder wording before sign in opens (decision-11 asks that learners be told
  notes are stored on the server); no wording is invented here.
- Not built: a 20000 character limit in the note editor (matching the server's
  `MAX_NOTE_TEXT`) and the notice shown at the cap or for a refused note. Both
  are learner visible, go through `lls-ui-builder`, and need founder wording;
  no wording is invented here.
- Wire shape: `server/tests/fixtures/notes-wire.json` (a push body and a pull
  answer) is read by `server/tests/note_sync.rs` and by the client sync test, so
  the two sides cannot drift.
