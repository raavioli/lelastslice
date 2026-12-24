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
| Whiteboard | "Today's lesson", the stop number, the lesson and an "Open lesson" button; once every published stop is done, a line saying so; while no stop is published, "Coming soon" | opens today's lecture; once all are done, or while none is published, the Roadmap window |
| Teacher's desk | the season test of the season picked in the Roadmap window, and the final exam; only what exists: no season test for a season with no episode, no final exam for a course with none, and then no word "tests" on the desk ("A planned course", item 4) | as before |
| TA cubicle | unchanged | Notes with the TA panel focused |

A stop is done once its lecture and its deck are, and started once any
part is (`roadmap.md`, "The learner's state on the map"). A folder keeps
the hover and focus tooltip of `episode-pages.md`, "The desk folder
tooltip", now reading "1.2: lesson".

## The Roadmap window

The Course window keeps its id and address (`/course/:school/:course`) and is
titled "Roadmap" (the course name is its heading). Under the course title and
the school it shows the course card, when the course has one: its code, summary
and kitchen picture, and the courses it requires, each a link that shows that
course in this window (`course-card.md`, "The card in the Roadmap window"). It
lists every season, "Season 2: The Prep Table, the prep table", and its stops,
numbered season.episode, written "1.1 Title" with the lesson under it and no
"Lesson:" prefix. A published stop links all six pages of the episode (Lecture,
Practice, Cheat sheet, Flash cards, Formulas and Takeaways), each named by page
and row number ("Takeaways, 1.4"), in ink with an underline. The pages of a stop
are a grid, one page to a line on a phone. A page that records progress keeps its
mark, drawn as a tick box: empty with the word "Mark", or ticked with the done
word and the date once marked. While nobody is signed in no mark can be saved,
so the empty "Mark" is not offered (the Notes panel drops its dead controls the
same way); a mark already made still shows its date. Its cheat sheet
and its deck each have a "Bookmark" toggle, a second tick box, that lays the
folder on the desk or takes it off. The toggle's text stays "Bookmark" and its
pressed state says which, so its name holds its text (WCAG 2.5.3). Every link
and button of a row is at least 44 pixels tall (`--tap`), the roadmap and its
stops indent 12 pixels at most, and a season heading is larger than a stop
title (LLS-163). At eight folders the window says the desk is full, and the
toggles of folders not on it are off until one is taken off. A stop still to
come shows its title and lesson and "Coming soon", with nothing to open. Under
the stops of each season that has a published episode it links "Take the season
test", and under the roadmap, once the course has any published episode, "Take
the final exam". Each opens the Test window at the test's address
(`practice-tests.md`, "The test page"). A season with no published episode has
no test and so no link, and a course with none has neither ("A planned course",
item 1). The season list above it, headed "Which season are you on?" with the
line "Pick it below. That season's test waits on the teacher's desk in the
classroom.", picks only the season test on the teacher's desk. It lists only
the seasons that have a published episode, since a season with none has no
test; a course with no published episode has no season list and no heading for
it ("A planned course", item 1).

## A planned course

A planned course has a folder and a plan and no published episode yet
(LLS-62; `packages/course-format`, "Planned courses"). The catalogue lists
it in its school with its seasons, each with no episode, and its roadmap
has every stop still to come, `episode: null`. The campus shows it like
any other course, and nothing in it opens a lesson:

1. The Roadmap window lists every season and every stop with its title,
   its lesson and "Coming soon". No stop has a link, a mark button or a
   "Bookmark" toggle. There is no season test to pick: the window shows
   no "Which season are you on?" heading and no season list, so
   "0 episodes" is never shown. It links no season test and no final exam.
2. The lecture screen draws one room per season and every stop as the
   short bar of a stop still to come. Its name counts them, such as
   "Roadmap: 5 stops, 0 done, seasons 1 2, course".
3. No stop is today's lesson. The whiteboard shows "Today's lesson" and
   "Coming soon" with no stop number, no lesson and no "Open lesson"
   button; its name is "Whiteboard: today's lesson, coming soon, course",
   and activating it opens the Roadmap window. The rule is that no stop
   on the course's map is published, so it also holds before the roadmap
   arrives.
4. The desk has no folders, since there is no cheat sheet or deck to
   bookmark. The teacher's desk is drawn and can be visited, and it
   holds no season test and no final exam, since neither exists yet.
   So it does not say "tests": its name is "Teacher's desk, course",
   its front carries no plate and no word, only the trim band every
   teacher's desk has, and no label floats over it. A course with any
   published episode keeps the name "Teacher's desk: tests, course",
   the plate with "Tests" painted on it and the "Tests" label.
5. Until the roadmap arrives, or when it fails or gets no answer in about
   five seconds, the map is the catalogue's
   seasons, which name no stop of a planned season. The Roadmap window
   then shows "Coming soon" under each such season in place of an empty
   list, and the lecture screen draws its room empty.

A course can be mixed: some seasons published, others planned, and a
published season can end in stops still to come. The published stops
behave as in any course and the rest as above. The whiteboard names the
first published stop not done; once those are done it says every
published lesson is done, and not "Coming soon", since the course has
published lessons. Its season list names only its published seasons, and
the teacher's desk holds the final exam and the season test of the
published season picked.

A course publishes its seasons in plan order (founder ruling 2026-11-30):
the validator refuses a published season after a planned one
(`packages/course-format`, "Planned courses"), so the published seasons
of a mixed course always come first and its first season is never a
planned one. The earlier rule for a planned first season, that the desk
and the list showed the first published season in its place, is removed:
valid data cannot reach it.

`testSeason` in `apps/web/src/catalogue.ts` turns the index the season
store holds into the season whose test is shown. It clamps the held index
to the last published season, and gives -1 for a course with no published
season. The Roadmap window and the teacher's desk both read it, so they
always agree.

A planned course is the -1 case, and it is reached in normal use: the
store holds 0 for a course nobody has picked for, season 1 of a planned
course is a planned season, and -1 is what hides the season list with its
heading (item 1) and leaves the teacher's desk with no season test
(item 4).

For a course with published seasons the clamp changes nothing in the
running app. The store starts at 0, the first season, which is published
since seasons publish in plan order. Its only writer is `pick` in
`apps/web/src/windows/CourseWindow.tsx`, and the season list offers
published seasons alone, so `pick` writes only published indexes. A held
index past the published ones is reached only by writing the store
directly, as `apps/web/src/windows/plannedSeason.test.tsx` does: a later,
planned season, or an index past the last season. The teacher's desk and
the season list then both show the last published season, so the desk is
never empty and exactly one season in the list is pressed, the one whose
test is on the desk. Pressing the season already pressed changes nothing,
so the classroom is not redrawn and does not flicker.

## The closed places

The Library, the Stadium, the Swimming Pool, the Hang Out and the Coffee
Shop are closed. Each opens a window (`/place/<id>`) that shows, top to
bottom: its picture, the heading "Opening soon", one line, and exactly one
link, its next step, at least 44 by 44 pixels (the `--tap` token, rule
`place-next-tap`). The picture is decoration (empty alt text) and a byte
copy of a kit file in `brand/illustrations/kit/`, kept in
`apps/web/src/windows/place-art/` because the web image copies only
`apps/web` and `packages/course-format`; `art.test.ts` holds each copy to
its source. It is drawn only through an `img` address, never inlined (the
files share ids inside), and its width and height attributes keep the ratio of
its own viewBox (`PLACE_ART_BOX`, rules `place-art-only-through-img` and
`place-art-size-follows-viewbox`). The data is in
`apps/web/src/iso/placeSpecs.ts` and the next
step in `apps/web/src/windows/placeNext.ts`.

| Place | Picture | Line | Next step |
| --- | --- | --- | --- |
| Library | `pantry-ledger.svg` | Every lecture, cheat sheet and flash card will sit on these shelves. | "Read a lecture now": the Roadmap of the featured course (math-101, `FEATURED_COURSE`) when a drawn school has it with an episode, else of the first drawn course with an episode |
| Stadium | `tally-board.svg` | The whole campus will meet here for big matches. The turf is still being rolled. | "Take a season test": the test of that course's first published season |
| Swimming Pool | `olive.svg` | Laps between lectures. The tiles are down and the water is still filling. | "Take a breath in the Meditation Room": `/place/meditation` |
| Hang Out | `pizza-margherita-family.svg` | Sit about, swap notes and share the last slice. The benches are on order. | "Open your notes": `/notes` |
| Coffee Shop | `oven.svg` | Fuel for a late study session. The kettle is still on. | "See what Le Last Slice is": `/place/pizza` |

Until the catalogue arrives the Library and the Stadium show no link; with no
drawn course that has an episode (or when the catalogue fails) both link
"Back to the campus" (`/`). The Pizza Center is the product page and the
Meditation Room keeps its breath; neither is a closed place. The not found
page draws `order-ticket.svg` above its heading, with its card centred.

## The hidden school

A school marked `"hidden": true` in `courses/campus.json` is not drawn on
the campus (`drawnSchools` in `apps/web/src/catalogue.ts`) and its courses
are not offered in the Notes course picker, unless one is the course picked
or this device already holds a note, bookmark or reminder for it (a removed
item's tombstone does not count), so nothing a learner filed is out of reach.
The picker keeps catalogue order, so with no course picked it starts on the
first course it lists, as before the school was hidden.
The windows keep the whole catalogue, so every address of its courses,
episodes and tests still opens. The Library and the Stadium next steps also
skip a hidden school (the featured course first among the drawn ones). A
prerequisite that names a course of a hidden school is known to the campus
layout (`undrawn` on the drawn catalogue) and gets no road, as a school with
no slot gets none; one that names no course still stops the layout (rule
`undrawn-prerequisite-skipped`). A campus whose schools are all hidden says
"No schools yet. Check back soon." The server stores and serves the mark
(see `packages/course-format/README.md`).
`sample-school` is hidden.

## Data

- `roadmap.json`, beside `course.json`: every season and its stops
  (`packages/course-format`, "Roadmap"; rule `roadmap-mismatch`). It is
  optional only while every season has a published episode; a course
  with a season that has none must have one, naming that season's stops
  (rule `planned-season-no-stops`).
- `GET /api/courses/{course}/roadmap`, read once at start beside the
  episode content (`server/src/content.rs`). A published stop carries its
  `course.json` title, lesson and slug; a stop still to come has
  `episode: null`. Without a `roadmap.json` the answer is every season
  of `course.json` with `room: null`, each with its published episodes
  as its stops, so a season with no episode has no stops. The load is
  refused unless the map has
  every season of `course.json` and, in each, that season's episodes as
  its first stops in `course.json` order, as the validator's
  `roadmap-mismatch` rule also requires. So a stop's number, such as
  1.3, is the same on the map, on the desk and in the episode pages.
- The web app asks for every course's roadmap once the catalogue loads.
  Until one arrives, or when it fails or is not shaped like a roadmap, the
  course shows every season of the catalogue with its published episodes
  as its stops (`roadmapOf` in `apps/web/src/roadmap.ts`); a season with
  no published episode then has no stops and shows "Coming soon" ("A
  planned course", item 5).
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
