# Classroom

Status: spec for the classroom redesign lane, TASK-289, 2026-11-07. It
records the founder's decisions of 2026-11-07 and what this lane built.
Syncing notes, bookmarks and reminders to the account is the next slice.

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
  part }` with part `handout` or `deck`, in the same notes store as before
  (`lls.notes.v1`, this device only). Old web bookmarks load unchanged.
  The Notes window, the Roadmap window and the desk share one copy, so a
  change in one shows in the others at once; when another tab saves, the
  copy is read again, so a change here does not write over that one. A
  bookmark whose episode the course no longer lists stays in Notes, so it
  can be taken off.

## Next

- Sync notes, bookmarks and reminders to the account: the `note`,
  `bookmark` and `reminder` rows of `docs/erd.md`, a new sync entity and
  its merge rule (`synced-progress.md`, "Decided out of this lane").
- The rest of `roadmap.md`: the arrows between stops, the threads, the
  doors between rooms, "review due" and the window title "Roadmap: 4.3
  of 32".
