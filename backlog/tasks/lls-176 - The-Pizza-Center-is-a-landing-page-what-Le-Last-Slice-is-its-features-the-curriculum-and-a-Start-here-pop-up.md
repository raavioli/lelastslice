---
id: LLS-176
title: >-
  The Pizza Center is a landing page: what Le Last Slice is, its features, the
  curriculum, and a Start here pop up
status: Done
assignee:
  - '@claude'
created_date: '2026-12-22T17:06:15Z'
updated_date: '2026-12-23T19:46:59Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 183000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The founder read the product page (LLS-162) on the pilot and said it does not make sense: it explains the pizza place instead of the product. Rework it as a landing page: what Le Last Slice is and who it is for, the features listed plainly, the curriculum from the live catalogue, how to start, what is coming, and the comment card. Add a Start here pop up over the campus that opens the first lesson, replacing the first visit note (founder 2026-12-22).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The page in the Pizza Center opens with what Le Last Slice is and who it is for, then a plain feature list of what exists today, each marked live
- [x] #2 The curriculum lists each school, course, season and episode from the live catalogue, MATH 101 first, the sample course never shown, live episodes linked and the rest marked coming
- [x] #3 A Start here pop up over the campus opens the first lesson of the featured course, offers the product page as a second link, closes on Escape, and stops showing once acted on
- [x] #4 Playwright opens the page and the pop up at 390 and 1280 px; the axe scan is clean; shots are taken for the founder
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
## Spec draft: the product page rework and the "Start here" pop up (future LLS-175)

Drafted by Fable for the founder (decision-46). Code was read from
`origin/main` at `5d2d2c0`, not from the primary checkout. Nothing here is
built. It replaces `docs/specs/product-page.md` (LLS-162) when it lands.

## 0. Why the current page fails

The founder's words: the content "does not make any sense... we need to
list down what the product is all about", the features, the curriculum,
and a pop up saying start here.

Measured on `origin/main`, `apps/web/src/product/ProductPage.tsx`:

| Problem | Where |
| --- | --- |
| The page explains a metaphor before the product. Its five headings are "Le Last Slice", "On the counter today", "Out of the oven", "Where the shop is going", "Tell us what you think". Only the first and last say what they hold. | every `win-heading` |
| No sentence says who the product is for or what subject it teaches. "Maths" appears, "AI" never does. | section 1 |
| The features are seven cards for the pages of one episode. The campus, the windows, the Roadmap, notes and bookmarks are not listed at all. | `cards()` |
| The curriculum is one sentence with two counts. No episode is named, no school, no season. | "Out of the oven" |
| There is no first action. The one button, "Go to MATH 101", sits in section 3 of 5. | `pp-go` |
| The first visit note (`apps/web/src/FirstVisitNote.tsx`) sends a newcomer to this page, not to a lesson. | "Take me there" |

## 1. Research

Seven pages were fetched on 2026-12-22 through the web-fetch agent; five
were readable. Structure only was taken: no words, look or branding.

| Page | Section order | Hero line | Features | Catalogue | First action |
| --- | --- | --- | --- | --- | --- |
| Brilliant, <https://brilliant.org/> | hero, feature rows, two catalogue blocks, trust blocks, testimonials, final call, footer | what it is, about 7 words, then one line of method | about 6 rows of picture beside text, each a heading and 1 to 3 sentences | subjects as tabs, each a plain list of topics with a count of the rest | two buttons by audience in the hero; "get started" again at the bottom |
| Codecademy, <https://www.codecademy.com/> | hero with sign up, logos, promos, subject chips, course cards, feature list, screenshot rows, stories, closing call, footer | outcome phrase of about 3 words, then one sentence | 4 groups of heading and short bullets, then 4 rows of a real screenshot with a heading and one sentence | subject chips; cards with type, title, one line, level and hours | sign up at the top, the same action again at the bottom |
| Coursera, <https://www.coursera.org/> | promo hero, tabs of popular courses, partner logos, category list, goal picker, testimonials, FAQ, footer | a rotating promotion, not a statement of the product | none | 12 subject categories as links | sign up in the header only, not repeated |
| CSS for JavaScript Developers (indie), <https://css-for-js.dev/>, first 40k characters only | hero, long essay, logos, testimonials, author note, curriculum, extras list, FAQ | short command of 4 words, then one sentence naming who it is for | no cards; the curriculum is the feature list | 10 module blocks, each a heading, a sentence and 3 bullets, under two totals | one enrol button in the hero |
| AI Engineering from Scratch (indie, a founder reference course), <https://aiengineeringfromscratch.com/> | title with a strip of counts, two buttons, a figure, a definition, the curriculum, "how every lesson works" in 4 steps, paths, footer | the course name, then two short sentences of method | 4 numbered steps, each a heading and a sentence | an accordion of phases under a total of phases and lessons | "start the course" opens the first lesson, with no sign up |

Not readable, so not used: <https://www.khanacademy.org/> (a bot
challenge), <https://www.duolingo.com/> and
<https://www.executeprogram.com/> (JavaScript shells with no text).

The pattern taken, with the pages that carry it:

1. The first line says what the product is in ten words or fewer, and the
   next says how it teaches and for whom (Brilliant, AI Engineering from
   Scratch, CSS for JavaScript Developers). Coursera's promotion hero is
   the counter example: it never says what the product is.
2. One primary button, and it opens the first lesson with no sign up (AI
   Engineering from Scratch). The same action repeats at the end of the
   page (Codecademy, Brilliant).
3. A strip of counts sits under the hero (AI Engineering from Scratch, CSS
   for JavaScript Developers). Ours are counted from the catalogue.
4. Features are a list of four to eight items, each a name and one
   sentence, with a real screenshot (Codecademy, Brilliant).
5. The curriculum is grouped and folds open: totals first, then groups,
   then lessons (AI Engineering from Scratch, CSS for JavaScript
   Developers, Brilliant).
6. Left out on purpose: testimonials, logos and an FAQ. We have none of
   the first two, and a made up one is a false claim.

## 2. The new page

### 2.1 Section order

| # | Heading (`h3.win-heading`) | Holds |
| --- | --- | --- |
| 1 | Le Last Slice | what it is, who it is for, the Start button, three counts |
| 2 | What you get | the features, as two lists, each item marked live |
| 3 | The curriculum | schools, courses, seasons, episodes, live or coming |
| 4 | How to start | three steps, the Start button again, the sign in status |
| 5 | What is coming | the six milestones, in plain words |
| 6 | Tell us what you think | the comment card, kept |

### 2.2 What exists today (the feature list claims only this)

Measured on `origin/main` at `5d2d2c0`. "Live" means built and merged; it
was not checked against the running pilot.

| Feature | State | Evidence |
| --- | --- | --- |
| Campus map, schools on islands | live | `docs/architecture.md`, "Front end" |
| Floating windows over the campus; a full height sheet on a phone | live | `docs/specs/episode-pages.md`, "Windows over the campus"; `apps/web/src/windows/Window.tsx` |
| Lecture with story, figures, worked example | live | `docs/architecture.md`, "What it is" |
| Lecture video | live for 6 of the 7 MATH 101 episodes (a `video` block in `lecture.json`); `logarithms` has none | `courses/math-101/episodes/*/lecture.json` |
| Captions, on by default | live, one `captions.vtt` for each of the 6 videos (LLS-86, done) | `apps/web/src/episode/EpisodeVideo.tsx` |
| Practice, each answer checked at once, nothing saved | live | `docs/specs/episode-pages.md`, "Practice page" |
| Cheat sheet, laid out to print | live; the softmax sheet does not yet fit one printed page (LLS-139, to do), so the page says "laid out to print", never "one page" | `docs/architecture.md` |
| Flash cards, Formulas, Takeaways | live | `apps/web/src/episode/pageList.ts` |
| Season test and final exam, scored, each miss linked to its lecture | live | `docs/specs/practice-tests.md` |
| Roadmap window, stops open or coming | live (LLS-1 and LLS-62, done) | `docs/specs/classroom.md`, "The Roadmap window" |
| Notes and up to eight bookmarks, kept on the device | live | `docs/specs/classroom.md`, "The room" |
| Meditation Room, a guided breath | live | `apps/web/src/iso/placeSpecs.ts` |
| Sign in | built, closed on the pilot: it needs mail (LLS-75, to do) | current page; `backlog/tasks/lls-75` |
| Progress marks (lecture, cheat sheet, flash cards) and their sync | built, but a signed out learner cannot save a mark (decision-7), so it waits on LLS-75 | `docs/specs/synced-progress.md`; `apps/web/src/progress/useMark.ts` |
| Apps for phones and desktop | coming, milestone m-4 | `backlog/milestones` |
| Library, Stadium, Swimming Pool, Hang Out, Coffee Shop | coming; each shows "Coming soon" | `apps/web/src/iso/placeSpecs.ts` |
| Read a lecture as pages or by scrolling | coming (LLS-167, in progress); not on the page | `backlog/tasks/lls-167` |

### 2.3 The page words

Words in {braces} are filled in by the app at run time, never typed.
[Square brackets] are buttons or links. The existing test forbids a
year, a month name, a quarter, a dash glyph and a hyphen between
letters; note that it therefore forbids the words "may" and "march".

#### Section 1: Le Last Slice

> **Learn the maths behind AI, one pizza shop story at a time.**
>
> Le Last Slice is a university in one app that teaches the maths behind
> AI through stories from a pizza business.
>
> Each lesson takes one idea, such as how an app decides which pizza to
> suggest next, and shows it happening in a real pizza chain before it
> shows the formula. The story gives you a picture to remember the maths
> by.
>
> It is for anyone who wants to understand how AI works and has not
> studied the maths. The first course asks for no earlier course.
>
> [Start the first lesson]
>
> {c} courses. {e} episodes live. {p} ways to study each one.
>
> This is an early pilot, open to friends first.

Notes for the builder:

- The second paragraph is the new `blurb` of the `pizza` place, and
  stays the first `<p>` of the page, as the place tests expect.
- The bold line is a `<p className="pp-lead">`, not a heading; it sits
  above the blurb only visually (CSS `order`), so the blurb stays first
  in the document.
- {c}, {e} come from `curriculum()` (2.4); {p} is `PAGES.length`. The
  three counts are a `<ul className="pp-counts">`, one `<li>` each.
- While the catalogue loads or has failed, the button and the counts
  are replaced by the existing status lines, reworded plainly:
  "Loading the courses...", "The courses would not load. Try again in a
  moment.", "That course is not available right now."

#### Section 2: What you get

> **In every episode**
>
> An episode is one lesson. Each one comes as {p} pages, side by side as
> tabs. Every picture below is the real page from "{first episode
> title}". Press one to open it.
>
> - **Lecture.** The story first, on video with captions where the
>   episode has one, then the maths written out with drawn figures and a
>   worked example. [Open the Lecture]
> - **Practice.** Questions on the episode. Each answer is checked the
>   moment you give it, and nothing is saved. [Open the Practice]
> - **Cheat sheet.** The whole episode in short form, laid out to print.
>   [Open the Cheat sheet]
> - **Flash cards.** Cards to flip through. Mark the ones you know and
>   go round the rest again. [Open the Flash cards]
> - **Formulas.** Each formula of the episode beside the code that
>   computes it. [Open the Formulas]
> - **Takeaways.** The few lines to remember, each naming the part of the
>   lecture it comes from. [Open the Takeaways]
>
> **Around the episodes**
>
> - **Tests.** A test for each season and a final exam for the course.
>   You get your score when you submit, and every miss links to the
>   lecture that teaches it. [Open the test]
> - **The Roadmap.** Every season and every episode of a course in
>   order, showing what is open now and what is still to come.
>   [Open the Roadmap]
> - **Notes and bookmarks.** A notepad for your own notes, and up to
>   eight cheat sheets or card decks bookmarked on your desk. They are
>   kept on this device. [Open your notes]
> - **The campus.** The home screen is a map. Each school is an island,
>   and whatever you open floats in a window over the map, so a lecture
>   can stay open beside your notes. On a phone a window fills the
>   screen. [Go to the campus]

Notes for the builder:

- The six names, link texts and targets come from `PAGES`, as today. The
  six lines are keyed by `PageId`, so a new page fails the typecheck
  until it has a line.
- Each item of both lists carries a small "Live" tag
  (`<span className="pp-tag">Live</span>`). Nothing that is not live is
  in this section.
- Links: the test, as today; the Roadmap, `/course/{school}/math-101`;
  notes, `/notes`; the campus, `/`.
- Shots: the seven existing ones, plus `roadmap.png` and `campus.png`.
  Notes has no shot.

#### Section 3: The curriculum

> A school holds courses. A course is split into seasons, and a season
> into episodes. Everything below is read from the live catalogue, so it
> is always what you can open right now.
>
> **{School title}**
>
> **{Course title}** {live} of {total} episodes live. [Open its Roadmap]
>
> > Season {n}: {season title} ({live in season} of {total in season})
> >
> > 1. {episode title}. {lesson} [Live, a link to its Lecture]
> > 2. {stop title}. {lesson} Coming
>
> More seasons and more courses are being written. They appear here the
> moment they are published.

Notes for the builder:

- One `<section>` per school with an `<h4>`, one `<article>` per course
  with an `<h5>`, one `<details>` per season with the count in its
  `<summary>`, one `<ol>` of stops.
- The first season of `FEATURED_COURSE` is open by default; every other
  `<details>` starts closed, so the page stays short.
- A live episode is a link to its Lecture. A stop still to come is plain
  text followed by "Coming" and has no link.
- A course whose stops are all live shows "{e} episodes, all live"
  instead of "{live} of {total}".
- With today's files this renders one school, Mathematics, with two
  courses: MATH 101 (1 season, 7 of 7 live) and Essential Maths and
  Stats (7 seasons, 2 of 32 live). See founder question 2.

#### Section 4: How to start

> 1. Press Start. It opens the first lesson, "{first episode title}".
> 2. Watch or read the Lecture, then try the Practice tab beside it.
> 3. When you have done a season, take its test.
>
> [Start the first lesson]
>
> **You do not need an account.** Everything on this page opens without
> one. Sign in is closed during the pilot, because it works by sending a
> link by mail and the pilot has no mail service yet. Until it opens,
> the app does not save which episodes you have finished.

#### Section 5: What is coming

> In this order. No dates: a pizza is done when it is done.
>
> 1. **MATH 101 complete and a pilot launch.** The whole first course,
>    then a pilot for friends. You are in it now.
> 2. **A 12 course path.** Twelve courses in a row, with features that
>    help you remember what you learned.
> 3. **The whole catalogue on the campus.** Every course gets its own
>    building on the map.
> 4. **The app on every device.** Apps for phones and desktop, beside
>    the web.
> 5. **Public launch.** Open to everyone.
> 6. **Shared classes and payments.** Classes you take with other
>    people, and a way to pay.

The six names are unchanged, so `milestones.test.ts` still holds them to
the board. Only the lines are plainer.

#### Section 6: Tell us what you think

> This is a pilot, so your comments decide what gets fixed first. Tell us
> what confused you, what broke and what you liked. Every pizza shop
> keeps a comment card by the till; this is ours.
>
> [Write to the kitchen]
>
> It opens your own mail app. Nothing is sent from this page and you
> need no account. Or tell the person who sent you the link.

With no address in the build, the link and its note are replaced by the
line kept word for word: "The comment card is not set up in this build."
`feedback.ts` does not change.

### 2.4 The curriculum rule

New pure function, `apps/web/src/product/curriculum.ts`:

```ts
export const NOT_ADVERTISED = new Set(['sample'])
export type Stop = { number: number; title: string; lesson: string; to: string | null }
export type SeasonRow = { number: number; title: string; live: number; total: number; stops: Stop[] }
export type CourseRow = { slug: string; title: string; to: string; live: number; total: number; featured: boolean; seasons: SeasonRow[] }
export type SchoolRow = { slug: string; title: string; courses: CourseRow[] }
export type Curriculum = { schools: SchoolRow[]; courses: number; episodes: number }
export function curriculum(catalogue: Catalogue, roadmaps: Record<string, Roadmap>): Curriculum
```

- A course in `NOT_ADVERTISED` is dropped, and a school left with no
  course is dropped (founder ruling of LLS-162: the page never
  advertises a sample).
- Each course uses its roadmap from `useWindows().roadmaps` when it has
  arrived, else `roadmapOf(course)` from `apps/web/src/roadmap.ts`. Read
  `allCourses` in `apps/web/src/windows/WindowsProvider.tsx` for how the
  `roadmaps` record is keyed, and use the same key.
- A stop is live when its `episode` is not null; `to` is then
  `/course/{school}/{course}/{episode}/lecture`, else null.
- `courses` counts advertised courses; `episodes` counts live stops
  across them. No number on the page is typed.

## 3. The "Start here" pop up

### 3.1 Behaviour

| Question | Answer |
| --- | --- |
| When | On a visit to `/` (the bare campus) while the browser has not kept `lls.welcome.v2`, once the catalogue is ready and `liveCount` is not null. Every such visit until the learner acts on it once. |
| Where | Over the campus, centred, as a modal dialog. Not inside the page. |
| Never | On `/demo`; on any address that opens a window (a friend sent a link straight to a lecture and should land on it); when the featured course has no live episode. |
| Primary action | [Start the first lesson], to `/course/{school}/math-101/{first episode}/lecture`, built from `liveCount` (today `/course/mathematics/math-101/vectors/lecture`). |
| Second action | [See what is inside], a plain link to `/place/pizza`. |
| Closing | The [Close] button, Escape, or either action. A press on the backdrop does not close it (too easy to do by accident on a phone). |
| Stored | `lls.welcome.v2 = 'seen'` in `localStorage`, through `safeLocalStorage()`, on every way of closing and on any render of the product page. Nothing else is stored. |
| Focus | On open, focus goes to the primary button. On Close or Escape, focus goes to the campus map, with the `tabindex` hand over the note has today. After an action, the window that opens takes focus, as windows do. |

The key moves from `v1` to `v2` on purpose: a pilot friend who dismissed
the old note sees the new pop up once. To get it back later, the page has
the same Start button in sections 1 and 4, so nothing is lost by closing.

### 3.2 Words

> **Start here**
>
> Le Last Slice teaches the maths behind AI through stories from a pizza
> business. The first lesson is "{first episode title}". You need no
> account.
>
> [Start the first lesson]   [See what is inside]   [Close]

### 3.3 It replaces the first visit note

Replace, not merge. `apps/web/src/FirstVisitNote.tsx` is deleted and
`apps/web/src/StartHere.tsx` takes its place in `LiveBody`
(`apps/web/src/CampusPage.tsx`). Reasons:

1. Two welcomes over one campus is the nagging the key exists to stop.
2. The note's one job was to point at the product page, and the page was
   the wrong first stop. The pop up points at a lesson and keeps the
   page as its second link, so the note has nothing left to do.
3. What the note got right is kept: the one key in `welcome.ts`, "never
   on `/demo`", "seen by any route counts", and the focus hand over to
   the campus map, which moves into the new file as `focusCampusMap()`.

## 4. Build spec

All paths are under `/Users/luceferin/dev/lelastslice`. Work in the
ticket's lane, test first, each test seen failing before its code. The
builder is the `lls-ui-builder` agent on Sonnet.

### 4.1 Files

| # | File | Change |
| --- | --- | --- |
| 1 | `apps/web/src/product/curriculum.ts` | new, section 2.4 |
| 2 | `apps/web/src/product/features.ts` | new: `EPISODE_LINES: Record<PageId, string>` and `AROUND: { id, name, line, link, to(live), shot? }[]`, the words of section 2 |
| 3 | `apps/web/src/product/live.ts` | `firstEpisode` gains `lesson`; add `startPath(live): string`, the one place the Start address is built |
| 4 | `apps/web/src/product/ProductPage.tsx` | the six sections of 2.1; reads `catalogue`, `catalogueFailed` and `roadmaps` from `useWindows()`; still sets the welcome key on render |
| 5 | `apps/web/src/product/milestones.ts` | the lines of section 5; names unchanged |
| 6 | `apps/web/src/product/welcome.ts` | `WELCOME_KEY = 'lls.welcome.v2'` |
| 7 | `apps/web/src/product/product.css` | see 4.2; the `.first-visit` rules go, `.start-here` rules come |
| 8 | `apps/web/src/product/shots.ts`, `apps/web/e2e/product-shots.spec.ts` | two more shots, `roadmap.png` (the Roadmap window of MATH 101) and `campus.png` (`/` with the pop up closed), same size rule |
| 9 | `apps/web/src/StartHere.tsx` | new, section 3; takes a `live` prop, a `Live` or null |
| 10 | `apps/web/src/FirstVisitNote.tsx`, `FirstVisitNote.test.tsx` | deleted; the two tests move to `StartHere.test.tsx` |
| 11 | `apps/web/src/CampusPage.tsx` | `<StartHere live={liveCount(load.catalogue)} />` in place of the note |
| 12 | `apps/web/src/iso/placeSpecs.ts` | the `pizza` blurb becomes the second paragraph of section 1 |
| 13 | `apps/web/e2e/product-page.spec.ts` | section 4.3 |
| 14 | `docs/specs/product-page.md` | this spec, moved in at the close |

`feedback.ts`, `deploy/` and the workflows do not change.

### 4.2 Components and tokens

- `StartHere` is a native `<dialog>` opened with `showModal()` in an
  effect, named by its heading (`aria-labelledby`). Its `cancel` event
  (Escape) runs the same close as the button, and the key press must not
  reach the windows' own Escape handler. Not verified: whether the
  repo's jsdom version implements `showModal`; check first, and stub
  `showModal` and `close` in the unit test setup if it does not. The
  browser suite proves the real behaviour.
- Inside it: `Paper` with `tape`, a `Link` with
  `sketch-button sketch-button-primary` for the primary action (as the
  note has today), a plain `Link`, and `Button` for Close, all from
  `apps/web/src/design`.
- `ProductPage`: `Highlight` in each heading as today; the Start link
  reuses `.pp-go`; cards reuse `.pp-card` and `.pp-shot`.
- Layout by container, not by viewport, because the page lives in a
  window that is 560 px wide by default even on a 1280 px screen:
  `.product-page { container-type: inline-size }`, one column by
  default, and `@container (min-width: 720px)` lays `.pp-cards` out as
  a two column grid and `.pp-counts` as one row. `max-width` grows from
  `var(--measure)` to twice that in the wide case.
- Tokens only, from `apps/web/src/design/tokens.css`; the CSS test
  forbids `#`, `rgb(` and `hsl(`:

| Use | Token |
| --- | --- |
| page and card ground | `--paper`, `--paper-light` |
| text, soft text | `--ink`, `--ink-soft` |
| Start button ground | `--dough`; primary in the pop up through `sketch-button-primary` |
| "Live" tag | `--basil-tint` ground, `--ink` text |
| "Coming" tag and the sign in box | `--dough-tint` ground, `--ink` text, dashed `--stroke` |
| backdrop of the pop up | `color-mix(in srgb, var(--ink) 40%, transparent)` on `::backdrop` |
| borders, radius, shadow | `--stroke`, `--radius-sm`, `--radius-md`, `--shadow-paper`, `--shadow-lift` |
| spacing | `--space-1` to `--space-5` |
| type | `--font-display` for headings and buttons, `--font-body` elsewhere |
| focus | `--focus-ring` on every link, button and `<summary>` |

A tag never carries meaning by colour alone: it always holds the word
"Live" or "Coming". Every link, button and `<summary>` keeps the 32 px
minimum height the page has today.

### 4.3 Tests to write first

Unit (vitest, beside each file):

1. `curriculum.test.ts`: the sample course and its school are dropped; a
   roadmap with stops to come gives `live` less than `total`; without a
   roadmap the catalogue's own episodes are the stops; a live stop has a
   lecture address and a stop to come has `to: null`; the totals add up.
2. `live.test.ts`: `firstEpisode.lesson` is read; `startPath` gives the
   lecture address of the first episode.
3. `ProductPage.test.tsx`: six headings in order; the blurb is the first
   `<p>`; both Start links go to `startPath`; six episode features named
   from `PAGES` and four more, each with a "Live" tag and a non empty
   line; the curriculum lists each advertised school, course and season,
   a live episode as a link and a stop to come as text with "Coming";
   adding an episode to the catalogue changes {e} and the course count
   line; the sample course is absent; loading, failed and missing states
   show their lines and no Start link; the comment card with and without
   an address; the "no year, month, quarter, dash or hyphen" test, now
   also over the pop up; the welcome key is set on render.
4. `StartHere.test.tsx`: shows at `/` with no key; not with the key; not
   at `/place/pizza`, at a course address or when `live` is null; Close,
   Escape and each action set `lls.welcome.v2`; the primary link is
   `startPath(live)`; the two map focus tests carried over from the note.
5. `milestones.test.ts`, `feedback.test.ts`: unchanged and still green.
6. `shots.test.ts`: a shot for every `PAGES` entry, `test`, `roadmap`
   and `campus`.
7. The `product.css` test: still no colour literal.

Browser (`apps/web/e2e/product-page.spec.ts`), at 1280 by 800 and 390 by
844:

1. `/place/pizza` opens the Pizza Center window with the six headings;
   at 390 the window is 390 wide and nothing scrolls sideways.
2. The Start link opens the Lecture window of the first episode.
3. {e} equals the live episode count of `realCatalogue()`, sample left
   out, and every live episode of MATH 101 is a link in the curriculum.
4. With `firstVisit: true`, `/` shows the pop up with focus on the
   primary button and the campus behind it inert; the primary action
   lands on the first lecture; after a reload of `/` it is gone.
5. With `firstVisit: true`: Escape closes it, focus is on the campus
   map, and a reload shows no pop up. A second Escape then closes
   nothing by mistake.
6. With `firstVisit: true`, a lecture address and `/demo` show no pop up.
7. At 390 the pop up fits inside the viewport and all three controls are
   visible without scrolling.
8. `expectNoSeriousViolations` on the page, and on `/` with the pop up
   open.

Negative controls, each seen failing and then restored: type {e} as a
literal; add `sample` to the list by emptying `NOT_ADVERTISED`; give a
stop to come a link; make Escape skip the key; show the pop up at a
lecture address; put a hex colour in `product.css`; put the word "may" in
a line.

### 4.4 Shots for the founder

With `SHOTS_DIR` set, as today: `product-page-1280.png` and
`product-page-390.png` (window maximised, full page),
`product-page-window-1280.png` (the default 560 px window, to show the
one column layout on a wide screen), and `start-here-1280.png` and
`start-here-390.png` (`/` with the pop up open). Open them in VS Code
with `code -r`.

### 4.5 Overlap to check before starting

LLS-163 (UI and visual polish, in progress) edits the other place
windows and its plan links the Coffee Shop to `/place/pizza`. Its lane
was not read for this draft. Check it for edits to `product.css`,
`placeSpecs.ts` and `PlaceWindow.tsx` before branching.

## 5. Wireframes

At 1280, Pizza Center window maximised (two column cards):

```text
+----------------------------------------------------------------------------+
| Pizza Center                                              [_] [ ] [x]      |
+----------------------------------------------------------------------------+
|  [avatar]  LE LAST SLICE                                                   |
|            Learn the maths behind AI, one pizza shop story at a time.      |
|            Le Last Slice is a university in one app that teaches...        |
|            Each lesson takes one idea... / It is for anyone who...         |
|            [ Start the first lesson ]                                      |
|            | 2 courses | 9 episodes live | 6 ways to study each one |      |
|            This is an early pilot, open to friends first.                  |
|                                                                            |
|  WHAT YOU GET                                                              |
|  In every episode                                                          |
|  +-------------------------------+  +-------------------------------+      |
|  | Lecture                [Live] |  | Practice               [Live] |      |
|  | The story first, on video...  |  | Questions on the episode...   |      |
|  | [ screenshot ]                |  | [ screenshot ]                |      |
|  | Open the Lecture              |  | Open the Practice             |      |
|  +-------------------------------+  +-------------------------------+      |
|  | Cheat sheet            [Live] |  | Flash cards            [Live] |      |
|  +-------------------------------+  +-------------------------------+      |
|  | Formulas               [Live] |  | Takeaways              [Live] |      |
|  +-------------------------------+  +-------------------------------+      |
|  Around the episodes                                                       |
|  +-------------------------------+  +-------------------------------+      |
|  | Tests                  [Live] |  | The Roadmap            [Live] |      |
|  +-------------------------------+  +-------------------------------+      |
|  | Notes and bookmarks    [Live] |  | The campus             [Live] |      |
|  +-------------------------------+  +-------------------------------+      |
|                                                                            |
|  THE CURRICULUM                                                            |
|  A school holds courses. A course is split into seasons...                 |
|  Mathematics                                                               |
|    MATH 101: Maths for AI, the essentials   7 episodes, all live           |
|    Open its Roadmap                                                        |
|    v Season 1: Lists and charts (7 of 7)                                   |
|        1. Love the Margherita? Try the Loaded. Vectors: lists...   [Live]  |
|        2. The Chart With No Mushroom Column. Matrices: ...         [Live]  |
|        ...                                                                 |
|    Essential Maths and Stats   2 of 32 episodes live                       |
|    > Season 1: The Pantry Scales (2 of 2)                                  |
|    > Season 2: The Prep Table (0 of 5)                                     |
|    ...                                                                     |
|                                                                            |
|  HOW TO START                                                              |
|  1. Press Start...  2. Watch or read...  3. When you have done a season... |
|  [ Start the first lesson ]                                                |
|  +- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+   |
|  | You do not need an account. Sign in is closed during the pilot...   |   |
|  +- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - -+   |
|                                                                            |
|  WHAT IS COMING                                                            |
|  1. MATH 101 complete and a pilot launch. ...   (six lines)                |
|                                                                            |
|  TELL US WHAT YOU THINK                                                    |
|  This is a pilot, so your comments decide...                               |
|  [ Write to the kitchen ]                                                  |
+----------------------------------------------------------------------------+
```

At 390, a full height sheet (one column; the default 560 px window on a
wide screen uses this same layout):

```text
+------------------------------------+
| Pizza Center                   [x] |
+------------------------------------+
| [avatar]                           |
| LE LAST SLICE                      |
| Learn the maths behind AI, one     |
| pizza shop story at a time.        |
| Le Last Slice is a university...   |
| [ Start the first lesson ]         |
| 2 courses                          |
| 9 episodes live                    |
| 6 ways to study each one           |
|                                    |
| WHAT YOU GET                       |
| In every episode                   |
| +--------------------------------+ |
| | Lecture                 [Live] | |
| | The story first, on video...   | |
| | [ screenshot ]                 | |
| | Open the Lecture               | |
| +--------------------------------+ |
| | Practice                [Live] | |
| +--------------------------------+ |
| ... 4 more, then 4 "around"        |
|                                    |
| THE CURRICULUM                     |
| Mathematics                        |
| MATH 101: Maths for AI...          |
| 7 episodes, all live               |
| v Season 1: Lists and charts       |
|   1. Love the Margherita? ...      |
|      Vectors: lists of...   [Live] |
| Essential Maths and Stats          |
| > Season 1: The Pantry Scales      |
|                                    |
| HOW TO START                       |
| 1. Press Start...                  |
| [ Start the first lesson ]         |
| You do not need an account...      |
|                                    |
| WHAT IS COMING                     |
| 1. ... 6.                          |
|                                    |
| TELL US WHAT YOU THINK             |
| [ Write to the kitchen ]           |
+------------------------------------+
```

The pop up over the campus, at 1280 and at 390:

```text
+------------------- campus, dimmed -------------------+   +--- campus, dimmed ---+
|                                                      |   |                      |
|        +--------------------------------------+      |   | +------------------+ |
|        | ~tape~                               |      |   | | Start here       | |
|        | Start here                           |      |   | | Le Last Slice    | |
|        | Le Last Slice teaches the maths      |      |   | | teaches the      | |
|        | behind AI through stories from a     |      |   | | maths behind...  | |
|        | pizza business. The first lesson is  |      |   | | [ Start the first| |
|        | "Love the Margherita? Try the        |      |   | |   lesson ]       | |
|        | Loaded". You need no account.        |      |   | | See what is      | |
|        | [ Start the first lesson ]           |      |   | | inside           | |
|        | See what is inside         [ Close ] |      |   | | [ Close ]        | |
|        +--------------------------------------+      |   | +------------------+ |
+------------------------------------------------------+   +----------------------+
```

The counts in the wireframes (2 courses, 9 episodes, 7 of 7, 2 of 32) are
what the files on `origin/main` give today, shown only to make the
picture concrete. The app counts them.

## 6. Founder questions

1. **Does the pop up open the first lesson, or the product page?**
   Recommended: the first lesson. It is a modal over the bare campus on
   a first visit, its one primary button opens the lecture of
   "{first episode}", and the product page is the smaller second link.
   What this gives up: a newcomer can start a lesson without ever
   reading what the product is. The other way keeps today's flow, where
   the first press lands on a page of text.
2. **Essential Maths and Stats is still on the campus. Does it leave
   now?** Recommended: yes, in its own small PR before this ticket.
   decision-24 says it leaves `courses/campus.json` when MATH 101
   episode 1 is published; MATH 101 has seven episodes on main and the
   file still lists it. If it stays, the curriculum shows it as "2 of 32
   episodes live", larger than the featured course and mostly "Coming".
   What removing it gives up: its two live episodes leave the app.
3. **Does "What is coming" stay on the page?** Recommended: yes, as the
   short fifth section, six lines. You did not ask for it in the rework,
   but it is the only place the page can honestly say what is not built
   yet (sign in, the phone and desktop apps), and its names are held to
   the board by a test. Dropping it makes the page shorter and loses
   that.

## 7. Not verified

- The running pilot. Every "live" above is the state of `origin/main` at
  `5d2d2c0`, not of the deployed app. LLS-169 deployed with five videos;
  main holds six video blocks.
- Three research pages could not be read (Khan Academy, Duolingo,
  Execute Program), and CSS for JavaScript Developers only in part, so
  the table rests on five pages. No "indie" claim was checked beyond the
  pages themselves.
- Whether any way of signing in works on the pilot. The registrar page
  also offers other ways to sign in; this draft keeps the current page's
  statement that sign in is closed, and names only LLS-75 (mail).
- Whether learner notes sync to the server. A notes sync provider exists
  in `apps/web/src/notes-sync`, while LLS-2 (server sync of desk notes,
  bookmarks and reminders) is to do. The page says only "kept on this
  device".
- What the TA panel in Notes does; it is left off the feature list.
- Whether jsdom in this repo implements `<dialog>.showModal()`, and that
  `::backdrop` takes the `color-mix` of a token in every target browser.
  context7 was not queried; the builder checks both.
- The exact key of `useWindows().roadmaps`, and that `/notes` opens the
  Notes window (it is in `apps/web/src/routePaths.ts`; the window was
  not opened).
- The content of the LLS-163 lane (4.5).
- Whether an episode title or lesson from the catalogue could itself
  hold a forbidden word such as a month name; the unit test uses its own
  small catalogue, so it would not catch one.

## Founder rulings, 2026-12-22 22:15

1. The pop up's main button opens the first lesson; "See what is inside"
   opens the product page.
2. The curriculum shows both courses, MATH 101 first; no catalogue change
   in this ticket (Essential Maths and Stats stays, decision-24 is the
   curriculum session's).
3. "What is coming" stays as a short fifth section.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Closed 2026-12-24 by the platform session on the standing founder word to merge when green and deploy. Merged as 5c040aa (PR #195, head 832ad76, hosted ci.yml 51365060487 green on that head); on the pilot since the f1f1480 deploy, smoke 5 of 5, and the served bundle holds the Start here pop up. DoD 5 is NOT checked: no Cursor pass (weekly quota out); the cross family review ran on Gemini and DeepSeek. DoD 6 does not apply.
<!-- SECTION:NOTES:END -->
