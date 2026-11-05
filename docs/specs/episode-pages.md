# Episode pages

Status: spec for slice 3 of `docs/architecture.md`, "Lecture, handout and
deck pages", 2026-11-05. The founder asked for it so that every new episode
can be reviewed in the app exactly as a learner sees it, with a preview of
every draft.

## Goal

Each episode has three pages, read from the server: the lecture, the
handout (shown as "Cheat sheet", the name the Course window already uses)
and the deck ("Flash cards"). Each page records its part of the learner's
progress through the synced progress store that exists today
(`docs/specs/synced-progress.md`).

## Pages, not windows

The campus opens everything else in floating windows: Registration, Notes,
Course and the places. The episode pages are full pages at their own
address instead, for four reasons.

1. The architecture asks for "plain web pages that work on a phone and a
   laptop". A lecture is long reading with two tracks side by side; a
   floating window starts at a fraction of the screen and has to be
   maximised first.
2. The handout must print to one sheet. A print of a page holds that page
   alone; a print of a window holds the campus around it unless every
   other layer is hidden for print.
3. A page has an address a learner can bookmark, share and open in a new
   tab, and the Tauri shells use the same router.
4. The deck takes Space, Enter and the arrow keys. In a window those keys
   compete with the window manager's own (Escape closes the front window,
   Alt with the arrows moves it).

What it costs: leaving the campus unmounts it, so coming back starts the
camera at the campus view. The windows themselves come back as they were,
because the window manager keeps its state in `localStorage`, and the
pages link back to the course address, which reopens the Course window.

## Routes

| Address | Page |
| --- | --- |
| `/course/:school/:course/:episode/lecture` | the lecture |
| `/course/:school/:course/:episode/handout` | the cheat sheet |
| `/course/:school/:course/:episode/deck` | the flash cards |

They sit under the Course window's own address,
`/course/:school/:course`, so the course link is the address with the last
two parts removed. The window manager's `windowAt` matches exactly two
parts after `/course/`, so these addresses never open a window. An unknown
school, course, episode or part is the "not on the menu" page. The pages
are loaded on demand (a route `lazy` import), so KaTeX and its fonts never
reach the campus bundle; a unit test makes a production build in memory and
checks that no chunk the campus loads holds KaTeX.

## Content: one endpoint

Today the server loads `campus.json` and every `course.json` into the
catalogue tables at startup and reads no episode file. The ERD's content
tables (`lecture`, `handout`, `deck`, `card`, `test`, `question`) do not
exist, and the ERD builds `test`, `question` and `card` with the practice
tests (slice 4), because the learner's attempts and card reviews need
their foreign keys.

So the server reads the episode files once at startup, in the same read
of `COURSES_DIR` as the catalogue, and keeps them in memory:

- `GET /api/courses/{course}/episodes/{episode}` answers 200 with one
  JSON object: `school` (`slug`, `title`), `course` (`slug`, `title`),
  `season` (`slug`, `title`, `number`), `episode` (`slug`, `title`,
  `number`), `lecture`, `handout` and `deck` exactly as the files hold
  them, and `needs`: each of the lecture's `needs` links with the school
  slug and the course and episode titles it names, so the page can link
  it. `number` counts from 1 in course order, so episode 1.2 is season
  number 1, episode number 2. A `needs` link to an episode no `course.json`
  lists is left out, since the validator does not check them.
- An unknown course, or an episode that course does not list, answers 404
  `{"error":"episode"}`.
- Every episode that a `course.json` lists must have its `lecture.json`,
  `handout.json` and `deck.json`, each a JSON object; otherwise the server
  refuses to start and names the file, as the catalogue load does. The
  full checks stay with the validator in `packages/course-format`.
- Because slugs become file paths, the server also refuses a course,
  season or episode slug that is not a plain slug (lower case letters and
  digits in groups joined by single hyphens), and a course whose folder is
  not named for its slug. Episode files are read from the folder the
  `course.json` was found in.
- The courses are read once at startup, for the catalogue and the episode
  content together, and every file is checked before the database is
  written, so a bad episode file leaves the loaded catalogue as it was.
- Anyone may read it, signed in or not. Gating paid content behind
  `payments::access::may_open` is a later founder decision
  (`docs/specs/payments.md`, "The access check").
- The answer is built once at load, so a request does no file or database
  work.

When slice 4 builds the content tables, this endpoint keeps its shape and
reads the tables instead.

## Lecture page

- The title, the summary, then the six beats in order: Cold open, The
  trick, What this really is, Formula beside code, The catch, Next. Each
  beat is a heading (`h2`) with its story scenes and its notes.
- Two tracks. A "Read" switch offers Story, Notes and Side by side. Side
  by side puts each beat's scenes beside its notes, beat by beat, so the
  two stay level; it is the default from 1024 px wide. Below that the page
  shows one track at a time, Story first, and Side by side is not
  offered. The choice lasts while the page is open.
- A lecture with `needs` links lists them under "Before this one", each
  linking to that episode's lecture.
- The notes of What this really is end with the worked example: its
  problem, its numbered steps and its answer, in a box of its own.
- Formula beside code shows the formula with the code under it, at full
  width, because a formula can be wide. On a phone the formula is set
  smaller so it fits whole; the browser tests check that no formula box
  has to scroll at 390 px or at 1280 px.
- Formulas are TeX rendered on the client by KaTeX (MIT, 0.19.1, released
  2026-10-23; repository active 2026-11-03), in display mode, with
  `throwOnError` false so a bad formula shows its source instead of
  breaking the page, and with its MathML output for screen readers. KaTeX
  and its fonts are bundled; there is no CDN.
- Code is plain monospace, with its language named and a "Copy code"
  button that says "Copied" for two seconds. There is no highlighter: the
  listings are short, the comments carry the explanation, and a
  highlighter would add weight to every episode page for colour alone.
  A long line scrolls inside its block, which can take keyboard focus.
- The practice check comes after the beats. Each question has a Check
  button and answers at once, in a live region, with "Right." or "Not
  quite." and a "Show the answer" button. Nothing is stored: the answers
  live only while the page is open.

| Kind | The learner | Right when |
| --- | --- | --- |
| `multiple-choice` | picks one choice | its index is `answer` |
| `number` | types a number | it is within `tolerance` of `answer`, either side, inclusive (with room for a float's rounding, which grows with the size of the numbers) |
| `predict-output` | reads the code, types its output | it equals `answer`, ignoring spaces at the end of a line and blank lines before or after; spaces at the start of a line count |
| `order` | puts shuffled steps in order | the order equals `answer` |
| `spot-the-mistake` | picks the wrong line, each shown with its line number | its index is `answer` |

The shuffle of an order question is the same on every visit (seeded by the
question id) and is never already in the right order.

- "Mark lecture finished" at the end records `lectureDoneAt`; once marked
  the page says "Lecture finished" with the date instead.

## Handout page

- One sheet: The kitchen picture, The mechanism (numbered steps), Formula
  and code, The catch, under the episode title.
- Print CSS hides the header, footer, links and buttons, and sets the
  type so the sheet fits one page; the real episodes 1.1 and 1.2 are
  tested to print to one page on both A4 and US Letter. Long code lines
  wrap in print.
- A "Print this sheet" button, and "Mark handout seen", which records
  `handoutSeenAt`.

## Deck page

- One card at a time, front first, with its kind named (What, Why, Put in
  order, Spot the mistake) and "Card 2 of 10" under it.
- Flip with the Flip button, or with Space or Enter while the card has
  focus. The flip button carries `aria-pressed`, the card says which side
  it shows, and the side that turns up is read out. The arrow keys, left
  and right, move between cards while the card has focus; Previous and
  Next buttons do the same. A key pressed with Alt, Control or Command,
  or held down so it repeats, is left to the browser.
- When the last card is known, focus moves to the line that says so, and
  after "Start again" to the new first card.
- An order card's front holds its steps, shuffled as above, to put in
  order: drag a step with the mouse or a finger, or use its Move up and
  Move down buttons from the keyboard; every move is read out. Its back
  shows the right order and says whether the learner's order matched.
- "I knew it" takes the card out of this round; "Review again" keeps it
  and moves on. The page counts the cards left and known; when every card
  is known it says so and offers "Start again". Nothing is stored: card
  reviews are kept from slice 4 (`card_review`).
- "Mark deck done" records `deckDoneAt`.

## Entry points

- The Course window: each episode's Lecture, Cheat sheet and Flash cards
  become links to the three pages. The mark buttons stay in the window, as
  a quick way to record a part without opening it.
- The classroom: a slide on the lecture screen opens that episode's
  lecture page (founder decision, 2026-11-05), the Cheat sheet folder the
  handout page and the Flash cards folder the deck page, once the camera
  has flown there (the same `visit` the Registrar's Office uses). Before,
  the slides opened nothing and both folders opened the Course window at
  their episode; that scroll to an episode is removed from the window.
- The sample campus at `/demo` has no episode files, so there a slide or a
  folder only flies the camera to it.

## Look and access

- The hand drawn look: the paper cards, wobble borders, tape and marker
  highlight of `apps/web/src/design`, the brand fonts, and a monospace
  token (`--font-mono`) for code.
- Readable type: body text at 1.15rem with a line height of 1.55; one
  track is held to 46rem wide, and side by side each track takes half the
  page.
- Works at 390 px and at 1280 px wide with nothing overflowing the page.
- Reduced motion: the card flip and every transition are instant.
- Keyboard and screen reader: one `h1`, a heading per beat and block,
  the page in `main` with a breadcrumb `nav` and an episode `nav` between
  the three pages (the current one marked `aria-current="page"`), labelled
  controls, live regions for feedback, and visible focus.
- Every interface string is ASCII, with no dash glyph and no hyphen joining
  two words; a unit test renders every page and checks each string.

## Previewing a draft

`deploy/preview.sh` runs a private copy of the app against any courses
folder, such as a draft episode's worktree:

```sh
deploy/preview.sh /path/to/worktree/courses
```

It validates the folder with `packages/course-format` and stops on any
error. It builds the server with cargo and runs the binary cargo built,
wherever `CARGO_TARGET_DIR` or a cargo config puts it. It gives the server
a database of its own: `lls_preview_` plus a hash of the folder's path,
made by `lelastslice-server db ensure`. A database of its own matters
because the catalogue load replaces the whole catalogue: two servers
sharing one database would show each other's courses. It starts the
server on a spare port with that folder as `COURSES_DIR`, starts Vite on
another spare port, proxying to that server, and prints a link to every
episode's lecture page, such as
`http://localhost:56022/course/mathematics/essential-maths/logs-turn-products-into-sums/lecture`.

- Ctrl+C, or a kill, stops it quietly at any point. Once it has started,
  that stops the server and Vite and drops the preview's database with
  `lelastslice-server db drop`, which removes only a database whose name
  starts with `lls_preview_`.
- The database server is `PREVIEW_DATABASE_URL`, or else
  `postgres://lelastslice:lelastslice@localhost:55432/lelastslice`.
  `DATABASE_URL` is never used. The host must be `localhost` or
  `127.0.0.1` (not `::1`: the server cannot connect to a bracketed
  `[::1]` host), and the URL may carry no query parameter but `sslmode`
  and `application_name`, because libpq style parameters such as `host`,
  `hostaddr`, `port`, `dbname`, `user`, `password` or `options` would
  override where it connects. `lelastslice-server db ensure` and
  `db drop` refuse those parameters too. So a preview cannot make, load
  or drop a database on a shared or production server. No message prints
  the URL, which can hold a password.
- One preview of a folder runs at a time. A second would share its
  database and drop it under the first when it stops, so a lock
  (`$TMPDIR/lls-preview-<hash>.lock`, holding the preview's pid) refuses
  it. The lock goes when the preview stops; a lock whose pid no longer
  runs counts as free.
- The server and Vite run with clean environments. The server gets only
  `BIND_ADDR`, `COOKIE_SECURE`, `COURSES_DIR`, `DATABASE_URL`, `HOME`,
  `PATH` and `SITE_ORIGIN`; Vite only `API_TARGET`, `HOME`, `PATH` and
  `TMPDIR`. So no setting in the shell reaches them: sign in by email (no
  `SMTP_HOST`), Google and Apple stay off, and so does the fake payment
  provider. Sign in by passkey stays on, for `localhost`, and progress is
  kept on the device as for any signed out learner.
- The page address is `localhost` rather than `127.0.0.1`, because the
  passkey library refuses an IP address as the site.
- The folder defaults to the `courses` folder of the checkout the script
  lives in, so a draft worktree's own copy of the script previews that
  worktree.
- `deploy/preview.sh --plan [FOLDER]` prints the folder, the database
  name and host, the server binary, the names in the server's and Vite's
  environments and who holds the lock, and starts nothing.
  `bash deploy/preview.test.sh` tests the script, mostly through it; CI
  runs it in the server job, where `PREVIEW_TEST_DATABASE_URL` also lets
  it check that both accepted hosts connect.
- The script needs a Node that runs TypeScript files directly, as the
  validator does (CI uses Node 26), the web app's packages installed with
  `pnpm install`, cargo (it looks in `~/.cargo/bin` and
  `/opt/homebrew/opt/rustup/bin` too) and that Postgres running.

## Out of scope

- The practice tests page, the season tests and the final: slice 4.
- The TA, and the classroom canvas: later slices.
- Storing practice check answers or card reviews.
- Showing an episode's facts and sources on the pages.
- Gating paid courses.
- Swipe gestures between story scenes.
