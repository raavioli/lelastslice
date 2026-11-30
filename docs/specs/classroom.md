# Classroom

Status: spec for the classroom redesign lane, TASK-289, 2026-11-07. It
records the founder's decisions of 2026-11-07 and what this lane built.
Notes sync to the account (`backlog/docs/specs/doc-7 -
LLS-2-Synced-desk-notes.md`, LLS-2 slice 1); bookmarks and
reminders follow in slices 2 and 3.

## Founder decisions, 2026-11-07

1. The lecture screen shows the course roadmap: every season and every
   episode as a stop (`courses/essential-maths/docs/roadmap.md`). Cheat
   sheets and flash cards stay with the roadmap.
2. One desk, the learner's own: notes, reminders and bookmarks. A
   bookmarked cheat sheet or deck lies on it as a folder. The desk does
   not show the current episode's folders; only bookmarks.
3. The whiteboard names today's lesson: the first published stop not
   done, in course order, with its lesson and a way to open it. It no
   longer holds notes.

## The room

| Part | Shows | Activating it |
| --- | --- | --- |
| Lecture screen ("Roadmap") | a header, one room per season left to right, a square per stop: done is filled with a tick, started is half filled, open is empty, a stop still to come is a short bar | opens the Roadmap window |
| Your desk | a notepad (notes), a sticky note (reminders) and up to eight bookmarked folders, four to a row, each printed with its stop number, such as "1.2" | the desk opens Notes; a folder opens its cheat sheet or flash cards in the Episode window |
| Whiteboard | "Today's lesson", the stop number, the lesson and an "Open lesson" button; once every published stop is done, a line saying so | opens today's lecture; once all are done, the Roadmap window |
| Teacher's desk | the season test of the season picked in the Roadmap window, and the final exam | as before |
| TA cubicle | unchanged | Notes with the TA panel focused |

A stop is done once its lecture and its deck are, and started once any
part is (`roadmap.md`, "The learner's state on the map"). A folder keeps
the hover and focus tooltip of `episode-pages.md`, "The desk folder
tooltip", now reading "1.2: lesson".

## The Roadmap window

The Course window keeps its id and address (`/course/:school/:course`)
and is titled "Roadmap: course". It lists every season, "Season 2: The
Prep Table, the prep table", and its stops, numbered season.episode. A
published stop links its Lecture, Cheat sheet and Flash cards and keeps
their mark buttons; its cheat sheet and its deck each have a "Bookmark"
toggle that lays the folder on the desk or takes it off. The toggle's
text stays "Bookmark" and its pressed state says which, so its name
holds its text (WCAG 2.5.3). At eight folders the window says the desk
is full, and the toggles of folders not on it are off until one is
taken off. A stop still to come shows its title and lesson and "Coming
soon", with nothing to open.
The season list above it now picks only the season test on the teacher's
desk.

## Data

- `roadmap.json`, optional, beside `course.json`: every season and its
  stops (`packages/course-format`, "Roadmap"; rule `roadmap-mismatch`).
- `GET /api/courses/{course}/roadmap`, read once at start beside the
  episode content (`server/src/content.rs`). A published stop carries its
  `course.json` title, lesson and slug; a stop still to come has
  `episode: null`. Without a `roadmap.json` the answer is the published
  seasons, with `room: null`. The load is refused unless the map has
  every season of `course.json` and, in each, that season's episodes as
  its first stops in `course.json` order, as the validator's
  `roadmap-mismatch` rule also requires. So a stop's number, such as
  1.3, is the same on the map, on the desk and in the episode pages.
- The web app asks for every course's roadmap once the catalogue loads.
  Until one arrives, or when it fails or is not shaped like a roadmap, the
  course shows its published seasons.
- Bookmarks: a bookmark is a web address or a folder, `{ id, episode,
  part }` with part `handout` or `deck`, in the notes store (this device
  only until slice 2 of `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`
  lands). The store keeps its data
  under `lls.notes.v2`. The older
  `lls.notes.v1` blob is read and merged in on every read and is
  rewritten only at the sign out wipe and at an account switch, without
  its notes, so an older build still running in another tab cannot lose
  anything else. Old web
  bookmarks load unchanged.
  The Notes window, the Roadmap window and the desk share one copy, so a
  change in one shows in the others at once. Every write, and every
  storage event from another tab, first reads storage and merges it into
  the copy, so a change here does not write over that one. The merge is per
  item, last writer wins by `updatedAt`. A deletion leaves a tombstone,
  `{ id, kind, deletedAt }` with kind `note`, `bookmark` or `reminder`,
  which deletes only an item of its own kind with that id. Tombstones are
  pruned after 30 days, except one whose id the legacy v1 blob still
  holds, since that blob is merged forever and the item would otherwise
  come back.
  A key this build does not know, at the top of the `lls.notes.v2` blob
  or on a course in it, is carried through every save unchanged, and so is
  an unknown field on a note, a bookmark or a reminder, so a later build
  that keeps the format and adds a field loses nothing to a tab still on
  this one. Format 3 (LLS-2,
  `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md` section 5) is that
  kind of
  later build: it adds the sync keys `epoch`, `owner`, `cursor`, `pushed`
  and `refused` at the top, and a build that knows only format 2 treats
  format 3 as newer and never writes it. The stored value is taken, since
  this build never writes such a key and what is stored is the later
  build's last word. A tombstone is the exception: it is rebuilt as
  `{ id, kind, deletedAt }`, so a new tombstone field needs a version
  bump, as does a change in the meaning of an existing field. A corrupt
  blob is replaced whole and carries nothing into the fresh one.
  A `lls.notes.v2` blob that is corrupt is copied once to
  `lls.notes.v2.unreadable` (an existing copy stays, and it survives sign
  out) and then replaced, so saving resumes. A blob of a newer format is
  never written over and is not
  copied: the notes then live in memory for that visit. A bookmark whose
  episode the course no longer lists stays in Notes, so it can be taken
  off. The cap of eight folders is checked on the merged copy after
  storage is read again, so a second tab is refused at eight. Only two
  saves that really overlap, which browsers do not rule out across tabs,
  can end at nine. The desk then drops folders whose episode the course no
  longer lists and draws the first eight of the rest by `updatedAt`, ties
  by id, the same eight in every tab; any further folder is listed in
  Notes and not drawn.

## Next

- Sync bookmarks and reminders to the account, slices 2 and 3 of
  `backlog/docs/specs/doc-7 - LLS-2-Synced-desk-notes.md`. Sign out wipes only
  the notes until they land.
- The rest of `roadmap.md`: the arrows between stops, the threads, the
  doors between rooms, "review due" and the window title "Roadmap: 4.3
  of 32".
