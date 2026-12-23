# The product page in the Pizza Center

Spec for LLS-162, 2026-12-22, drafted by Fable and approved by the founder
before the build (decision-46). The Pizza Center window shows this page; the
campus shows a first visitor a note that points to it. The founder rulings
of 2026-12-22 are settled and listed at the end.

## Part A: the page words

The one picture: a pizza shop shows you everything at the counter. What is
ready sits behind the glass, the menu board says what is coming, and a
comment card waits by the till. Each section is one of those real things.
Words in {braces} are filled in by the app at run time, never typed.

### A0. The note a first time visitor sees on the campus

> New here? Start at the Pizza Center. It is our shop window: what this
> place is, what is ready today and what is still in the oven.
>
> [Take me there] [Not now]

### A1. What Le Last Slice is

Shown: the avatar, then the heading "Le Last Slice".

> A university in one app, where every hard idea is served the way a pizza
> shop serves anything: by the slice.
>
> A big pizza chain runs on more maths than most lecture halls teach. The
> app that says "you liked the Margherita, try the Loaded" is comparing two
> lists of numbers. The basket that offers garlic bread after you add a
> pizza is multiplying chances. We teach each idea from the spot in the
> business where it really happens, so you have a picture to hang it on
> long after the formula has gone cold.
>
> You are early. This is the pilot, and friends are the first through the
> door.
>
> **One thing before you look around: you cannot sign in yet.** Signing in
> sends a link by mail, and the shop has no real mail yet. Everything on
> this page opens without an account.

The first paragraph is also the Pizza Center's blurb (see B2, item 2).

### A2. What a learner gets today

Heading: "On the counter today"

> Every episode is one story from the pizza business and the one idea that
> story runs on. You get it six ways, because nobody remembers a thing from
> a single bite. Each picture below is the real page. Press it and you are
> in {course title}.

Seven cards, in this order. Each has the name, one line, a real screenshot
and a link. The six names come from the app's own page list.

| Card | Line | Link text |
| --- | --- | --- |
| Lecture | The story, on video where the episode has one, then the maths it was hiding, with drawn figures. | Open the Lecture |
| Practice | Questions you answer and check on the spot, before the idea slips. | Open the Practice |
| Cheat sheet | One page that holds the whole episode. It prints. | Open the Cheat sheet |
| Flash cards | A deck to flip through, so you pull the idea out of your own head. | Open the Flash cards |
| Formulas | Each formula written beside the code that computes it. | Open the Formulas |
| Takeaways | The few lines worth carrying out of the door. | Open the Takeaways |
| Season test | When a season ends, one test across all its episodes, to find out what stuck. | Open the test |

Directly under the six episode cards, before the Season test card: "These six
are from "{episode title}"." (straight quote marks round the title).
Screenshot alt text: "The {page name} page of {episode title}, as it looks
in the app." For the test: "The practice test of {season title}, as it
looks in the app."

### A3. What is live

Heading: "Out of the oven"

> {course title} has {n} episodes out of the oven, in {s} season, each with
> its {p} pages and a practice test for the season.
>
> Counted from the menu just now, not typed by hand. More are baking.
>
> [Go to {course title}]

"episode" and "season" take an "s" when the number is not 1. While the
catalogue loads: "Counting the menu..." If it fails: "The menu would not
load, so there is no count to show. Try again in a moment." If the course
is missing: "That course is not on the menu right now."

### A4. Where it is going

Heading: "Where the shop is going"

> A chain opens one shop, gets it right, then opens the next. Same plan
> here, in this order. No dates: a pizza is done when it is done.

1. **MATH 101 complete and a pilot launch.** The whole course, with its
   course card, practice tests and drawn figures, then a pilot for friends
   and the pilot group. You are standing in it.
2. **A 12 course path.** Twelve courses in a row, walked
   first by the founder, with programs, paths and features that help you
   remember.
3. **The whole catalogue on the campus.** Every course gets its building
   here, and a drafting studio writes them.
4. **The app on every device.** Phones and desktop beside the web. It is
   built alongside the two before it, not after them.
5. **Public launch.** The doors open to everyone.
6. **Shared classes and payments.** Classes you take with other people,
   and a way to pay.

Each bold name is the start of the board's title without the M and number
(M2 drops "for the founder", founder ruling 2026-12-22); each line restates
the board's description. The board gives M5 and M6 a name only,
so lines 5 and 6 restate the name.

### A5. Tell us what you think

Heading: "Tell us what you think"

> Every shop keeps a comment card by the till, and the good ones read them.
> This is ours. Tell us what confused you, what broke, what you liked and
> what you would send back to the kitchen.
>
> [Write to the kitchen]
>
> It opens your own mail app. Nothing is sent from this page and you need
> no account. Or just tell the person who sent you the link.

Mail subject: "Le Last Slice pilot feedback". In a build with no address
set (never the pilot): "The comment card is not set up in this build."

## Part B: the build spec

All paths are under `/Users/luceferin/dev/lelastslice`. Work in the ticket's
lane, test first, each test seen failing before its code.

### B1. How things worked before (measured on main, 2026-12-22)

- A place opens at `/place/<id>`. `apps/web/src/routePaths.ts` builds the
  address from `PLACES` in `apps/web/src/iso/placeSpecs.ts`; the Pizza
  Center's id is `pizza`. `apps/web/src/windows/PlaceWindow.tsx` draws the
  window: "Coming soon" and the blurb, with one special case (meditation).
- `apps/web/e2e/places.spec.ts` and `apps/web/e2e/routes-list.ts` both wait
  for `p.blurb` inside every place window. The axe scan in
  `apps/web/e2e/accessibility.spec.ts` visits every entry of `SCANNED`.
- The catalogue is fetched once in `apps/web/src/CampusPage.tsx` and reaches
  windows as `useWindows().catalogue` (null until ready). Types and
  `hasEpisodes` are in `apps/web/src/catalogue.ts`.
- The six pages are `PAGES` in `apps/web/src/episode/pageList.ts`.
- Tokens: `apps/web/src/design/tokens.css`; sketch parts (`Button`,
  `Paper`, `Highlight`) in `apps/web/src/design/index.ts`.
- Brand: `brand/avatar.svg`. The web image copies only `apps/web` and
  `packages/course-format`, so nothing may import from `brand/`.
- The web app reads no env value today, and no non test file in
  `apps/web/src` holds a mail address.
- Browser tests: `apps/web/e2e`; `fixtures.ts` gives `test` (stubbed API),
  `serveRealCourses` and `win`; `axe.ts` gives `expectNoSeriousViolations`.

### B2. Files added or changed

1. Add `apps/web/src/product/ProductPage.tsx`: the five sections A1 to A5
   as `<section>` elements, each with an `<h3 className="win-heading">`,
   one column, readable at 390 px and in the default 560 px window.
2. Change `placeSpecs.ts`: the `pizza` blurb becomes the first paragraph
   of A1. Change `PlaceWindow.tsx`: for `pizza`, return
   `<div className="place-win"><ProductPage /></div>`; `ProductPage` shows
   `place.blurb` as its first `<p>`, so the existing place tests still pass
   untouched.
3. Add `apps/web/src/product/live.ts`: `FEATURED_COURSE = 'math-101'` and
   `liveCount(catalogue)`, which finds that course in any school and
   returns its school slug, title, season count (seasons with an episode),
   episode count, and the first published season and episode (slug and
   title); null when absent. Every link and count in A2 and A3 comes from
   it; `PAGES.length` gives {p}.
4. Add `apps/web/src/product/milestones.ts`: six `{ id, name, line }`
   entries, the words of A4.
5. Add `apps/web/src/product/feedback.ts`: `feedbackAddress()` returns the
   trimmed `import.meta.env.VITE_FEEDBACK_ADDRESS` or null;
   `feedbackHref(address)` returns `mailto:` plus the address plus the
   encoded subject. No other file reads the value.
6. No build guard (founder ruling 2026-12-22: the address check sits at
   the demo switch, never in the build, so a content deploy never waits on
   a mail address). An empty value builds and the page shows the "not set
   up" line of A5. The check belongs to the Funnel on and off script (its
   own ticket, handover item 3): it refuses to open the demo link while the
   served `/place/pizza` page has no `mailto:` link. Add
   `/product\.css/` to `test.css.include` in `apps/web/vite.config.ts`.
7. Change `deploy/web.Dockerfile`: `ARG VITE_FEEDBACK_ADDRESS` followed by
   a matching `ENV`, before the build line. Change
   `.github/workflows/cd.yml`, the "Build the web image" step: `build-args`
   with `VITE_FEEDBACK_ADDRESS=${{ vars.FEEDBACK_ADDRESS }}` (empty while
   the variable is unset). The address is a GitHub repository variable, set
   by Claude once the founder names it. Run `bash deploy/cd-workflow.test.sh`.
8. Add `apps/web/src/product/avatar.svg`, a byte copy of `brand/avatar.svg`,
   shown with `alt=""`.
9. Add `apps/web/src/product/product.css`: tokens only, no colour literal.
10. Add `apps/web/src/FirstVisitNote.tsx` and render it in `LiveBody`
    (`CampusPage.tsx`) above the campus when the catalogue is ready. It is
    a `Paper` with the words of A0, a link to `/place/pizza` and a "Not
    now" button, in a `<aside aria-label="Welcome">`. It shows while
    `safeLocalStorage().getItem('lls.welcome.v1')` is null. "Not now", and
    any render of `ProductPage`, set the key to `seen`. Never on `/demo`.
11. Change `apps/web/e2e/fixtures.ts`: the `page` fixture adds an init
    script that sets `lls.welcome.v1` to `seen`, unless the new option
    fixture `firstVisit` is true (default false). Existing specs then see
    the campus exactly as before.
12. Add `docs/specs/product-page.md`: this spec, moved in at the close.

### B3. Screenshots of the real pages

Real shots, captured by script, committed beside the page.

- Add `apps/web/e2e/product-shots.spec.ts`, skipped unless
  `PRODUCT_SHOTS=1`. At 1280 by 800, with `serveRealCourses`, it takes the
  first published episode of `math-101` whose `lecture.json` has a `video`
  block (today `vectors`; the spec fails if none has one), opens each
  of the six page addresses and the first season's test address, waits for
  the same `ready` locator `routes-list.ts` uses, and saves a screenshot of
  the window (`win(...)`) to
  `apps/web/src/product/shots/<page>.png` and `test.png`.
- Run: `PRODUCT_SHOTS=1 pnpm --filter @lelastslice/web test:e2e
  product-shots`. Rerun whenever an episode page changes its look.
- Add `apps/web/src/product/shots.ts`: `import.meta.glob('./shots/*.png',
  { eager: true, import: 'default' })`, keyed by page id. Each `<img>` has
  `loading="lazy"`, width, height and the alt text of A2, inside the link.

### B4. Failing tests to write first

Unit (vitest, beside each file):

1. `live.test.ts`: counts and first episode from a small catalogue; null
   when the course is absent; a season with no episode is not counted.
2. `ProductPage.test.tsx`: five headings in order; six cards named from
   `PAGES` plus the test card; every card link starts with
   `/course/<school>/math-101/`; adding an episode to the catalogue changes
   the number shown (the count is not typed); loading, failed and missing
   states show their A3 lines; the rendered text has no year, month name,
   quarter or dash glyph; the sign in sentence of A1 is present.
3. `milestones.test.ts`: reads `backlog/milestones/*.md` with `node:fs`;
   six entries, ids m-1 to m-6 in order, each `name` a prefix of the board
   title without its leading M and number (M2 is shorter by founder ruling).
4. `feedback.test.ts`: with `vi.stubEnv`, a set value gives a `mailto:`
   href with the subject; empty and blank give null and the page shows the
   "not set up" line and no link. A scan of every non test file under
   `apps/web/src`, plus `apps/web/index.html`, walked from disk with
   `node:fs` (Vite stubs CSS outside `css.include`, so a glob would miss it),
   finds no mail address (`/[\w.+-]+@[\w-]+\.[a-z]{2,}/i`).
5. `feedback.test.ts` also: a blank value (spaces only) gives null, the
   same as empty.
6. `shots.test.ts`: one shot for every `PAGES` entry and for `test`; the
   avatar copy equals `brand/avatar.svg` byte for byte.
7. `product.css` holds no `#` colour, `rgb(` or `hsl(` (read with `?raw`).
8. `CampusPage.test.tsx`: the note shows on a first visit, not once the key
   is set, and "Not now" sets the key.

Browser (`apps/web/e2e/product-page.spec.ts`), at 1280 by 800 and 390 by
844:

1. `/place/pizza` opens the "Pizza Center" window with the five headings;
   at 390 the window is 390 wide and the page does not scroll sideways.
2. The Lecture card link opens the Lecture window of the first episode; the
   test card link opens the season test.
3. The count shown equals the count in `realCatalogue()`.
4. With `firstVisit: true`, `/` shows the note; "Take me there" lands on
   `/place/pizza`; after a reload of `/` the note is gone.
5. `expectNoSeriousViolations` is clean on the page, and on `/` with the
   note showing.
6. With `SHOTS_DIR` set, save `product-page-390.png` and
   `product-page-1280.png` (window maximised, full page) for the founder,
   and `note-390.png` and `note-1280.png`, `/` with the first visit note
   showing.

Negative controls, each seen failing then restored: type the count as a
literal; rename a milestone; put a sample address in a source file; set
the address to blanks and see a link shown; delete one shot; put "2027" in a line.

### B5. Back to the acceptance criteria

| Criterion | Met by |
| --- | --- |
| #1 lives in the Pizza Center, first visitor pointed to it | B2 items 2, 10, 11; unit 8; browser 1, 4 |
| #2 five sections, counts from the catalogue, no date | B2 items 1, 3, 4, 5; B3; unit 1 to 7; browser 2, 3 |
| #3 Playwright at 390 and 1280, axe clean, shots | browser 1 to 6; the pizza entry already in `SCANNED` |

Out of scope, for LLS-163 (the polish ticket): the wording of the sign in
prompt itself, a hero picture, and one illustration per section.

## Settled by the founder, 2026-12-22

- Words approved with the lead's three fixes.
- "Live" counts MATH 101 alone, so the page never advertises a sample.
- Milestone 2 is shown as "A 12 course path".
- The page is built now with the feedback address empty outside the pilot;
  the address check sits at the demo switch, never in the build (B2 item 6).

## As built, where the build had to choose

- The catalogue state: the windows gave a null catalogue for both "still
  loading" and "failed", so `WindowsProvider` takes `catalogueFailed` and
  `useWindows()` returns it. The A3 failure line needs it.
- `liveCount` returns null for a course with no published episode, as for an
  absent course: the page then says the course is not on the menu.
- The first visit note also stays away from `/place/pizza`, the page it
  points to.
- Every shot is the Episode window at 1280 by 800, 794 by 669 pixels;
  `SHOT_SIZE` in `shots.ts` gives the cards that size, and `shots.test.ts`
  reads each file's own size.
- The note returns null whenever the key is set, as well as after "Not now"
  and "Take me there", so a page opened from its building keeps it away.
  "Not now" moves focus to the campus map: the map `svg` takes
  `tabindex="-1"` only then and gives it up on blur, so a press on the map
  never keeps focus and Escape in a window still hands focus back to the
  building. The key is `WELCOME_KEY` in
  `product/welcome.ts`, read by the note, the page, the tests and the
  browser fixtures.
- The page body is held to `--measure` (46rem, in `tokens.css`) and centred
  with `margin-inline: auto`, so lines stop growing in a maximised window.
- The note stands at the foot of the map, above the tray of minimised
  windows by `--tray-height` (`tokens.css`, at least one tap, 44 px,
  so a chip of the tray fits in it), so it covers neither the
  toolbar and breadcrumb at the top nor the tray chips; the browser suite
  checks both at 390 and 1280, and the tray at 640.
- The capture asserts that its episode is the first episode of the first
  published season, which is what the caption says.
- The two sentences of the A2 intro that name the pictures and the course
  show only when the count exists.
- The stack and preview suites also set the key (`welcomeSeen` and `device`
  in `e2e-stack/helpers.ts`; a `beforeEach` in the preview spec).
- Founder ruling 2026-12-22: the A3 count line reads "{course title} has {n}
  episodes ...", with no second colon.
- The season test card's shot and link need the test route served in the
  browser suite, so the specs also call `serveTests`.
