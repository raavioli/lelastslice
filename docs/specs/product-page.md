# The product page in the Pizza Center

Built in LLS-176. Drafted by Fable for the founder (decision-46), from the
code of `origin/main` at `5d2d2c0`, and approved before the build. It
replaces the spec of LLS-162. The Pizza Center window shows the page, and
the campus shows a first visitor the Start here pop up. Where the build had
to choose, the last section says how.

LLS-180 changed the page: a short first screen, the whole planned university
as course tiles, and far less prose. Sections 2.1 to 2.5, 3 (the pop up,
unchanged by LLS-180), 4.1 to 4.4, 5, 6 (with the two founder rulings of
2026-12-25) and 8 describe the page as it is built now. Sections 0, 1, 2.2,
4.5 and 7 are the history of the draft and are kept as written.

## 0. Why the current page fails

The founder's words: the content "does not make any sense... we need to
list down what the product is all about", the features, the curriculum,
and a pop up saying start here.

Measured on `origin/main`, `apps/web/src/product/ProductPage.tsx`:

| Problem | Where |
| --- | --- |
| The page explains a metaphor before the product. Four of its five headings were shop metaphors ("Le Last Slice" and "Tell us what you think" were the only plain ones). Only those two say what they hold. | every `win-heading` |
| No sentence says who the product is for or what subject it teaches. "Maths" appears, "AI" never does. | section 1 |
| The features are seven cards for the pages of one episode. The campus, the windows, the Roadmap, notes and bookmarks are not listed at all. | `cards()` |
| The curriculum is one sentence with two counts. No episode is named, no school, no season. | the third section |
| There is no first action. The one button, "Go to MATH 101", sits in section 3 of 5. | `pp-go` |
| The old first visit note (a file in `apps/web/src`, now deleted) sends a newcomer to this page, not to a lesson. | "Take me there" |

## 1. Research

Seven pages were fetched on 2026-12-22 through the web fetch agent; five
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

| # | Heading (`h3.win-heading`) | Id | Holds | Word budget |
| --- | --- | --- | --- | --- |
| 1 | Le Last Slice | `pp-what` | the lead, how it teaches, two count lines, the Start button, a note | 65 |
| 2 | The university | `pp-plan` | a legend, eight school blocks, a tile for each planned or live course | 160, course lists left out |
| 3 | Inside every lesson | `pp-get` | the six pages of an episode as small pictures, one Also line | 100 |
| 4 | How to start | `pp-start` | three steps, the Start button again, the sign in status | 70 |
| 5 | What is coming | `pp-coming` | the six milestones, in plain words | 110 |
| 6 | Tell us what you think | `pp-card` | the comment card, kept | 50 |

Budgets count the words of a section's text in the unit test fixture,
headings and derived numbers included. Measured on the real page at 1280 by
800 and at 390 by 844 (visible text, schools folded as they start): 537
words in all, against 951 before LLS-180.

### 2.2 What exists today (the feature list claims only this)

Measured on `origin/main` at `5d2d2c0`. "Live" means built and merged; it
was not checked against the running pilot.

| Feature | State | Evidence |
| --- | --- | --- |
| Campus map, schools on one campus | live | `docs/architecture.md`, "Front end" |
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
[Square brackets] are buttons or links. The test over every text the page
can show forbids a year, a month name, a quarter, a dash glyph and a hyphen
between letters. The month May is the capitalised word only, so "Names may
change" passes.

#### Section 1: Le Last Slice

> **Learn how AI works, one pizza shop story at a time.**
>
> Each lesson shows one idea at work in a pizza chain, then writes it out,
> then lets you practise.
>
> Open now: {c} courses, {e} episodes.
> The plan: {n} courses in {s} schools.
>
> [Start the first lesson]
>
> An early pilot, open to friends first. No account needed.

Notes for the builder:

- The avatar is 3.5rem and sits on the heading's row (`div.pp-title`). The
  lead is `p.pp-lead` in the display font and the how line is `p.pp-how`.
  The lead text is the Pizza Center's `blurb` in `iso/placeSpecs.ts`, read
  from there and never typed again, so the place window and this page say
  the same line.
- {c} and {e} count the live tiles of `planView` (2.5) and their episodes:
  a course counts as open only when it has an episode to open, the same
  rule as the tiles. {n} and {s} come from `PLAN` (2.5). The two lines are
  a `ul.pp-counts`, one `li` each. Singular forms
  use `plural`.
- The place blurb, the "It is for anyone" paragraph and the "ways to study"
  count are gone from the page.
- While the catalogue loads or has failed, the counts and the button are
  replaced by the status lines: "Loading the courses...", "The courses
  would not load. Try again in a moment.", "The first lesson is not
  available right now."
- At every width the lead, the how line, both counts and the whole Start
  button sit inside the window body before any scroll.

#### Section 2: The university

> Live, Being written, Planned (a legend of three marks)
>
> Planned means not written yet. Names may change before a course opens.
>
> **{School title}**
>
> {What it is for, first letter raised}
>
> [strip of marks] {School} courses: {n} live, {n} being written, {n} planned
>
> > {code} {title} {Live, Being written or Planned}
> > {n episodes live, or x of y episodes live}

Notes for the builder:

- See section 2.5 for the data and the join. One `section.pp-school` per
  school with an `h4` outside the `summary`, a `details` whose `summary`
  holds the strip of marks (`aria-hidden`) and the counts line, and a
  `ul.pp-tiles` of tiles. A zero count is left out of the line.
- A school starts open only when it has a live course. Today that is
  Mathematics alone.
- A live tile's title is a link to the course Roadmap,
  `/course/{school}/{slug}`. A Being written or Planned tile is plain
  text: no `a`, no `href`, no `tabindex`, no `role`, no pointer cursor and
  no hover lift. The tile
  carries its state word, so state is never colour alone.
- Marks: live is a filled square with a solid border, being written is
  half filled with a solid border, planned is empty with a dashed border.
- A live course that the plan does not list (today Essential Maths and
  Stats) is a live tile with no code, last in the school whose title
  matches its catalogue school, else a block of its own after the eight
  (founder ruling 2 of the first spec, section 6). The Sample is never
  shown.
- While the catalogue loads or has failed the section holds only the status
  line. The season and episode lists left the page; the Roadmap holds them.
- No date, month, quarter or "soon" appears: a planned course says
  "Planned" and nothing about when.

#### Section 3: Inside every lesson

> A lesson is one episode. Each comes as {p} pages.
>
> Six items, each a picture of the real page of "{first episode title}"
> that links to it, the page name, and one short line:
>
> - **Lecture.** The story, then the maths, with figures.
> - **Practice.** Questions, each checked as you answer.
> - **Cheat sheet.** The whole lesson in short, ready to print.
> - **Flash cards.** Cards to flip until you know them.
> - **Formulas.** Each formula beside the code for it.
> - **Takeaways.** The few lines to remember.
>
> Also: Season tests, The Roadmap, Notes and bookmarks, The campus.

Notes for the builder:

- The six names and targets come from `PAGES`; the lines are
  `EPISODE_LINES`, keyed by `PageId`, each at most 8 words. Each picture
  is lazy, sized, with alt text "The {name} page of {title}, as it looks
  in the app."
- The Also line is one `p.pp-also` of four links with no picture: the test
  of the first season, the Roadmap, `/notes`, and `/`. The `AROUND` items
  keep only `id`, `name` and `to`: their line, link text, shot and alt
  text were dropped, since nothing outside `src/product` read them.
- The Live tag on each card and the two sub headings are gone. The test,
  Roadmap and campus shots are no longer shown (their files stay).

#### Section 4: How to start

> 1. Press Start. It opens the first lesson, "{first episode title}".
> 2. Watch or read the Lecture, then try the Practice tab beside it.
> 3. When you have done a season, take its test.
>
> [Start the first lesson]
>
> **You do not need an account.** Sign in is closed during the pilot, so
> the app does not save your progress yet.

The note is `p.pp-sign-in`, at most 25 words.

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
the board. Unchanged by LLS-180.

#### Section 6: Tell us what you think

> This is a pilot, so your comments decide what gets fixed first. Every
> pizza shop keeps a comment card by the till; this is ours.
>
> [Write to the kitchen]
>
> It opens your own mail app. Nothing is sent from this page.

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

- A course with no stops (no season with a stop) is dropped. A course
  whose stops are all still to come stays in the result with `live` 0;
  `planView` and the hero then treat it as not open. A
  course in `NOT_ADVERTISED` is dropped, and a school left with no
  course is dropped (founder ruling of LLS-162: the page never
  advertises a sample).
- Each course uses its roadmap from `useWindows().roadmaps` when it has
  arrived, else `roadmapOf(course)` from `apps/web/src/roadmap.ts`. Read
  `allCourses` in `apps/web/src/windows/courses.ts` for how the
  `roadmaps` record is keyed (by `c.id`), and use the same key.
- A stop is live when its `episode` is not null; `to` is then
  `/course/{school}/{course}/{episode}/lecture`, else null.
- `courses` counts the advertised courses and `episodes` the live stops
  across them. The page does not read `courses` for its hero: the hero
  counts only courses with at least one live stop (`live` above 0), the
  same rule as the tiles. No number on the page is typed.
- The page no longer lists seasons or stops. `planView` (2.5) uses each
  course's `to`, `live` and `total`; the Roadmap behind a live tile holds
  the seasons and episodes.

### 2.5 The plan and the university rule

`apps/web/src/product/plan.ts` holds `PLAN`: the 8 schools and 67 courses
of `courses/ai-engineering/docs/outline.md` ("The schools" and "The
courses"), copied once, courses in ascending code order, code and title
only. `STARTED` is a typed list of codes being written with no published
episode; it is empty today. `plan.test.ts` parses the outline and fails on
any drift, checks every `course.json` title that carries a code against
`PLAN`, and checks that every `STARTED` code is in `PLAN`.

`apps/web/src/product/planView.ts` is a pure function,
`planView(PLAN, STARTED, curriculum)`, that returns the school blocks with
each tile's state:

- A catalogue course whose title starts with a code and a colon
  (`/^([A-Z]+ \d{3}): /`) is that plan course.
- Live is a course with at least one episode a visitor can open. Live wins
  over started. A started code with nothing to open is Being written. Every
  other course is Planned.
- A live course outside the plan goes last in the school with the same
  title, else in a block of its own after the eight.
- `curriculum.ts` keeps its behaviour; only its header comment changed.
  The Sample never reaches the view.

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
| Focus | On open, focus goes to the primary button. On Close or Escape, focus goes to the campus map, with the `tabindex` hand over the note has today. After an action, the window that opens takes focus, as windows do. The map shows no outline while it holds this parked focus: it is a parking place and not a keyboard stop, and the buttons inside it keep their ring. |
| Name and colour | The dialog is named by its heading and described by its intro paragraph (`aria-describedby`). The plain link takes the ink colour through `.start-here-actions a:not(.sketch-button)`, so the primary button keeps the paper colour of `.sketch-button-primary` on tomato (a rule on every link would win by specificity and fail the contrast of 4.5 to 1). |

The pop up shows on a first visit to the bare campus, with no window
open: a window restored from storage keeps it away.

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

Replace, not merge. The old note component is deleted and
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
| 2 | `apps/web/src/product/features.ts` | new: `EPISODE_LINES: Record<PageId, string>`, one line of at most 8 words per page, and `AROUND: { id, name, to(live) }[]`, the four items of the Also line; the words of section 3 of 2.3 |
| 3 | `apps/web/src/product/live.ts` | `firstEpisode` gains `lesson`; add `startPath(live): string`, the one place the Start address is built |
| 4 | `apps/web/src/product/ProductPage.tsx` | the six sections of 2.1; reads `catalogue`, `catalogueFailed` and `roadmaps` from `useWindows()`; still sets the welcome key on render |
| 5 | `apps/web/src/product/milestones.ts` | the lines of section 5; names unchanged |
| 6 | `apps/web/src/product/welcome.ts` | `WELCOME_KEY = 'lls.welcome.v2'` |
| 7 | `apps/web/src/product/product.css` | see 4.2; the old note rules go, `.start-here` rules come |
| 8 | `apps/web/src/product/shots.ts`, `apps/web/e2e/product-shots.spec.ts` | two more shots, `roadmap.png` (the Roadmap window of MATH 101, the only window open) and `campus.png` (`/` with the pop up closed and no window open), same size rule; the capture clears the saved windows before each, since a load reopens them, and serves them the catalogue without the sample, failing if the page says "sample" |
| 9 | `apps/web/src/StartHere.tsx` | new, section 3; takes a `live` prop, a `Live` or null |
| 10 | the old note component and its test | deleted; the two tests move to `StartHere.test.tsx` |
| 11 | `apps/web/src/CampusPage.tsx` | `<StartHere live={liveCount(load.catalogue)} />` in place of the note |
| 12 | `apps/web/src/iso/placeSpecs.ts` | not changed by LLS-180: the `pizza` blurb stays on the place card and the page no longer shows it (rewording it is a separate, small change) |
| 13 | `apps/web/e2e/product-page.spec.ts` | section 4.3 |
| 14 | `docs/specs/product-page.md` | this spec, moved in at the close |
| 15 | `apps/web/src/product/plan.ts`, `planView.ts` | new, section 2.5, with `plan.test.ts` and `planView.test.ts` |

`feedback.ts`, `deploy/` and the workflows do not change.

### 4.2 Components and tokens

- `StartHere` is a native `<dialog>` opened with `showModal()` in an
  effect, named by its heading (`aria-labelledby`) and described by its
  intro paragraph (`aria-describedby`). Its `cancel` event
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
  reuses `.pp-go`; course tiles use `.pp-tile` and lesson pictures use
  `.pp-lessons` and `.pp-shot`. A school's summary keeps the native
  disclosure triangle: the inner `span.pp-summary` is inline and only the
  strip of marks is an inline flex box, so the text follows the triangle on
  line one.
- Layout by container, not by viewport, because the page lives in a
  window that is 560 px wide by default even on a 1280 px screen:
  `.product-page { container-type: inline-size }`, one column by
  default; at 480 px and up the count lines sit on one row, the tiles run
  in two columns and the lesson pictures in three; at 720 px and up the
  tiles run in three. The lesson pictures are two columns under 480 px.
  `max-width` stays `var(--measure)` in every case (section 8, item 2).
- Tokens only, from `apps/web/src/design/tokens.css`; the CSS test
  forbids `#`, `rgb(` and `hsl(`:

| Use | Token |
| --- | --- |
| page and card ground | `--paper`, `--paper-light` |
| text, soft text | `--ink`, `--ink-soft` |
| Start button ground | `--dough`; primary in the pop up through `sketch-button-primary` |
| "Live" tag | `--basil-tint` ground, `--ink` text |
| "Being written" tag | `--dough-tint` ground, `--ink` text |
| "Planned" tag | `--paper-light` ground, `--ink` text, dashed `--stroke` |
| the sign in box | `--dough-tint` ground, `--ink` text, dashed `--stroke` |
| backdrop of the pop up | `color-mix(in srgb, var(--ink) 40%, transparent)` on `::backdrop` |
| borders, radius, shadow | `--stroke`, `--radius-sm`, `--radius-md`, `--shadow-paper`, `--shadow-lift` |
| spacing | `--space-1` to `--space-5` |
| type | `--font-display` for headings and buttons, `--font-body` elsewhere |
| focus | `--focus-ring` on every link, button and `<summary>` |

A tag never carries meaning by colour alone: it always holds the word
"Live", "Being written" or "Planned". Every link, button and `<summary>`
keeps the 32 px minimum height the page has today.

### 4.3 Tests to write first

Unit (vitest, beside each file):

1. `curriculum.test.ts`: the sample course and its school are dropped; a
   roadmap with stops to come gives `live` less than `total`; without a
   roadmap the catalogue's own episodes are the stops; a live stop has a
   lecture address and a stop to come has `to: null`; the totals add up.
2. `live.test.ts`: `firstEpisode.lesson` is read; `startPath` gives the
   lecture address of the first episode.
3. `ProductPage.test.tsx`: six headings in order; the lead and the how
   line; both Start links go to `startPath`; the two count lines, the open
   one counting only courses with an episode to open; the university with
   eight schools, 67 tiles and the extras, a planned tile with no link,
   tabindex or role, the MATH 101 tile linked to its Roadmap, and only a
   school with a live course starting open; the six lesson pictures from
   `PAGES` with lines of at most 8 words and the Also line; word budgets
   per section; the sample course is absent; the loading, failed and
   missing lines, once in the hero; the comment card with and without an
   address; the "no year, month, quarter, soon, dash or hyphen" test over
   every plan title and purpose, the state words and the pop up; the
   welcome key is set on render.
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
   at 390 the window is 390 wide; nothing scrolls sideways, also with
   every school opened; the first screen holds the hero; every school
   summary keeps its triangle, strip and first words on one line; the page
   is at most 4000 px tall.
2. The Start link opens the Lecture window of the first episode.
3. The open counts equal `realCatalogue()`, sample left out; the plan
   tiles number 67 plus the extras; the MATH 101 tile opens its Roadmap;
   Tab through the whole open university never lands in a planned tile.
4. With `firstVisit: true`, `/` shows the pop up with focus on the
   primary button and the campus behind it inert; the primary action
   lands on the first lecture; after a reload of `/` it is gone.
5. With `firstVisit: true`: Escape closes it, focus is on the campus
   map, and a reload shows no pop up. A second Escape then closes
   nothing by mistake.
6. With `firstVisit: true`, a lecture address and `/demo` show no pop up.
7. At 390 the pop up fits inside the viewport and all three controls are
   visible without scrolling.
8. `expectNoSeriousViolations` on the page, also with every school
   opened, and on `/` with the pop up open.

Negative controls, each seen failing and then restored: type a count as a
literal; add `sample` to the list by emptying `NOT_ADVERTISED`; give a
planned tile a link or a tabindex; make Escape skip the key; show the pop
up at a lecture address; put a hex colour in `product.css`; put the word
"soon" or a month name in a line.

LLS-180 tests, each seen failing first and each with a negative control
(`node ../../.github/scripts/rule-control.mjs`, tag `// rule: <name>`):

- `plan.test.ts`: `PLAN` equals the outline (`plan-equals-outline`), titles
  match `course.json` (`plan-title-matches-course-json`), and
  `startedNotInPlan` reports a `STARTED` code that `PLAN` lacks, proved on a
  list that holds one (`started-codes-in-plan`).
- `planView.test.ts`: live links its Roadmap with counts
  (`plan-live-links-roadmap`), started comes from the list
  (`plan-started-from-list`), live beats started (`plan-live-beats-started`),
  an extra course goes last (`plan-extra-last-in-school`), a course whose
  stops are all still to come is not live (`plan-zero-live-not-live`), the
  Sample is hidden.
- `ProductPage.test.tsx`: six headings (`heading-order`), the two counts
  derived (`hero-open-count-derived`, `hero-plan-count-derived`), a planned
  tile holds no link, tabindex or role, nor does its `li`
  (`planned-tile-not-pressable`, `planned-tile-li-not-pressable`), only
  a live school starts open (`school-open-only-with-live`), the strip names
  being written (`summary-names-being-written`), the word budgets of 2.1
  (`section-word-budget`), each lesson line at most 8 words
  (`lesson-line-eight-words`), the sign in note
  (`sign-in-note-words`), and no forbidden text over every `PLAN` title.
- `product.test.ts`: avatar 3.5rem, tile and picture columns by container,
  mark styles, no pointer cursor on a tile, the summary keeps its triangle
  (`summary-keeps-triangle`) and its text wraps after it
  (`summary-text-wraps-after-triangle`).
- Browser: the six headings and no sideways scroll, also with every school
  open; every school summary keeps its triangle on the first line, with
  the strip and the first words beside it and the marker kept
  (`summary-triangle-on-first-line`, `summary-text-on-first-line`,
  `summary-keeps-marker`); the first screen inside the window body
  (`first-screen-holds-the-hero`); the page at most 4000 px
  (`page-height-at-most-4000`); the open counts equal the catalogue, the
  plan tiles number 67 plus the extras, the MATH 101 tile opens its
  Roadmap, and Tab never lands in a planned tile; axe with every school
  open; a founder shot with Mathematics and Machine Learning open.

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

The page is one column inside its window. At 1280 the window body is 528
px wide, so tiles run in two columns; the 390 sheet is 358 px, one column.
Shown at 390, schools folded as they start (Mathematics open):

```text
+------------------------------------+
| Pizza Center                   [x] |
+------------------------------------+
| [av] LE LAST SLICE                 |
| Learn how AI works, one pizza      |
| shop story at a time.              |
| Each lesson shows one idea...      |
| Open now: 2 courses, 9 episodes.   |
| The plan: 67 courses in 8 schools. |
| [ Start the first lesson ]         |
| An early pilot, open to friends... |
|                                    |
| THE UNIVERSITY                     |
| [#] Live [=] Being written [:] Pl. |
| Planned means not written yet...   |
| Mathematics                        |
| The maths every other school...    |
| [#........] Mathematics courses:   |
|   2 live, 8 planned                |
| MATH 101 Maths for AI...  [Live]   |
|   7 episodes live                  |
| MATH 201 Linear algebra [Planned]  |
| ...                                |
| Machine Learning                   |
| [:::::] Machine Learning courses:  |
|   5 planned                        |
| ... six more schools, folded       |
|                                    |
| INSIDE EVERY LESSON                |
| A lesson is one episode...         |
| [shot] [shot]   (two columns)      |
| Lecture  Practice                  |
| Also: Season tests, The Roadmap... |
|                                    |
| HOW TO START                       |
| 1. ... 3.  [ Start the first lesson ]
| You do not need an account...      |
|                                    |
| WHAT IS COMING   1. ... 6.         |
| TELL US WHAT YOU THINK             |
| [ Write to the kitchen ]           |
+------------------------------------+
```

Measured with the real courses (LLS-180): page height 2955 px at 1280 by
800 and 3543 px at 390 by 844, against 8466 and 7551 before. Three picture
columns at 480 px and up; three tile columns at 720 px and up.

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

The counts in the wireframe (2 courses, 9 episodes, 67 planned courses in 8
schools) are what the files give today, shown only to make the picture
concrete. The app counts them.

## 6. Settled by the founder

Three rulings of 2026-12-22, which decided the three questions the draft put.

1. The pop up's main button opens the first lesson; "See what is inside"
   opens the product page.
2. The curriculum shows both courses, MATH 101 first. There is no catalogue
   change in this ticket (Essential Maths and Stats stays; removing it is
   the curriculum session's, under decision-24).
3. "What is coming" stays as a short fifth section.

Two rulings of 2026-12-25, for LLS-180.

- **Tiles.** A tile shows the course code and title only. No kitchen
  picture line, no prerequisite and no topic text is copied from the
  outline: the 67 lines would run to about 680 words, more than the whole
  page, and the kitchen pictures are still to be drafted as stories the
  founder has not reviewed.
- **Live.** "Live" marks any course with an episode a visitor can open,
  with its episode count beside it. "Being written" marks a course in the
  works with nothing to open yet, from a short typed list (`STARTED`) that
  is empty today. Every other course is "Planned".

## 7. Not verified, before the build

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
- The content of the LLS-163 lane (4.5).
- Whether an episode title or lesson from the catalogue could itself
  hold a forbidden word such as a month name; the unit test uses its own
  small catalogue, so it would not catch one.

## 8. As built, where the build had to choose

1. jsdom 30.1.3 has no `showModal` or `close` on `<dialog>` (measured in
   `node_modules/jsdom`), so `src/test-setup.ts` adds a stub, and the
   browser suite proves the real ones.
2. `.product-page` keeps `max-width: var(--measure)` in every case. A
   container cannot restyle itself from its own query, and
   `src/product/product.test.ts` asserts that rule. `--measure` is 46rem,
   wider than the 720px breakpoint, so two columns still fit.
3. On a live tile the course title is the link, not the word "Live", so a
   screen reader hears the course name; the tag and the episode count
   follow in their own spans.
4. Escape is handled in the dialog's own keydown with `preventDefault()`,
   so `src/windows/WindowHost.tsx` (which returns on a prevented event)
   never acts on it. The cancel event does the same close as a second
   route.
5. The two new shots, the Roadmap and the campus, are clipped to
   `SHOT_SIZE` (794 by 669), so `shots.test.ts` keeps one size rule.
6. `math-101` has no `roadmap.json`, so its counts come from `roadmapOf`
   and its tile reads "7 episodes live"; `essential-maths` has one and
   reads "2 of 32 episodes live".
7. A course with no stops is dropped in `curriculum.ts` (section 2.4), so
   a course with nothing to list is neither shown nor counted.
8. The pop up's "keeps the key" check lives in `StartHere.test.tsx`. The
   browser test 4b also reads the key, but `ProductPage` sets the same key
   on render, so only the unit test proves the pop up itself keeps it.
9. LLS-180: a catalogue course outside the plan is placed by its catalogue
   school title, matched to a plan school title, as the spec says.
10. LLS-180: while the catalogue loads or has failed, the university shows
    the same status line the hero shows, so the line appears twice (the
    hero's own line is asserted once, within the hero). When the catalogue
    has arrived but the featured course is missing, the university still
    draws the plan, since it knows what is live.
11. LLS-180: the month test is case sensitive for May, because the note
    "Names may change before a course opens" uses the modal verb.
12. LLS-180: the browser first screen test's avatar control (7rem) stays
    green, since the Start button still fits; a taller how line breaks it.
