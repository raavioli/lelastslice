---
id: LLS-163
title: UI and visual polish before the first demo
status: Done
assignee:
  - '@claude'
created_date: '2026-12-22T08:16:29Z'
updated_date: '2026-12-23T19:46:58Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 171000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22: graphic upgrades so the product looks finished and stands apart, using what is readily available, keeping the hand drawn sketch identity. Plan: scratch/platform-session/product-page/plan.md, section Visual upgrade. Start with a visual audit (shots of every page at 390 and 1280 px), a short visual brief from the frontend-design skill, then the chosen upgrades through the design tokens. Known items: the Formulas page opens on a beat name and on a phone its code sits below the fold; a plain note that friends cannot sign in yet (LLS-75); the founder walk through list. End to end tests kept running throughout.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A visual audit of every page at 390 and 1280 px is written, each rough edge named with its page and width
- [x] #2 The upgrades chosen from the audit are built through the design tokens, with axe and the 6 cm print rules still green
- [x] #3 Before and after shots are shown to the founder
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
## Part A: the exact new words, for the founder to read first

Sign in note, above the form in `web/RegistrarPage.tsx` (V17):

> Sign in is not open to friends yet. Every lesson, cheat sheet and test
> opens without it. Marking a part done needs an account, so that waits too.

The last sentence is true today: `useMark` saves no mark while signed out.

Window titles (V18, V26, V33). The course name and the episode title stay
as the heading inside each window; the browser tab title is unchanged.

| Window | Now | New |
| --- | --- | --- |
| Registrar | Registration | Sign in |
| Course | Roadmap: MATH 101: Maths for AI, the essen... | Roadmap |
| Episode | Lecture: Love the Margherita? Try ... | Lecture (the tab name alone) |

Other words:

| Where | Now | New |
| --- | --- | --- |
| Formulas heading (V38) | Formula beside code | The formula and its code |
| Formulas, line under it | none | One formula from this lecture, then the same working as code you can run. |
| Takeaways heading (V45) | Takeaways | What to keep from this episode |
| Takeaways, under each item | From: Cold open | removed |
| Takeaways, empty | This episode marks no takeaways yet. | No takeaways for this episode yet. |
| Notes, under the heading (V22) | Kept on this device for now. They move to your account when the server side arrives. | Your notes are kept on this device. |
| Notes, TA panel (V23) | TA: coming soon (in tomato), a dead box, a dead Send | TA: coming soon (soft ink; box and Send removed; founder wording 2026-12-22) |
| Cheat sheet mark (V42) | Mark handout seen; Seen; Handout seen on | Mark cheat sheet read; Read; Cheat sheet read on |
| Flash cards mark (V42) | Mark deck done; Deck done on | Mark flash cards done; Flash cards done on |
| Roadmap, season picker (V27) | Season test on the teacher's desk | Which season are you on? Then one line: Its test waits on the teacher's desk in the classroom. |
| Roadmap, episode row (V28) | 1.1: Title, then Lesson: ... | 1.1 Title, then the lesson with no "Lesson:" |
| Lecture header (V34) | Lesson: Vectors: lists of numbers... | Vectors: lists of numbers... |
| Closed place heading (V8) | Coming soon | Opening soon |

The five closed places (V8): the picture, one line, one next step.

| Place | Picture in `brand/illustrations/kit/` | Line | Next step |
| --- | --- | --- | --- |
| Library | `pantry-ledger.svg` | Every lecture, cheat sheet and flash card will sit on these shelves. | Read a lecture now (roadmap of the first drawn course with an episode) |
| Stadium | `tally-board.svg` | The whole campus will meet here for big matches. The turf is still being rolled. | Take a season test (the first published season) |
| Swimming Pool | `olive.svg` | Laps between lectures. The tiles are down and the water is still filling. | Take a breath in the Meditation Room (`/place/meditation`) |
| Hang Out | `pizza-margherita-family.svg` | Sit about, swap notes and share the last slice. The benches are on order. | Open your notes (`/notes`) |
| Coffee Shop | `oven.svg` | Fuel for a late study session. The kettle is still on. | See what Le Last Slice is (`/place/pizza`) |

With no course that has an episode, the Library and the Stadium link "Back
to the campus" (`/`). Each picture has empty alt text: it is decoration.
Not found page (V50): words unchanged, picture `order-ticket.svg`, card
centred. Campus (V5, V6): an empty plot keeps "new school", shown only in
the near band; "Back out" and the breadcrumb show only below the whole
campus. The picker in Notes (V21) lists only courses of drawn schools,
and a hidden school's course that is picked or already holds items on this
device.

## Part B: the build

For every item: TDD, each test seen failing for the right reason first;
each new rule line ends `// rule: <name>` and gets a negative control;
sizes and colours only through `web/design/tokens.css`. New Playwright
tests go in one new file, `e2e/polish.spec.ts`, at 1280 by 800 (the
config default) and at 390 by 844 with `test.use({ viewport })` as
`e2e/accessibility.spec.ts` does, using `test`, `expect`, `win`, `boxOf`,
`serveRealCourses` (`e2e/fixtures.ts`) and `serveTests`
(`e2e/serveTests.ts`).

### B0. Hidden school (V1): agreed with the curriculum session

An optional boolean `hidden` on a school in `courses/campus.json`, that
exact name. `courses/sample` is untouched; only the `sample-school` entry
of `courses/campus.json` gains `"hidden": true`.

Measured on disk: the web never reads `campus.json`, it reads
`GET /api/catalogue`; and `SchoolFile` in `server/src/lib.rs` carries
`#[serde(deny_unknown_fields)]` (rule `import-refuses-unknown-school-key`),
so the server refuses the key today. The mark must pass through the
server; the web then skips the school on the campus only. The API gains
one optional key, present only on a hidden school (question 1).

Course format (`packages/course-format`):

1. Tests first, `test/validate.test.ts`: (a) a school with
   `"hidden": true` is valid, seen failing before the schema changes;
   (b) `"hidden": "yes"` and `"hidden": 1` are refused; (c) a hidden
   school with a broken course or no slot is reported as before, so it
   validates in full.
2. Change: `$defs.school.properties` in `schemas/campus.json` gains
   `hidden`, type boolean, default false, not required; the campus school
   type in `src/types.ts` gains `hidden?: boolean`; nothing in
   `src/validate.ts` branches on it. Controls: drop the property, (a)
   fails; make it a string, (b) fails.
3. `README.md`, the `campus.json` row and the campus section: a hidden
   school is not drawn on the campus; its courses, episodes and tests are
   still validated, imported and served at their addresses.

Server (Rust, `docs/rust-practices.md`):

1. Tests first, `server/tests/content.rs`: an import with `"hidden": true`
   succeeds and the catalogue serves `"hidden": true` on that school and
   no such key on the others; `"hidden": "yes"` is refused; an unknown
   key is still refused. `real_catalogue_is_served_exactly` in
   `server/tests/api.rs` gains the key on `sample-school`.
2. Change: `SchoolFile` gains `hidden: bool` with a serde default; a new
   migration after `m20261208_000012_course_card.rs` adds a boolean
   column, not null, default false (copy the shape of
   `m20261113_000010_school_slots.rs`); the import writes it; the served
   `School` gains `hidden`, skipped when false. Check each serde
   attribute with context7.

Web:

1. Tests first: `web/CampusPage.test.tsx`, a hidden school draws no
   `School: <title>` button and a plain one still does; a catalogue with
   only a hidden school shows "No schools yet. Check back soon.";
   `web/windows/NotesWindow.test.tsx`, the picker leaves out a hidden
   school's course unless it is the one picked or this device holds a
   note, bookmark or reminder for it (a tombstone alone does not count),
   and with no pick it starts on such a course. Playwright, both widths:
   `/` shows no "Sample School"; `/course/sample-school/sample` opens the
   Roadmap window with an empty `errors` fixture.
2. Change: `School` in `web/catalogue.ts` gains `hidden?: boolean` and a
   pure `drawnSchools(catalogue)` (`// rule: hidden-school-not-drawn`).
   `LiveBody` in `web/CampusPage.tsx` hands `IsoCampus` the drawn
   catalogue; `WindowsProvider` keeps the whole one, so every address
   resolves. `composeCatalogue` in `web/episode/fixture.ts` passes
   `hidden` through, as it does `slot`. `web/iso/campusFixture.ts` is not
   touched. A browser test that pressed the sample hall on the live
   campus moves to its address.

### B1. Plain words (V17, V21, V22, V23, V26, V38, V42, V45)

- Files: `web/RegistrarPage.tsx`, `web/windows/store.ts` (`TITLES`),
  `web/windows/WindowHost.tsx` (`title()`), `web/windows/NotesWindow.tsx`,
  `web/episode/FormulasPage.tsx`, `web/episode/TakeawaysPage.tsx`,
  `web/progress/parts.ts`, `e2e/routes-list.ts` (its `ready` locators
  name the old titles).
- Tests first: `web/RegistrarPage.test.tsx` (the note, before the form,
  signed out only); `web/windows/windows.test.tsx` and
  `web/windows/content.test.tsx` (titles); `NotesWindow.test.tsx`;
  `web/episode/recapPages.test.tsx` (Formulas heading and line, no
  "From:"); `web/episode/MarkPart.test.tsx`. Playwright, both widths: the
  dialogs are named "Sign in", "Roadmap", "Lecture".
- Change: the words of Part A. `WindowHost` passes
  `describedBy="episode-lesson"` only on the lecture part, since B2 drops
  that element elsewhere. Then sweep old words with
  `rg -n "Registration|Roadmap: |handout seen|deck done" apps/web`.

### B2. Short episode header (V32, V33, V34, V39)

- Files: `web/episode/EpisodePage.tsx`, `web/episode/episode.css`.
- Tests first: `web/episode/pages.test.tsx`, Lecture renders crumbs,
  kicker, title, lesson and summary; each other part renders only the
  `h1` and the tabs. Playwright at 390: on the Formulas page of
  `math-101/vectors` the top of `.code-block` is above 844 px, and on
  each of the five tabs the content starts above 320 px.
- Change: `const full = part === 'lecture'`
  (`// rule: full-header-on-lecture-only`) guards crumbs, kicker, lesson
  and summary; the short `h1` uses `--text-lg`.

### B3. Phone campus and labels (V2, V3, V4, V5, V6)

By the lls-iso-canvas skill (`.claude/skills/lls-iso-canvas/SKILL.md`),
with its fixed viewport screenshot check after each step. No new piece or
shape, so `e2e/render-budget.spec.ts` and
`web/iso/fullcanvas.world.test.ts` must not move.

1. Toolbar (V6), `web/iso/IsoCampus.tsx`, `web/iso/iso.css`: "Back out"
   and the breadcrumb render only when `trail.length > 1`. Tests:
   `web/iso/IsoCampus.test.tsx`; Playwright at 390, the toolbar is under
   56 px tall; update `e2e/campus.spec.ts` where it expects a disabled
   "Back out".
2. Plot names (V5), `web/iso/labels.ts`: the rule `plot-name-fair-size`
   gains "not in the far band unless the plot is picked". Test in
   `web/iso/view.test.ts`.
3. Place names (V3, V4): in `visibleLabels` the rule
   `far-band-no-course-or-place-name` narrows to course names; a label
   with `civic: true` (the Registrar and the seven places) shows in the
   far band when its building is `minPx` wide on screen, and `declutter`
   still drops what collides. In `view.test.ts` replace "in the far band
   shows every school name ... and no course or place name"; guards kept
   green there: "never overlaps two labels", "lays no school, course or
   place name across a roof", "lays no ... name ... over a road"; also
   `names.width.test.ts` and `names.ink.test.ts`.
4. First frame (V2): the campus frame holds the empty plots, so a phone
   shows the islands at a third of the screen. `web/iso/layout.ts` gains
   a second frame beside `frame`, the built campus (hub, sports island,
   islet, school islands; no plot). The first frame in `IsoCampus.tsx`
   and "Whole campus" fit it; `clampCam` and the zoom floor keep the full
   frame, so plots stay reachable. Tests: `layout.test.ts` (it holds
   every island and no plot), `camera.test.ts` (at 390 by 700 it gives a
   larger scale than the full frame), `IsoCampus.test.tsx`; guards:
   `backdrop.iso.test.tsx`, `view.test.ts`. Playwright at 390: a place
   name is visible on first paint. Record `data-band` at both widths.

### B4. Window frame (V9, V10, V11, V13, V14, V15, V20, V24)

- Files: `web/windows/Window.tsx`, `web/windows/windows.css`,
  `web/windows/geometry.ts`, `web/windows/store.ts` (`firstRect`).
- Tests first: `windows.test.tsx`, each window button holds an `svg` with
  `aria-hidden`, none of the texts "_", "[ ]", "x", and its old name;
  `geometry.test.ts`, `defaultRect` takes an optional wanted size and
  stays inside the bounds; `store.test.ts`, the place and registration
  windows first open 600 px tall where the bounds allow. Playwright: at
  390 every `.win-btn` is 44 by 44 or more, and the last chip of
  `.win-tabs` scrolls into view with no chip over 60% of the bar; at
  1280 the Meditation Room shows Start, and Sign in shows "Or sign in
  another way", with no scrolling, and the Notes `select` lies inside
  `.notes-side`.
- Change: three inline SVG icons in ink; `.sketch-button.win-btn` sized
  by a new token `--tap`; the ring moves to
  `.win:focus-visible .win-paper` with `var(--radius-md)`, still
  `var(--focus-ring)`; `.win-body` gets a solid top rule; `.win-tab` a
  `max-width` with an ellipsis and `.win-tabs` a fade at its right edge;
  `firstRect` asks the taller size for `place` and `registration`
  (`// rule: desk-windows-open-tall`); `.notes-course` wraps.

### B5. Course card rows (V27, V28, V29, V30, V31)

- Files: `web/windows/CourseWindow.tsx`, `web/windows/windows.css`.
  `CourseCard.tsx` is untouched.
- Tests first: `content.test.tsx`, a row links all six pages of `PAGES`
  (`web/episode/pageList.ts`), each named by page and row number as the
  three are today; the mark and bookmark buttons keep their names; the
  Part A words. Playwright at 390: each link and button in a row is 44
  px tall or more; `.roadmap` and `.episodes` indent 12 px at most; the
  season heading is larger than an episode title.
- Change: the row maps `PAGES`, not `PARTS`; a page with no part is a
  link alone; a part keeps its mark as a drawn tick box (empty, or ticked
  with the done word and date) and its bookmark as a second tick box.
  Links in ink with an underline, no tomato.

### B6. Closed places with a picture (V8, V50)

LLS-162 owns the Pizza Center branch of `PlaceWindow` and the pizza
blurb. This item changes the five places of Part A only; the Meditation
Room keeps its content and gets only the taller window of B4.

- Files: `web/iso/placeSpecs.ts` (optional `picture` and `next` on the
  five; `blurb` becomes the Part A line, so the `ready` locator in
  `e2e/routes-list.ts` holds), `web/windows/PlaceWindow.tsx` (the last
  `return` only), `web/pages.tsx` (`NotFound`), `windows.css`,
  `web/styles.css`, new folder `web/windows/place-art/`.
- Copy step: the web image copies only `apps/web` and
  `packages/course-format`, so copy the six SVG files of Part A into
  `web/windows/place-art/` under the same names. Test first,
  `web/windows/place-art/art.test.ts`, modelled on
  `apps/web/src/product/shots.test.ts` in the LLS-162 lane: each copy
  `equals` its source in `brand/illustrations/kit/` as bytes. Control:
  change one byte of a copy.
- Tests first: `content.test.tsx`, each of the five shows the heading,
  one `img` with empty alt, its line and exactly one link to the Part A
  target; with an empty catalogue the Library links `/`. Playwright,
  both widths: picture, line and link sit inside the window unscrolled.
  `/place/pizza` is not asserted here.
- Change: as above; `NotFound` gains the picture and `.page` centres it.

### B7. Code and figures on a phone (V37, V40, V41)

- Files: `web/episode/Figure.tsx`, `web/episode/episode.css`,
  `windows.css` (the `.win-body .formula` clamp).
- Tests first: `web/episode/figures.test.tsx`, a still figure has a
  button "Larger" with `aria-pressed` that sets the class
  `figure-large`. Playwright at 390 on Formulas: the `pre` has
  `scrollWidth` equal to `clientWidth`; the formula is 14 px or more;
  "Larger" makes the image 600 px wide or more in a box that scrolls.
- Change: under `@media (max-width: 640px)` the `.code-block pre` wraps
  (`white-space: pre-wrap; overflow-wrap: anywhere`); the clamp floor
  rises from `0.6rem` to `var(--text-xs)`; the button is `.no-print`.
- Print guard: every rule sits outside `@media print`. Keep green
  `e2e/cheat-sheet-print.spec.ts`, the two 6 cm tests of
  `e2e/figures.spec.ts` ("prints at 6 cm with tick text of 7.5pt or
  more", "legend fits the 6 cm figure in print") and
  `web/episode/functions.test.ts` ("tick text is 7.5pt or more when the
  figure is 6 cm wide").

### B8. Type and space tokens (V51; V28 and V34 for good)

- Tokens in `web/design/tokens.css`: `--text-xs: 0.875rem`,
  `--text-sm: 1rem`, `--text-md: 1.15rem`, `--text-lg: 1.35rem`,
  `--text-xl: 1.7rem`, `--tap: 44px`.
- Tests first, `web/design/tokens.test.ts`: the five sizes exist and the
  smallest is 14 px at a 16 px root; and every `font-size` in a rule
  marked `/* LLS-163 */` in `windows.css` and `episode.css` is a
  `var(--text-` value. Read those two files with `readFileSync`, not
  `?raw`, so `apps/web/vite.config.ts`, which LLS-162 edits, is not
  touched. Every rule this ticket adds or edits carries the mark. The
  sweep of the other rules is later.

### B9. The audit capture spec

`e2e/visual-audit.spec.ts` (in the lane, uncommitted): `scrollInfo`
takes the first `[role="dialog"]:not([hidden]) .win-body`, which at 1280
can be a window behind the front one, so the shot did not move. Fix: take
`.win.win-front:not([hidden]) .win-body`, wait until its `scrollTop` is
above 0 before the `-bottom` shot, and fail when a body with more content
did not move. Run with `AUDIT_SHOTS=<folder>` after the last slice.

## Part C: the order of work

Each slice ends with `pnpm test`, `pnpm typecheck` and `pnpm test:e2e`
green in `apps/web`, plus the suite it names, and stops there.

1. Tokens (B8).
2. Hidden school, format (B0): `pnpm test` in `packages/course-format`.
3. Hidden school, server (B0): `cargo test` in `server/`.
4. Hidden school, web and `courses/campus.json` (B0).
5. Plain words (B1).
6. Short episode header (B2).
7. Window frame (B4).
8. Course card rows (B5).
9. Closed places and not found (B6).
10. Code and figures on a phone (B7), with the print guard.
11. Campus (B3), its four steps one at a time.
12. Capture fix and after shots (B9); rebase on LLS-162; the ci-local
    skill.

Rebase: LLS-163 rebases on `main` once LLS-162 has landed, before its PR.
Both lanes touch `web/windows/PlaceWindow.tsx`, `web/iso/placeSpecs.ts`,
`web/CampusPage.tsx`, `web/CampusPage.test.tsx` and
`web/windows/windows.test.tsx`. LLS-162 also edits `e2e/fixtures.ts`,
`web/windows/WindowsProvider.tsx`, `apps/web/vite.config.ts` and
`deploy/web.Dockerfile`; this ticket edits none of those four. The Coffee
Shop link shows the product page only once LLS-162 has landed.

Models, by decision-46: slices 2 to 4 to the `lls-implementer` agent, the
rest to `lls-ui-builder`, each on the cheapest model that follows this
spec; slice 11 moves up a tier after two failed tries at a `view.test.ts`
guard. Fable reviews every slice.

## Part D: the criteria map

| Ticket criterion | Met by |
| --- | --- |
| #1 An audit of every page at 390 and 1280 | `audit.md`, done; B9 closes its gap, the lower half at 1280 |
| #2 Upgrades built through the tokens; axe and the 6 cm print rules green | B0 to B8; `e2e/accessibility.spec.ts` at both widths after every slice; the B7 print guard; the B8 token test |
| #3 Before and after shots shown to the founder | the audit's before set and the slice 12 after set, opened side by side in VS Code |

Docs to update (Definition of Done #7): `docs/specs/episode-pages.md`,
`docs/specs/course-card.md`, `docs/specs/classroom.md` where it quotes
the picker heading, doc-5 in `backlog/docs/specs/` (labels, first frame),
`packages/course-format/README.md`, and the lls-iso-canvas skill.

## Part E: founder questions

Settled 2026-12-22: 1, through the server; 2, the box and Send go and the
panel reads only "TA: coming soon"; 3, the stand ins are accepted for the
demo. Part A words approved.

1. The hidden mark must pass through the server, which refuses unknown
   school keys today, while the web reads only the catalogue API. So "the
   API unchanged" cannot hold with a mark in `campus.json`. Options: (a)
   the server stores and serves `hidden`, one migration and one optional
   API key, as B0 has it; (b) no data field, the web holds a list of
   school slugs it does not draw. Recommended: (a), the agreed field,
   which keeps content facts out of app code. It gives up a change with
   no server work; wrong if the migration delays the demo deploy.
2. Notes: remove the dead TA text box and Send until the TA exists,
   leaving one line? Recommended: yes. It gives up the preview of where
   the TA will sit; wrong if friends should see that shape.
3. The kit has no pool, coffee or stadium picture, so Part A uses stand
   ins (an olive ring, the oven, the tally board). Accept them for the
   demo, or wait for drawn ones? Recommended: accept. Wrong if an olive
   for a pool reads as a mistake and not a joke.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed 2026-12-24 by the platform session on the standing founder word to merge when green and deploy. Merged as f1f1480 (PR #196, head ba434d1, hosted ci.yml 51403823786 green on that head); the pilot was deployed to f1f1480, smoke 5 of 5. Criterion 3: before and after shots of rounds 1 and 2 were opened for the founder; round 3 shots were taken but not shown, as the founder asked on 2026-12-23 that no more screenshots be shown. DoD 5 is NOT checked: no Cursor pass (weekly quota out); Gemini and DeepSeek reviewed rounds 1 and 2 and were out of quota for round 3, which Fable alone reviewed. DoD 6 does not apply (no course content). Left open for the founder: the name Notes now appears as the window, its h2 and its inner Notes region (a wording call).
<!-- SECTION:NOTES:END -->
