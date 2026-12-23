---
id: LLS-167
title: Read a lecture as pages or by scrolling, and check both on an iPad
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T10:24:27Z'
updated_date: '2026-12-23T19:46:59Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 175000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22: read a lecture as pages, like slides, as well as by scrolling, with both modes offered; check how each reads on an iPad. A lecture already has six beats (coldOpen, whatThisReallyIs, theTrick, theCatch, formulaBesideCode, next; measured on courses/math-101/episodes/vectors/lecture.json, story and notes keyed by beat), so page mode shows one beat per page with next and back, a swipe on touch, the arrow keys, and where you are (page n of 6). A switch on the Lecture page moves between page mode and scroll mode, and the device remembers the choice. Founder ruling 2026-12-22: its own ticket, built before the Funnel demo (LLS-166), after LLS-162 and LLS-163. Fable writes the spec at pick up (decision-46), with the founder questions (which mode a first visit opens in; whether the video sits on the first page or above the pages) asked then.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The Lecture page offers page mode (one beat per page, next and back, swipe, arrow keys, page n of 6) and scroll mode, with a switch the device remembers
- [x] #2 Every beat, figure, formula, code block and the video reads in both modes; nothing is lost or repeated between them
- [x] #3 Playwright checks both modes at 390, 1280 and iPad sizes 820 by 1180 portrait and 1180 by 820 landscape; axe is clean in both; keyboard and screen reader users can move between pages
- [ ] #4 The founder sees shots of both modes on the iPad sizes, and a walk on a real iPad (or its simulator) is recorded
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Fable's draft for the lead, 2026-12-22. Built after LLS-163 (visual polish)
merges, on top of its result. Paths are under `apps/web/` unless they start
at the repo root; `web/` is short for `apps/web/src/`.

## Measured today, and what it changes

- Beat order on screen is `BEATS` in `web/episode/LecturePage.tsx`: Cold
  open, The trick, What this really is, Formula beside code, The catch,
  Next. That is not the key order of `lecture.json`; pages follow `BEATS`.
  Each beat is already a `section.beat` with its title in an `h2`.
- A lecture without a video already has a switch named "Read" (Story,
  Notes, Side by side), so the new switch needs another name.
- `web/episode/EpisodePage.tsx` draws the video and "Before this one"
  above `LecturePage`; the video is `.no-print`; `.win-body` scrolls.
- The window manager reads the address path only (`pathname` in
  `web/windows/WindowsProvider.tsx`), so a `#` part is free.
- Arrow keys already belong to code, formulas, plot handles and the
  video; Alt with an arrow moves a window.
- The Roadmap is the Course window (`web/windows/CourseWindow.tsx`). It
  opens beside the Episode window where 280 px are free. Under 640 px
  (`SHEET_BELOW`) only the front window shows; a window hidden that way
  or minimised stays mounted. Its catalogue names no videos.
- Playwright has one project, Desktop Chrome. No test runs in Safari's
  engine, so the iPad walk of Part D is the only Safari check.

## Part A: the words and controls, for the founder to read first

| Where | Words | Notes |
| --- | --- | --- |
| Switch, under the tabs | Pages, Scroll | two buttons in a group named "Show as"; the chosen one is pressed |
| Pager, a bar that stays at the foot of the window in page mode | Back, Page 2 of 6, Next | Back is greyed on page 1, Next on page 6 |
| Page heading | the beat title as today, such as The trick | unchanged, so both modes read the same |
| Last page | Practice check: 3 questions | the link that ends the lecture today, shown on page 6 only |
| Lecture in page mode, where the video sits in scroll mode | Watch the video in the Roadmap | a button; only for an episode with a video |
| Roadmap window, above the seasons | Lecture video, then the episode title, the player and its length | only while that lecture is open in page mode |

- Scroll mode is today's Lecture page plus the switch. Page mode shows one
  beat at a time; a long beat still scrolls up and down inside its page,
  and the pager stays in view. Nothing slides or fades on a turn.
- Swipe left for the next page, right for the one before; right arrow is
  next, left arrow is back. Code, formulas, figures, plot handles, the
  video and text fields keep their own swipes and arrows.
- Changing to Pages opens the page of the beat being read; changing to
  Scroll lands on that beat's heading. The place is never lost.
- Screen readers: the buttons are named "Back: Cold open" and "Next: What
  this really is". After a turn focus is on the new heading, described by
  the pager line: "The trick, heading level 2, Page 2 of 6". No separate
  live announcement, which would say it twice.
- One clash: the sixth beat is titled "Next", so page 5 has a Next button
  leading to a page headed Next. I keep the ticket's words.

## Part B: the build

Rules as in LLS-163: TDD, every test seen failing for the right reason
first; each rule line ends `// rule: <name>` with a negative control; sizes
only through the tokens LLS-163 adds (`--text-*`, `--tap` for the 44 px
buttons).

### B1. Files

| File | Change | Also touched by LLS-163 |
| --- | --- | --- |
| `web/episode/lectureMode.ts` | new: the stored choice | no |
| `web/episode/lectureMode.test.ts` | new | no |
| `web/episode/lecturePaging.ts` | new: plain functions for slugs, turns, keys and swipes | no |
| `web/episode/lecturePaging.test.ts` | new | no |
| `web/episode/LecturePage.tsx` | pages, pager, keys, swipe, address | no |
| `web/episode/EpisodePage.tsx` | the switch under the tabs; passes the mode down | yes, B2 (header) |
| `web/episode/episode.css` | switch, pager and page rules | yes, B2, B7, B8 |
| `web/episode/pages.test.tsx` | a new describe block | yes, B2 |
| `web/episode/lectureVideo.ts`, with its test | new: which video the Roadmap shows, and each video's place | no |
| `web/episode/EpisodeVideo.tsx` | starts at a remembered second | no |
| `web/windows/RoadmapVideo.tsx`, `roadmap-video.css` | new: the panel | no |
| `web/windows/CourseWindow.tsx` | one line: the panel above the season picker | yes, B5 (rows) |
| `web/windows/content.test.tsx` | a new describe block | yes, B1, B5 |
| `e2e/lecture-pages.spec.ts` | new | no |
| `docs/specs/episode-pages.md` | "Lecture page" and "Video first lecture" | yes |

Read, not edited: `web/episode/Figure.tsx` (LLS-163 B7 adds a "Larger"
button), `web/design/tokens.css`, `e2e/fixtures.ts`, `e2e/axe.ts`. Read
the shared files again once LLS-163 has merged: planned is not landed.

### B2. The stored choice

- Key `lls.lecture.v1` (the pattern of `lls.windows.v1`), value
  `{"v":1,"mode":"pages"}` or `"scroll"`, through `safeLocalStorage()`
  (`web/storage.ts`). One choice per device, for every lecture.
- `lectureMode.ts` exports `LECTURE_KEY`, `DEFAULT_MODE` (`scroll`,
  settled in Part E), `loadMode`, `saveMode` and the hook
  `useLectureMode`. Anything unreadable gives the default
  (`// rule: bad-mode-is-default`); a write that throws is swallowed and
  the choice lasts the visit (`// rule: mode-survives-full-storage`).

### B3. Pages

- All six `section.beat` stay in the page in both modes. In page mode the
  root has class `lecture-paged` and the shown beat `beat-current`. The
  hiding rule sits inside `@media screen`, so print never sees it:
  `.lecture-paged .beat:not(.beat-current) { display: none }` (rule
  `print-holds-every-beat`). Never the `hidden` attribute, which print
  obeys. The practice link (`p.next-step`) shows on page 6 the same way.
- Pager: `nav.pager.no-print` named "Lecture pages", sticky at the foot of
  `.lecture`: Back, `p.pager-at` ("Page 2 of 6"), Next. End buttons are
  `disabled`; `scroll-padding-bottom` keeps the bar off a focused element.
- A turn (`// rule: turned-page-starts-at-its-heading`): scroll `.win-body`
  so the heading is at its top (`scrollIntoView` when there is none), then
  focus the `h2` (`tabIndex={-1}`, `aria-describedby` the pager line) with
  `preventScroll`. Opening the page moves no focus: the window takes it.
- Keys (`// rule: arrows-stay-with-their-owner`): one `keydown` listener on
  the document while page mode shows. It acts only when the target is in
  the lecture's own `.win` (or the body when there is none), no modifier
  key is held, `defaultPrevented` is false, and the target is not in
  `input, textarea, select, video, pre, .formula, .plot-tip, .figure-large`.
- Swipe (`// rule: swipe-turns-one-page`): `touchstart` and `touchend` on
  the shown page. One finger, 60 px or more sideways, at least twice as far
  sideways as up or down, under 800 ms, not started in
  `pre, .formula, .figure, video`. Touch events, because a browser cancels
  a pointer when it starts to scroll.
- Changing mode: to Pages, the address's beat if it names one, else the
  first beat whose bottom is below the window's top; to Scroll, scroll to
  the shown beat's heading.

### B4. Deep links: recommended, yes

A beat gets its own address, a `#` part on the lecture address, such as
`/course/:school/:course/:episode/lecture#the-trick`; the slugs are the
beat titles in lower case with dashes. The address names the beat, not
the mode: page mode shows that page, scroll mode scrolls to that heading.
A `#` part leaves the routes, `windowAt` and `addressOf` as they are.

- A turn writes the address with `replace`, so Back leaves the lecture in
  one step, not six (`// rule: turn-replaces-the-address`). Use the
  router's `navigate` with the current `pathname` and `search` given
  explicitly, checked against the React Router docs through context7.
- An unknown `#` part is ignored. Scroll mode reads the address once on
  opening and never writes it.

### B5. The video (settled, Part E)

Scroll mode keeps the video where it is today, first on the Lecture page
(recommended: it is decision-37's video first lecture, it works in one
sheet on a phone, and `e2e/video.spec.ts` stays valid). Page mode:

- The lecture window shows no video. In its place is the button "Watch
  the video in the Roadmap", which opens or raises the Course window on
  the episode's course (`open('course', { course })`, as a Roadmap link
  does) and puts focus on the player.
- `lectureVideo.ts` is a small store read with `useSyncExternalStore`.
  `EpisodePage` publishes `{ course, episode, title, durationSeconds }`
  while it shows the lecture part of an episode with a video in page
  mode, and null otherwise or on unmount; the same value is never set
  twice. The mode moves to a store of the same kind, so both windows see
  a change at once.
- `RoadmapVideo` draws `section.roadmap-video` (heading "Lecture video",
  the episode title, `EpisodeVideo`) when the published course is the one
  the Roadmap shows. With nothing published, another course, scroll mode,
  no lecture open or an episode with no video (`logarithms`), it draws
  nothing and the Roadmap is as LLS-163 leaves it. Its styles are its own
  file, because `episode.css` loads only with the Episode window.
- Play state: the player lives in the Roadmap's tree, so a page turn never
  draws it again; it keeps playing while both windows show. When the
  Roadmap is hidden (minimised, or a sheet behind) it pauses
  (`// rule: hidden-video-pauses`), so sound never plays with no control
  in sight. `lectureVideo.ts` also keeps the last second per video address, so
  a change of mode or a closed Roadmap resumes there, paused.
- Focus: the panel coming or going moves no focus and announces nothing,
  since the learner is in the other window; if it goes while focus is
  inside it, focus moves to the Roadmap's heading. Arrows on the player
  seek and turn no page. The panel is `.no-print`, like the video today.

### B6. Failing tests first

Unit, `lectureMode.test.ts`: the default with nothing stored; each value
read back; a bad value or a bad `v` gives the default; a `setItem` that
throws does not throw out. Unit, `lecturePaging.test.ts`: slug to beat and
back for all six, null for an unknown slug; `turn` stops at both ends; the
key rule (plain arrows yes, each modifier no); the swipe rule at 59 and 60
px, either side of the slope of two, and at 800 ms.

Unit, `pages.test.tsx`, "the lecture page as pages":

1. Nothing stored draws Scroll: no pager, no `lecture-paged` (the guard
   that keeps every existing lecture test passing).
2. Pressing Pages stores the choice; a fresh boot opens in page mode.
3. Page mode marks one `beat-current`; all six `h2` are still in the
   document, in `BEATS` order, each once.
4. Next moves `beat-current`, the pager reads "Page 2 of 6", focus is on
   the new `h2` and its description is "Page 2 of 6".
5. Back is disabled on page 1, Next on page 6; names as in Part A.
6. `logarithms` keeps its "Read" switch beside the new one and has no
   video button; a video episode in page mode has the button and no
   `video` in the lecture, and in scroll mode the video and no button.
7. Opening at `#the-catch` shows page 5; an unknown `#` shows page 1.

Unit, `content.test.tsx`, "the lecture video in the Roadmap": the panel
shows for a published video of the Roadmap's course, with the title and
one `video`; nothing for null, for another course, and after the Episode
window closes; pressing the lecture's button opens the Roadmap with focus
on the player; hiding the Roadmap pauses it; a remembered second is where
the player starts. `bundle.test.ts` stays green: no KaTeX on the campus.

Playwright, `e2e/lecture-pages.spec.ts`, with `test`, `expect`, `win`,
`serveRealCourses` and `expectNoSeriousViolations`, on `math-101/vectors`
(video) and `math-101/logarithms` (no video). Seed the mode with
`page.addInitScript`. Sizes, by `test.use({ viewport })` in a loop as
`e2e/video.spec.ts` does: 390 by 844, 1280 by 800, 820 by 1180 and 1180
by 820.

1. Each size, each mode: axe finds nothing serious on page 1 and on
   Formula beside code; nothing scrolls sideways.
2. Each size, page mode: Next is in view without scrolling on the tallest
   beat; a turn puts the heading at the top of `.win-body` with focus on
   it; the campus behind the window does not move.
3. Nothing lost or repeated: headings, `.figure`, `.formula` and
   `.code-block` counted over the six pages equal the counts in scroll
   mode, for both episodes; each mode has one `video`, never two. A plot
   on a page that opened hidden is wider than zero once shown.
4. Keys: right, right, left lands on page 2; with focus in the code block
   or on a plot handle an arrow turns nothing.
5. Swipe, under `test.use({ hasTouch: true })`, touch events sent by
   `locator.dispatchEvent` (Playwright guide "Touch events (legacy)", read
   through context7 today): left turns forward, right back; a swipe on
   the code block, or a mostly vertical one, turns nothing.
6. The choice survives a reload; `#formula-beside-code` opens that page in
   page mode and scrolls to that heading in scroll mode; after three turns
   one Back leaves the lecture.
7. Print: in page mode on page 3, under `emulateMedia({ media: 'print' })`,
   all six headings and every figure show and the pager and switch do
   not. Negative control: move the hiding rule out of `@media screen`.
8. The Roadmap video, with `serveVideoEpisode`: at 1280 and 1180 by 820
   both windows show; set the player to second 1, turn three pages, and
   it is the same element at second 1. At 390 the button brings the
   Roadmap sheet forward and going back to the lecture pauses the player.
   Changing to Scroll moves the video into the lecture at the same second.
9. Shots: with `LECTURE_SHOTS=<folder>` set, a PNG of the top and of
   Formula beside code, per mode, per size (16 files).

Keep green, untouched: `e2e/cheat-sheet-print.spec.ts`, the two 6 cm tests
of `e2e/figures.spec.ts`, the print tests of `e2e/episodes.spec.ts`.

## Part C: slices, each ending green

Green means `pnpm test`, `pnpm typecheck` and `pnpm build` in `apps/web`,
plus the Playwright file once it exists. Builder: `lls-ui-builder` on the
cheapest model that follows this spec (decision-46); Fable reviews each.

1. The stored choice: `lectureMode.ts` and its tests (B2).
2. The switch and the two modes: the switch in `EpisodePage`, the classes,
   the screen only hiding rule; unit tests 1 to 3, Playwright 7.
3. The pager: Back, Next, the page line, the last page's link, the turn
   rule with focus; unit tests 4 and 5, Playwright 2.
4. Arrow keys: the key rule and the listener; Playwright 4.
5. Swipe: the swipe rule and the handlers; Playwright 5.
6. Addresses: slugs, read on opening, replace on a turn, the mode change
   keeping the place; unit test 7, Playwright 6.
7. The Roadmap video (B5): the two stores, the button, the panel, the
   pause and the remembered second; unit test 6, the `content.test.tsx`
   block, Playwright 8.
8. The four sizes: Playwright 1, 3 and 9, and any CSS they force.
9. Docs and the walk: `docs/specs/episode-pages.md`, the shots, the walk
   record of Part D, the ci-local skill.

Move a slice up a tier only after it fails twice at its level; slice 5 is
the likeliest, on the touch test.

## Part D: the criteria map

| Ticket criterion | Met by |
| --- | --- |
| #1 Page mode, scroll mode, a switch the device remembers | B2, B3; unit tests 1 to 5; Playwright 2, 4, 5, 6 |
| #2 Every beat, figure, formula, code block and the video in both modes, nothing lost or repeated | unit tests 3 and 6; the `content.test.tsx` block; Playwright 3, 7 and 8 |
| #3 Playwright at 390, 1280 and both iPad sizes; axe clean in both; keyboard and screen reader users can turn pages | Playwright 1, 2 and 4; unit test 4 (focus and description) |
| #4 Shots on the iPad sizes, and a recorded walk | Playwright 9, opened in VS Code with `code -r`; the walk below |

The walk runs on Safari itself, in both modes and both ways up, on
`vectors` and `logarithms`: switch, turn by button and by swipe, swipe on
code and on a figure, play the video in the Roadmap and turn, reload, open
a `#` link. It is recorded in
`scratch/platform-session/lecture-pages/walk.md` (device, iOS version,
what was done and seen, shots) and summed up in the PR.

This Mac, measured 2026-12-22: Xcode is installed (`xcode-select -p`),
but `xcrun simctl list devices available` did not answer within 180 s, so
the simulator is not proven. Its device folder holds 11 records, 6 of them
iPads on the iOS 26.5 runtime; no `Simulator.app` was found. So slice 9
first makes `simctl` answer, then boots an iPad and opens the running app
in its Safari (from memory: `boot`, `openurl`, `io booted screenshot`;
confirm with `xcrun simctl help`). Failing that, the walk is the
founder's own iPad on the demo link of LLS-166, the demo link script
(LLS-166). How the app is served to a device is not settled here.

## Part E: founder answers

Settled by the founder, 2026-12-22:

1. A first visit opens in Scroll (`DEFAULT_MODE`).
2. In page mode the video is not above the pages. It plays in the
   course's Roadmap window, beside the episode list, and the lecture
   window shows only the pages (B5).

3. Where the two windows cannot sit side by side (a phone under 640 px,
   an iPad held upright), the same rule holds: the video is in the
   Roadmap, the button leads to it, and on a phone it pauses when the
   learner goes back to the pages.

Deep links (B4) and the button words (Part A) are
recommendations the founder can overrule on reading.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Merged 2026-12-24 as ae60d0f (PR #197, head 64ac9fc, hosted ci.yml 51419649254 green on that head), with the compact header in Pages mode. Stays In Progress for criterion 4 alone: the founder views both modes at the iPad sizes and a walk on a real iPad (or its simulator) is recorded. Known residual: in Pages mode the Read slot ref still sets state as the lecture opens, so the F6 focus gap test of LLS-106 covers Scroll only.
<!-- SECTION:NOTES:END -->
