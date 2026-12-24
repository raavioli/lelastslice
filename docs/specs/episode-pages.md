# Episode pages

Status: spec for slice 3 of `docs/architecture.md`, "Lecture, handout and
deck pages", 2026-11-05. The founder asked for it so that every new episode
can be reviewed in the app exactly as a learner sees it, with a preview of
every draft. Revised the same day: the three pages open in a floating
window over the campus instead of as full pages (founder decision,
restated 2026-11-05); see "Windows over the campus". Revised 2026-12-19
(LLS-100): the practice check moved from the lecture to a Practice page of
its own; see "Practice page".

## Goal

Each episode has six pages, read from the server: the lecture, the
practice check ("Practice"), the handout (shown as "Cheat sheet", the name
the Course window already uses), the deck ("Flash cards"), Formulas and
Takeaways, shown in the Episode window. The lecture, the cheat sheet and
the flash cards each record their part of the learner's progress through
the synced progress store that exists today (`docs/specs/synced-progress.md`).
The Practice, Formulas and Takeaways pages record nothing: progress keeps
its three parts.

## Windows over the campus

The campus opens everything in floating windows: Sign in, Notes,
Course, the places, the episodes, and the practice tests (the Test window,
`practice-tests.md`, "The test page"). An episode opens in the Episode
window over the campus (founder decision, 2026-11-05: links on the campus
open as windows that can be moved, resized, minimised and maximised), so a
learner can read the lecture with Notes and the TA beside it.

Window titles (LLS-163, founder 2026-12-22): the Registration window is
titled "Sign in", the Course window "Roadmap", and the Episode window the
tab name alone ("Lecture", "Practice", "Cheat sheet", "Flash cards",
"Formulas", "Takeaways"). The course name and the episode title stay as the
heading inside each window; the browser tab title is unchanged ("Lecture:
the episode title").

The window frame (LLS-163): the three title bar buttons are drawn icons in
ink, each at least 44 by 44 pixels (the `--tap` token), named by their
`aria-label`, with no letters in them. The focus ring is drawn on the paper
of the window with the window's own corner radius. The body starts under a
solid rule. A window opens one title bar (64 pixels, `BAR_H` in
`geometry.ts`) lower than the one before it, so the title of the window behind
it shows whole. The slots run down and to the left from the window offsets
(24 pixels from the right edge, 20 from the top) and are the same for every
window, whatever its height: they are counted from the layer height at the
smallest window height, 160 pixels, so 8 slots on a 660 pixel layer. A window
lower in the stack opens shorter so it ends inside the layer, and the stack
starts again at the top only past the last slot. A window beside the Episode
window stacks the same way, and a window too tall for two slots opens shorter
so two fit (rule `stagger-clears-the-title-bar`). The place windows and the
sign in window first open 600 pixels tall in the first two slots where two of
them fit the space (576 on a 660 pixel layer). On a phone a chip in the tab
bar is at most 60% of the bar wide and cuts a long name with an ellipsis; the
cap is the tab bar's alone, so a chip in the tray of minimised windows shows
its whole name (rule `tray-chip-keeps-its-name`). The tab bar fades at its
right edge while more chips wait there: the fade is drawn above the chips, so
overflowing chips do not cover it, and it goes at the end of the bar (rule
`tab-fade-above-the-chips`; a browser with no scroll driven animation draws
no fade). A pressed Bookmark keeps a visible border
at rest (rule `pressed-bookmark-border-colour`).

Plain words in the other windows (LLS-163): the Sign in window opens with
the note "Sign in is not open to friends yet. Every lesson, cheat sheet and
test opens without it. Marking a part done needs an account, so that waits
too." above the form, while signed out. Notes says "Your notes are kept on
this device." under its heading. The TA panel reads only "TA: coming soon"
in soft ink; it has no box to type in and no Send button.

One window shows one episode, with its Lecture, Practice, Cheat sheet,
Flash cards, Formulas and Takeaways as tabs, in that order (founder
2026-12-19, LLS-100; Formulas and Takeaways, LLS-101): the
"Episode pages" links under the title, the current one marked
`aria-current="page"`. Not a window per page, because:

1. Reading with Notes beside it is two windows. A window per page would
   make it seven, with F6 cycling through all of them, and the phone's tab
   bar would carry six tabs for one episode.
2. The window manager keeps one window of each kind, like the Course
   window, which shows one course, and the Place window, which shows one
   place. Opening another episode shows it in the same window.
3. The pages of an episode keep one place and one size: moving from
   the lecture to its cheat sheet does not open a new window somewhere
   else.

What it costs: the lecture and its cheat sheet cannot be seen at once.

The window's body is what scrolls, and it keeps its offset when its
content changes. So whenever the window shows another page, by a tab, the
"Practice check" link at the end of the lecture, a "Before this one" link,
Back or Forward, its body scrolls back to the top: the new page starts at
its title however far the last one was scrolled, and the page behind the
window does not move (LLS-100). Every change of page, not only the link,
because an offset kept from another page points at nothing in the new
one; a tab pressed a little way down moves the tabs back to their place
under the title, which is the one cost. Focus then goes to the tab of the
page now shown, named for the page and marked current, so the next Tab
goes on into that page. A tab that was pressed keeps focus, since it is
that tab; the "Practice check" link went with the lecture, so focus
would otherwise fall out of the page. Not the episode title, which is
the same on every page and would say nothing about which one opened.
Focus moves only when it was in the Episode window or had dropped to the
page, and only while that window is in front; when the window opens it
takes focus itself, as before. The rules are tagged
`changed-page-starts-at-top` and `changed-page-focuses-its-tab`.

The four reasons the episodes were full pages before, and how the window
keeps each:

1. Long reading. The Episode window opens large: at the left of the
   campus, the full height of the space under the header, and 62% of its
   width, but no less than 720 px (or the whole width less a margin, where
   that is narrower) and no more than 1200 px, so it grows smoothly with
   the space. Until the learner moves or resizes it, it keeps to that
   place as the space changes size, and after a reload too: the window
   manager saves that it is still where it opened, so a reload at another
   width fills the new space. Its Maximise button gives the whole space.
   A window opened for the first time while the Episode window is open,
   not minimised and not maximised, opens beside it on the right when
   there is room for it (at least the smallest window, 280 px), so Notes,
   Course and Sign in sit next to the lecture rather than over it.
   The Test window (`docs/specs/practice-tests.md`) opens in the same
   reading place, and a window opened while it shows there opens beside
   it in the same way: at 1280 px Notes starts at 826 px, right of a
   test that ends at 810 px. Where the Episode window and the Test window
   both show, the new window goes beside the one in front, and neither
   of the two counts as a window already beside it.
   On a phone the Episode window is a full height sheet with its tab in
   the tab bar, like every other window.
2. Printing. While the Episode window is open and showing (not minimised,
   and on a phone the sheet in front), print shows that window's content
   alone: the campus, the other windows, the window's title bar, the tab
   bar and the tray are hidden, and the window is laid out as a plain
   page. That holds with Notes or another window in front of it; on a
   phone, where only the front sheet shows, a cheat sheet behind Notes is
   not printed. The cheat sheet prints to one page, as below, apart
   from the one sheet named there that is waiting on a cut.
3. An address. Each page keeps its own address (below): a learner can
   bookmark it, share it, open it in a new tab, and go back and forward
   between the pages and the campus.
4. Keys. The window manager's keys are Alt with the arrows (move), Alt and
   Shift with the arrows (resize), F6 (switch) and Escape. Escape closes the
   window that holds focus, or the front window when focus is in no window.
   From a field in a window, the first Escape only moves focus to that window
   and keeps what was typed; the next one closes that window. Focus can for
   a moment still be in a window behind: a window that opens or comes to the
   front is drawn one step before focus moves into it, and Escape can land
   in between. That counts as focus in no window, so Escape closes the
   front window at once, from a field too, and leaves the window behind
   alone: a learner who follows a link in the Roadmap and presses Escape
   straight away closes the episode they see, not the Roadmap under it.
   A field is
   somewhere to type or a list to pick from: a textarea, a select, text
   edited in place, or an input other than a radio button, a checkbox, a
   button (button, submit, reset, image), a range, a colour, a file or a
   hidden input, so Escape from any of those closes the window at once.
   Escape pressed while text is being composed (an input method) is left to
   the keyboard. An open list is drawn by the browser, and Escape shuts it.
   That Escape leaves the list for its window too, so the next one closes
   the window; this is measured in headless Chromium on Linux and on macOS,
   and in no other browser. Chromium on Linux keeps the press that shuts the
   list and sends the page only the release (LLS-96), so an Escape released
   on a list in the front window, with no press seen by the page, counts as
   that Escape. A press covers one release, wherever focus is by then, and
   is forgotten only when the page loses the keyboard. A release that
   follows a press the page saw does nothing more, wherever that press
   left focus, and neither does one on any other field, on a list in a
   window behind, during composition, or one another part of the
   page claimed. A known edge: an Escape whose press went to the browser
   itself (its find bar or address bar) and whose release lands on the
   focused list also moves focus to the window. That is one extra focus
   step, and nothing is lost.
   While a desk folder tooltip shows, the first
   Escape only dismisses it, see "The desk folder tooltip". A press of the
   pointer on a
   window brings it to the front, and so do F6, the tray of minimised
   windows and the tab bar on a phone; each of those adds a step to
   history. Focus that arrives in a window behind by Tab or by a script
   brings that window to the front too, so focus can sit in a covered window
   for a moment while a window is drawn, as described above, but never stays
   there (WCAG 2.4.11, Focus Not Obscured). Escape acts on a window the
   learner can see, and the dimmed title of a window behind
   is never the title of the window in use. That raise replaces the address
   and adds no step to history. What it costs: the entry it replaces showed
   the window that was in front, so the next Back can land on the same
   address and change nothing. A window behind should not take focus by a
   script of its own, because that would bring it forward and rewrite the
   address with no action from the learner. The window manager's own
   step that moves focus into a window when it opens or comes to the
   front keeps to this as well. That step can run a moment after the
   window is drawn, and a key or a press can change the front window in
   between. So the step asks which window is in front at the moment it
   runs, and does nothing for a window that is no longer the one: F6
   pressed just after a link opened a window leaves the window F6 chose
   in front, with focus and the address. The step that hands focus on
   when a window closes keeps to this as well: it can run a moment after
   the window left the page (a link to the campus closed it and the
   drawing was slow), so it too asks which window is in front at the
   moment it runs, and F6 pressed in between leaves the window F6 chose
   in front, with focus and the address. The Meditation Room keeps to
   this: when a session ends while another window is in front, the room
   moves no focus, stays behind and leaves the address alone. Its step
   also runs a moment after the end of the session is drawn, so it asks
   which window is in front at the moment it runs: F6 pressed just as a
   session ends leaves the window F6 chose in front, with focus and the
   address. One known gap remains: marking a part of an episode done
   moves focus to the line
   that says so once the mark is saved, so a learner who switches to
   another window before the save finishes sees the Episode window come
   back in front. When a window closes, focus goes to what
   opened it in two cases only: the opener is inside the window now in
   front, or no window is left in front and the opener is still on the
   page. Otherwise focus goes to the window now in front. That covers
   three openers. An opener inside a window behind would bring that window
   forward and reorder the windows. A campus building and a link in the
   header sit outside the windows, and the header link stays in plain
   sight, but a window that comes to the front takes focus into itself, so
   focus put on either would only pass through it on the way to that
   window. Focus goes straight to the window instead. What it costs: a
   learner who opened a window from the header while another window was
   open does not land back on the header link, which is a step away from
   the WAI-ARIA dialog pattern's return to the invoking element. With no
   window left in front and the opener gone, focus stays on the page.
   Closing the window in front adds exactly one step to history, whichever
   of these takes focus. A press on the close button of a window behind
   first brings that window to the front, which is a step of its own, so
   closing a window that way adds two. The deck takes
   Space, Enter and the arrows only while the card has focus and only with no
   modifier, so the two never meet: Alt with an arrow on the card moves the
   window and leaves the card where it is.

The lecture's Read switch follows the width of the lecture itself, in its
window, not the width of the screen (see "Lecture page"): Side by side
needs room for a formula in each half, so it is offered only when the
lecture is at least 1080 px wide. That is a maximised window on a laptop,
or the default window on a screen about 1820 px wide or more. The
formula's size follows the window's width too, so a formula fits whole on
a phone. The window's own rules for headings do not reach the episode,
which keeps the type set below.

## Routes

| Address | Episode window shows |
| --- | --- |
| `/course/:school/:course/:episode/lecture` | the lecture |
| `/course/:school/:course/:episode/practice` | the practice check |
| `/course/:school/:course/:episode/handout` | the cheat sheet |
| `/course/:school/:course/:episode/deck` | the flash cards |
| `/course/:school/:course/:episode/formulas` | the formula beside code |
| `/course/:school/:course/:episode/takeaways` | the lecture's takeaways |

They sit under the Course window's own address,
`/course/:school/:course`, so the course link is the address with the last
two parts removed. The campus serves them, as it serves every window
address, and the window manager's `windowAt` maps each to the Episode
window with its school, course, episode and page; `addressOf` gives the
address back. While the Episode window is in front the address bar shows
its page's address; a tab, Back, Forward or a typed address moves the
window to that page or episode. Any other fourth part, such as `quiz`, is
the "not on the menu" page.

The pages are listed in `apps/web/src/episode/pageList.ts`, apart from
the progress parts in `apps/web/src/progress/parts.ts`: a page names the
part it records, and the Practice, Formulas and Takeaways pages name none,
so `practice`, `formulas` and `takeaways` are pages and never parts
(`pageList.test.ts` checks both lists and the types). The
addresses, the tabs, the window title, the saved window and the
accessibility scan read the page list; the Roadmap and the mark read the
parts. An episode the server does not know, or a
school that is not the course's, opens the window with "not on the menu"
in it, as the Course window does for an unknown course.

The window manager saves the Episode window with the others in
`localStorage` (the episode and the page it shows, under the key `part`,
so state saved before the Practice page existed loads as it was), and a
reload restores it. A saved episode that is not well formed (a missing
slug, an unknown page) restores nothing. Once the catalogue loads, a restored Episode
window whose episode the catalogue no longer lists is closed, unless the
address being opened is that episode's; so a removed episode never comes
back as an empty window.

The window's content is loaded on demand (a React `lazy` import), so KaTeX
and its fonts never reach the campus bundle; a unit test makes a
production build in memory and checks that no chunk the campus loads
holds KaTeX.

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
  `lesson`, `number`), `lecture`, `handout` and `deck` exactly as the files hold
  them, and `needs`: each of the lecture's `needs` links with the school
  slug and the course and episode titles it names, so the page can link
  it. `number` counts from 1 in course order, so episode 1.2 is season
  number 1, episode number 2. A `needs` link to an episode no `course.json`
  lists is left out, since the validator does not check them.
- The web app gives up on this request when no answer starts in about five
  seconds, and once the answer has started its body has about thirty
  seconds; the page then shows "Could not load this episode" with the
  reason, "The server did not answer in time", then the next step: the
  message ends "Check your connection, then reload the page." A reason that
  already ends in a full stop keeps just one.
- An unknown course, or an episode that course does not list, answers 404
  `{"error":"episode"}`.
- Every episode that a `course.json` lists must have its `lecture.json`,
  `handout.json` and `deck.json`, each a JSON object; otherwise the server
  refuses to start and names the file, as the catalogue load does. The
  full checks stay with the validator in `packages/course-format`.
- A planned course, whose seasons list no episode yet (see "Planned
  courses" in `packages/course-format/README.md`), loads like any other:
  the catalogue lists it in its school with its seasons and an empty
  `episodes` list each, and a request for any of its episodes answers 404
  (`{"error": "episode"}`), as for any episode the server does not hold.
  Its roadmap answers every stop of `roadmap.json` as still to come
  (`episode` null); without a `roadmap.json` it answers each season with
  `"stops": []` and no room. The server reads no `test.json` of a planned
  course (see `docs/specs/practice-tests.md`).
  Seasons are published in plan order (validator rule
  `season-out-of-order`), so in a part planned course the seasons with
  episodes come first; the server keeps each episode and stop in its own
  season whatever the order and does not check this rule itself.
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

## Episode video, served with seeking

decision-37 gives an episode one MP4; decision-38 keeps it outside git.
The lecture's `video` entry (shape and validator rules: LLS-82) is
`{"file": <media key>, "captions": <episode relative .vtt>, "poster":
<episode relative image>, "durationSeconds": n}`. The server reads the
entry loosely at startup (the first three fields; an entry it cannot read
is no video) and serves, in the same public way as the episode, its
figures and the roadmap (no sign in):

- `GET` and `HEAD /api/courses/{course}/episodes/{episode}/video`: the MP4
  from the folder named by `MEDIA_DIR`, joined with the key. The server
  binary's own default, when nothing sets `MEDIA_DIR`, is the relative
  path `media`, which resolves against its working folder, not the
  repository root; set an absolute path for any bare run that does not
  start in the repository root. `/media/` at the
  repository root is gitignored, since media files are never in git. Every
  deployment sets it absolute (LLS-99): `deploy/preview.sh` passes the main
  checkout's `media` folder, found through git, so a preview from any lane
  plays the one set of MP4s (founder ruling 2026-12-11), and
  `PREVIEW_MEDIA_DIR` names another absolute, existing folder (a relative
  or missing one is refused, and an env file cannot set `MEDIA_DIR`);
  compose mounts `../media` at `/media` read only and sets
  `MEDIA_DIR=/media`, and the server image sets the same path.
  `Content-Type: video/mp4`, `Accept-Ranges: bytes`, `Content-Length`.
  The checked file is served by
  `tower_http::services::ServeFile` (0.6.11, `fs` feature), which streams
  it from disk, never holding it in memory. A `Range` of one span
  (`bytes=a-b`, `a-` or the suffix `-n`) answers 206 with `Content-Range:
  bytes a-b/total` and only those bytes. Any other `Range` that is valid
  UTF-8 answers 416 with `Content-Range: bytes */total`: a span that
  starts at or past the end, a suffix `-n` larger than the file (it is not
  clamped to the whole file), a malformed header, and several spans (this
  version cannot serve multipart ranges). A `Range` value that is not
  valid UTF-8 is ignored and the whole file answers 200. `If-Range` is not
  read, so a `Range` beside it is served as if `If-Range` were absent.
  `HEAD` answers the same headers with no body.
- `GET .../video/captions`: the `.vtt` from the episode folder,
  `Content-Type: text/vtt; charset=utf-8`.
- `GET .../video/poster`: the image from the episode folder, `image/png`,
  `image/jpeg` or `image/webp` by its extension (`.png`, `.jpg`, `.jpeg`,
  `.webp`).
- All three send `X-Content-Type-Options: nosniff`; the type is fixed by
  the route and the extension, never guessed from content.

Every path the lecture names is untrusted, though the validator checks
it. The server re-checks at each request: every slash separated segment
matches `^[a-z0-9][a-z0-9._-]*$` (so `..`, a leading dot, `%2e`, a
backslash and upper case never pass), the last ends in the route's
extension, every step of the walk exists under exactly that name (the
folder is listed and names compared, so a case variant is no match even on
a case folding disk) and is no symbolic link, the last is a regular file,
and the file's real path lies inside the real `MEDIA_DIR`, or for captions
and poster inside the real course folder. `ServeFile` opens the checked
real path itself, so it is not the handle the checks looked at, and the
server does not re-check that the handle is a regular file. A link or
folder swapped in between the walk and the open is therefore the one race
left, and `File::open` follows a link, so a swapped link could expose any
file the server user can read. The window is the time between the walk
and the open on one request. The containment check is defence in depth
for that race, not a tested layer, since the walk refuses every link
first. Deployment closes the race, not code: `MEDIA_DIR` and the courses
folder must be read only to the server user and not owned by it, so that
only a deploy can change them (the server image copies `/courses` as
root). `deploy/image-check.sh`, run on the built server image in the CI
images job, mounts a folder at `/media` read only, as compose does, and
fails unless the image runs as `app` with `MEDIA_DIR=/media` and nothing
under `/courses` or `/media` is owned by `app` or writable by it; a folder
it cannot scan fails too. `deploy/image-check.test.sh` shows it failing on
a course file owned by `app`, a course folder writable by `app`, an
unreadable course folder, a missing `MEDIA_DIR`, a root user, a missing
`/courses` and a media folder owned by `app`. Writable under `/media` is
judged on the mount the check makes, so the read only flag of the deployed
mount rests on `deploy/compose.test.sh`, which requires
`../media:/media:ro`. No test can reproduce the race. Before serving,
the server also
opens the checked file for reading and drops it, so a file the server user
cannot read is the same 404 for `GET` and `HEAD`, and a status from
`ServeFile` other than 200, 206, 304, 412 or 416 is answered as the same
404.
The content type is set by the route and replaces whatever `ServeFile`
guesses.

Any refusal, an episode with no `video` entry or no `captions` or `poster`
in it, a missing file, and an unknown course or episode all answer 404
`{"error":"video"}` with `Content-Type: application/json` and
`X-Content-Type-Options: nosniff`, as does any other address under
`.../video/`. The server logs each refusal at info level with its reason
(never in the response). The answer never
says which check refused. Tests: `server/tests/video.rs`.

## Lecture page

An episode whose lecture has a `video` entry opens on the video; see
"Video first lecture" for what that changes here.

- In Scroll: the title, the summary, then the six beats in order. In
  Pages: the title, the row, then the intro (breadcrumb, season line,
  lesson line, summary, "Before this one"), which shows on page 1 only, then
  the beats one page at a time. The six beats are Cold open, The trick,
  What this really is, Formula beside code, The catch, Next. Each beat is a
  heading (`h2`) with its story scenes and its notes.
- Two tracks. A "Read" switch offers Story, Notes and Side by side. Side
  by side puts each beat's scenes beside its notes, beat by beat, so the
  two stay level. It is offered, and is the default, while the lecture
  itself is at least 1080 px wide, measured as its window changes size.
  Opening narrower than 1080 px sets nothing, and a measurement that
  gives the same answer as the one before sets nothing either, so
  neither leaves work behind for a later change of page (LLS-106).
  Narrower, the page shows one track at a time, Story
  first, and Side by side is not offered. A pick lasts while the page is
  open; with no pick the view follows the width.
- A lecture with `needs` links lists them under "Before this one", each
  linking to that episode's lecture.
- The notes are notes text: lists, quotes, bold, inline code and marks,
  drawn as "Notes text" below says. The story is plain.
- A scene, a note or a step may carry a figure under its text: a still
  SVG drawn as an image, a vector plot the learner can drag, or a
  function plot of curves from small expressions in x
  (`docs/specs/figures.md`). So may a cheat sheet block or step.
- The notes of What this really is end with the worked example: its
  problem, its numbered steps and its answer, in a box of its own.
- Formula beside code shows the formula with the code under it, at full
  width, because a formula can be wide. On a phone the formula is set
  smaller to fit, but never below the smallest text size (`--text-xs`,
  14 px; LLS-163), so a formula wider than the phone scrolls sideways
  inside its own box, which takes the keyboard (`tabindex` 0). At 1280 px
  the browser tests check that no formula box has to scroll.
- Formulas are TeX rendered on the client by KaTeX (MIT, 0.19.1, released
  2026-10-23; repository active 2026-11-03), in display mode, with
  `throwOnError` false so a bad formula shows its source instead of
  breaking the page, and with its MathML output for screen readers. KaTeX
  and its fonts are bundled; there is no CDN.
- Code is plain monospace, with its language named and a "Copy code"
  button that says "Copied" for two seconds. There is no highlighter: the
  listings are short, the comments carry the explanation, and a
  highlighter would add weight to every episode page for colour alone.
  The text of a code block, the `code` inside its `pre` included, is set
  in `--font-mono` on screen and on paper, on every page that shows a code
  block (Lecture, Formulas, Cheat sheet, Practice and Test); left in the
  browser's own monospace, each line held two fonts and grew past its
  line height (LLS-143, rule `code-block-code-takes-the-block-font`,
  `e2e/code-font.spec.ts`).
  A long line scrolls inside its block, which can take keyboard focus, on
  a desktop and on a phone alike (founder 2026-12-22, as for formulas); on
  a screen 640 px wide or less the code is set at 14 px or more. A still
  figure's Larger button widens the picture to 600 px, or to the whole box
  where that is wider, so it never makes the picture smaller (rule
  `larger-never-shrinks`), inside a box of its own that scrolls sideways and
  is a keyboard stop named "Larger picture:" and the figure's caption (its
  alt text where it has none), so the button and the caption stay in view;
  the button is described by the figure's caption (LLS-163). Print is
  unchanged.
- After the beats, where the practice check sat until LLS-100, one link
  opens the Practice page: "Practice check: 3 questions", or "Practice
  check: 1 question" for one (founder 2026-12-19). The tab is the other
  way there.
- "Mark lecture finished" at the end records `lectureDoneAt`; once marked
  the page says "Lecture finished" with the date instead.

### Read as pages or by scrolling

LLS-167, founder 2026-12-22. Under the tabs, a group named "Show as" has
two buttons, Pages and Scroll; the chosen one is pressed. In Pages the
group sits in the one compact row beside the tabs, and the row is what
stays at the top; see "Compact header in Pages". The group is on the
Lecture page only. In Scroll it stays at the top of the window body while
the lecture scrolls (`position: sticky`, over the body's top padding, on the
light paper colour, `--paper-light`), so it can be reached from anywhere
in the lecture. Its buttons are 44 px tall (`--tap`) and as wide, and so
is "Watch the video in the Roadmap". A heading brought to the top of the
window body lands just under
the switch, and the beat being read is the first whose bottom is below the
switch. The choice is one per device, for every lecture,
kept under `lls.lecture.v1` as `{"v":1,"mode":"pages"}` or `"scroll"` in
local storage (`apps/web/src/episode/lectureMode.ts`). A first visit, and
anything unreadable (not JSON, another version, another word), opens in
Scroll. A write that fails (storage full or refused) is swallowed and the
choice lasts the visit.

- Scroll is the lecture as it was, with the switch added: nothing is
  paged, no pager, and arrows and swipes turn nothing.
- Pages shows one beat at a time, in the order of the app's own `BEATS`
  (Cold open, The trick, What this really is, Formula beside code, The
  catch, Next). All six `section.beat` stay in the page. The root takes the
  class `lecture-paged` and the shown beat `beat-current`; the rule that
  hides the others sits inside `@media screen`, so print still gives every
  beat (never the `hidden` attribute, which print obeys). A long page
  scrolls inside the window, and nothing slides or fades on a turn.
- The pager is `nav.pager.no-print`, named "Lecture pages", sticky at the
  foot of the lecture: Back, "Page 2 of 6", Next. Back is disabled on page
  1 and Next on page 6. The buttons are named for where they lead, "Back:
  Cold open" and "Next: What this really is"; at an end the name is the
  word alone. Both are 44 px tall (`--tap`). The sixth beat is itself
  titled "Next", so page 5's Next button leads to a page headed Next. The
  bar is the colour of the window, and the count sits on the centre line of
  the two buttons.
- The link to the practice check shows on page 6 only.
- "Mark lecture finished" stays on every page, under the pager; only the
  link to the practice check waits for page 6. The mark is the learner's
  own call, so a reader who already knows the lecture can use it from page
  1. Open for the founder: hiding it until page 6 like the practice link
  needs the page known to the episode page, or a `:has()` rule.
- A turn puts the new heading at the top of the window body and focus on
  it (`h2`, `tabindex` -1, described by the pager line, so a screen reader
  says "The trick, heading level 2, Page 2 of 6"). Opening the page moves no
  focus: the window takes it. There is no separate live announcement.
- Pressing Pages lands on the beat the address names, else the one being
  read. When that is page 1 the window body is scrolled to the top, so the
  title, the row and the intro show; on any later page the heading goes to
  the top of the body, under the row.
- Keys: the right arrow turns forward and the left arrow back, from
  anywhere in the lecture's own window, with no modifier held, only when
  nothing has handled the key already and its owner is not an `input`,
  `textarea`, `select`, `video`, `pre`, `.formula`, `.plot-tip` or
  `.figure-large`. Plot handles keep their arrows because they handle them.
  Alt with an arrow still moves a window. The key writes the address of the
  lecture as it is at that moment, never the address from when the lecture
  first drew (the Roadmap may have been in front since).
- Swipe: left turns forward, right back. One finger, 60 px or more
  sideways, at least twice as far sideways as up or down, under 800 ms, and
  not begun on `pre`, `.formula`, `.figure` or `video`. Touch events are
  used, because a browser cancels a pointer once it starts to scroll. A
  cancelled touch forgets where it began.
- Addresses: a beat has a `#` part on the lecture address, its title in
  lower case with dashes (`#the-trick`, `#formula-beside-code`). The address
  names the beat, not the mode. In Pages it opens that page; in Scroll it
  scrolls to that heading once, when the lecture opens, also when it opens
  from another page of the same episode (Back from Practice): the window
  body's return to the top that a changed page makes stands aside for that
  one case. An unknown `#` is
  ignored. A turn writes the address with `replace`, keeping the path and
  the search, so Back leaves the lecture in one step and not six. Scroll
  never writes the address. The windows read the path only, so a `#` change
  moves no window. The `#` is written only while the address is the
  lecture's own (one trailing slash is ignored, as the router ignores it): with
  another window in front its address is showing, and the lecture does not
  move it. When the lecture's address comes back with no `#`
  while a page past the first is shown (the Roadmap was in front, and the
  lecture window came back by its plain address), the page is written to it
  again with `replace`, so a reload opens the same page. When the `#` changes
  to another beat while Pages shows (Back, Forward, a link), that page turns;
  a `#` that names no beat changes nothing: the page stays and the `#`
  stays in the address.
- A turned page's heading shows the focus ring (`--focus-ring`) for the
  keyboard (the browser test turns a page with the keys and reads the ring).
- Changing the mode keeps the place. To Pages: the beat the address names,
  else the beat being read (the first whose bottom is below the
  switch); that page's heading then goes to the top of the window
  body, under the switch, without taking focus. To Scroll: the heading of the
  page shown goes to the top of the window body. Because a turn writes the
  address and Scroll does not, the address's beat can be an earlier turn's:
  that is the rule as given.
- Every turn writes its page to the address, even when the address as the
  router last showed it already names that page (it lags a turn behind), so
  two opposite turns in a row end on the first page with the address
  agreeing. The tab of the page shown replaces its entry and keeps the `#`,
  so clicking it adds no step to Back; it does so only while the address is
  that page's own, and with another window's address in front (the Roadmap,
  the campus) it is a plain link to the page, which adds a step, so Back
  returns to that window's address as it was.
- With the compact header (below) the pager is in view on page 1 with nothing
  scrolled, at 390 px as at 1280 px, and holds the foot of the window after
  that. A `.lecture { overflow-x: clip }` rule (with
  `overflow-clip-margin: 8px`, inside `@media screen` only, so a focus ring at
  the edge stays whole) stops a highlighted phrase at a line's end running
  0.6 px past the body. The
  body's `scroll-padding` at the foot is the pager's whole height (70 px),
  set only on a body that holds the pager (`:has(.pager)`), and at the top the
  switch's, set only on a body that holds the switch (`:has(.show-switch)`), so
  Practice, the cheat sheet and Takeaways keep their whole scroll area.

### Compact header in Pages

LLS-167, founder 2026-12-23 ("Compact header"). Three headers, by page and
mode: the Lecture read by scrolling keeps the full header; the Lecture read as
pages has the compact header; every other page has the short header (see
"Short header on the other pages"). Measured before, from the founder's
screenshots: at 1280 by 800 the header took about 470 px of the window and
the page about 70 px; at 390 by 844 no lecture text and no pager showed on
the first screen.

The compact header, top to bottom:

1. The title: the one `h1`, inside `Highlight`, at `--text-lg`, and at
   `--text-md` when the window body is 640 px wide or less (a container
   query; the body is a container). At most two lines
   (`-webkit-line-clamp: 2`), and `title` holds the episode title. Nothing
   else is in `header.episode-head`, which takes the class
   `episode-head-compact`; the page root takes `episode-page-compact`.
2. One row, `div.head-row.head-row-compact`, that never wraps and holds, left
   to right: the six tabs (the `nav` named "Episode pages", whose list
   scrolls sideways when too narrow, with no scrollbar drawn; no select at
   any width); the group "Show as"; for a lecture without a video, the group
   "Read" (Story, Notes and, when wide, Side by side), drawn into the empty
   `div.head-slot` of the row by a portal; for a lecture with a video, the
   button whose visible word is "Video" and whose accessible name stays
   "Watch the video in the Roadmap" (`aria-label`). The switch, the Read
   group and the video button never shrink; only the tab strip gives way (at
   390 px only the first one or two tabs show until the strip is swiped).
   Every link and button in the row is at least `--tap` high and wide, the
   pills use `--text-sm` and `--space-2` side padding, tabs sit `--space-1`
   apart and the row's members `--space-2` apart. The row is sticky at the
   top of the window body; the title scrolls away.
3. The row exists on every page and in both modes, as `div.head-row` with no
   box of its own (`display: contents`) outside Pages, so a button is never
   remounted when the mode changes and focus stays on the pressed one.

What the compact header gave up moves, in its old order and with its old
classes, ids and words, into one block `div.lecture-intro`, the first child of
`.lecture`: the breadcrumb, the season line (`p.kicker`), the lesson line
(`p.lesson#episode-lesson`), the summary (`p.summary`) and "Before this one"
(`section.needs`) when the episode has needs. On screen the block shows on
page 1 only (`.lecture` has `lecture-first` on page 1); on pages 2 to 6 the
sheet hides it, but it stays in the document because the Episode window is
described by `#episode-lesson`. Print shows it on every print. Nothing is
deleted; a turn back to page 1 still lands on the "Cold open" heading, with the
intro one scroll up.

Measurable target, in Pages on page 1 with nothing scrolled, at 1280 by 800
and 390 by 844, for a lecture with a video and one without: the page (the top
of `.pager` minus the bottom of `.head-row`) is at least 60 percent of the
height of the Lecture window, title bar included; the pager lies inside the
window body and the viewport; the summary lies between the row and the pager;
the row is at most `--tap` plus 9 px high; the switch buttons and the last
control lie inside the window body; at 1280 all six tabs lie inside the row;
nothing scrolls sideways. If the six tabs do not fit at 1280, the text size
does not go below `--text-sm` nor the targets below `--tap`: the widths are
reported instead.

Scroll mode and the other five pages are unchanged.

Tests: `apps/web/src/episode/lectureMode.test.ts`,
`apps/web/src/episode/lecturePaging.test.ts`,
`apps/web/src/episode/pagerLayer.test.ts` (the pager above beat contents,
scroll padding only where something is sticky, switch buttons tap sized),
`apps/web/src/episode/compactHeader.test.ts` (the compact row and intro in the sheet),
the "compact header of a lecture read as pages" block of
`apps/web/src/episode/pages.test.tsx`,
the "as pages", "pager",
"arrow keys", "swipe" and "addresses of the pages" blocks of
`apps/web/src/episode/pages.test.tsx`, the "lecture read as pages, with other
windows about it" block of `apps/web/src/windows/EpisodeWindow.test.tsx`, and
`apps/web/e2e/lecture-pages.spec.ts`
(four sizes, both modes, axe, print, keys, touch events sent with
`dispatchEvent`, the address, the choice kept over a reload). The browser
suite runs Chromium only: no test runs in Safari's engine.

## Short header on the other pages

LLS-163, founder 2026-12-22. The full header (the breadcrumb, the season
and episode line, the title, the lesson line and the summary) is the
Lecture page's alone, read by scrolling; read as pages it has the compact
header (see "Compact header in Pages"). Every other page (Practice, Cheat
sheet, Flash cards, Formulas, Takeaways) shows the title as a short heading,
in the large text size, then the tabs, so the content starts high on a
phone. The lesson line carries no "Lesson:" prefix on the Lecture page.

## Video first lecture

decision-37: the lecture is the video, and the other material sits on its
own pages (LLS-84). An episode whose lecture has a `video` entry
(`docs/specs/episode-video.md`) shows it first; an episode without one
keeps the lecture page above, unchanged, and asks the server for no video.

What the learner sees, in this order, under the episode's page links:

1. The "Show as" switch (Pages and Scroll), which stays at the top of the
   window body ("Read as pages or by scrolling").
2. The video: the browser's own player (`<video controls
   preload="metadata" playsinline>`) with the poster, at 16 to 9 and never
   wider than the window. It never plays by itself, loops or starts muted.
   Its addresses are the three of "Episode video, served with seeking":
   the MP4, the captions and the poster.
3. Its length in words, to the nearest second and never less than one
   second, as the figure's caption: "Video, 7 min 13 s", "Video, 45 s",
   "Video, 1 h 2 min 3 s"; a length under half a second reads "Video, 1 s".
4. "Before this one", when the lecture has `needs` links.
5. The six beats with their notes. The video tells the story, so the story
   prose, the "Read" switch and Side by side are not shown, at any width
   (founder 2026-12-10). The story's figures stay: each beat's story
   figures are drawn under that beat's notes, in story order, with the alt
   text and caption they have on the story track, and print keeps them
   (founder 2026-12-14). A beat with no story figure gains nothing.
6. The link to the Practice page, then "Mark lecture finished".

Rules:

- No transcript (founder 2026-12-17: no transcript; the lecture explains
  by the video or the notes; LLS-133, which reverses the transcript of
  LLS-84). The page writes no cue out, on screen or on paper, has no
  heading or region named "Transcript", and never asks for the captions
  file itself: the browser reads it for the player.
- Captions are on by default: one `<track kind="captions" srclang="en"
  label="English" default>`. The learner turns them off in the player.
- Watching, to the end or not, marks nothing: only "Mark lecture finished"
  records `lectureDoneAt` (founder 2026-12-10).
- The browser's own picture in picture, full screen and remote playback
  stay on offer; the page switches none of them off (founder 2026-12-10).
- Leaving the page (another part, another episode, closing the window)
  pauses a playing video.
- A video that is missing or cannot play (the MP4 is not in the media
  folder, the browser cannot decode it, the network fails) gives way to a
  status line in its place: "This video cannot play right now. The notes
  are below." The length and the notes stay. If the video had focus when
  it failed, focus moves to that line, so it stays in the window;
  otherwise focus is left where it is.
- Keyboard: Tab reaches the "Show as" switch first, then the video, then
  the player's own controls, then the next thing on the page that takes
  focus, which is the first link of "Before this one" when the lecture has
  one. The keys on the video are
  the browser's own (in Chromium: Space plays and pauses, Home and End
  seek to the start and the end). The page adds no shortcut
  of its own, and Escape closes the window as on every page.
- Screen reader: the video is named "Video: " and the episode title, in a
  figure named by its length; the failure line is a status, so it is read
  out when it appears.
- Print leaves the video and its length out and puts nothing in their
  place; the notes and their figures are printed.

### The video of a lecture read as pages

LLS-167, founder 2026-12-22. In Scroll the video is where this section
puts it, second on the page after the "Show as"
switch. In Pages the lecture window shows no video
(never two on screen): a button stands in its place, for an episode with
a video only. Its visible word is "Video", its accessible name stays
"Watch the video in the Roadmap", and it sits at the end of the compact
row; see "Compact header in Pages". It
opens or raises the course's Roadmap window and puts focus on the player.
The button is `.no-print`: print leaves it out, as it leaves the video out.
The same rule holds on every screen size: on a phone under 640 px the
Roadmap is the front sheet, and going back to the lecture pauses the
player.

- The Episode window publishes `{ course, episode, title, durationSeconds }`
  to a small store (`apps/web/src/episode/lectureVideo.ts`) while it shows
  the lecture of an episode with a video in Pages, and null otherwise and
  when it goes. The same value is never set twice.
- The Roadmap draws `section.roadmap-video` above the seasons: the heading
  "Lecture video" (`h4`), the episode title, the player and its length. Only
  when the published course is the one the Roadmap shows; with nothing
  published, another course, Scroll, no lecture open, or an episode with no
  video it draws nothing. It is `.no-print`, and its styles are its own file
  (`apps/web/src/windows/roadmap-video.css`) because `episode.css` loads
  only with the Episode window.
- The player lives in the Roadmap's tree, so a turn of the page never draws
  it again: it keeps playing while both windows show. When the Roadmap is
  hidden (minimised, or a sheet behind the front one) a playing video is
  paused, so sound never plays with no control in sight.
- The player keeps the second it had reached, by video address, for the
  visit. Drawn again (the lecture changed mode, the Roadmap closed) it
  starts there, paused, once it knows its length. A video that never loaded
  keeps nothing, so a first draw cannot write 0 over a kept place.
- "Watch the video in the Roadmap" leaves focus on the player, also when the
  Roadmap was open on another course and switches to this one (the Roadmap's
  own move of focus to its new course's heading stands aside while focus is
  in the video, and the course's return to the top stands aside too, so the
  player that focus scrolled into view stays in view). A request to watch
  that finds no player (the video failed to load) moves focus to the line
  that says so and is dropped, so a later showing of the Roadmap does not
  take focus. A request to watch ends when another episode's video is
  published in place of the one it was made for.
- Focus: the panel coming moves no focus and announces nothing (the
  learner is in the other window). A panel that goes while focus is inside
  it moves focus to the Roadmap's heading. Arrows on the player seek and
  turn no page.

The player is one component,
`apps/web/src/episode/EpisodeVideo.tsx`, which takes a title, the three
addresses and the length, and knows nothing of an episode, so another
page can show a video with it (LLS-85). Given another video address or
another captions address it starts afresh: no failure carries over.

`apps/web/src/episode/vtt.ts` holds the length in words and still holds
a reader of the captions file (`parseVtt`), which no page draws from. It
stays for two users: the preview suite below takes its cue times from
it, and the captions check of `packages/course-format` is held to it by
a test that runs both readers over the same files (that package's
README, the `plain-prose` rule).

The reader does what this paragraph says and no more; it is not a full
WebVTT parser. It takes a file that starts with `WEBVTT` followed by a
space, a tab, a line end or the end of the file, with or without a byte
order mark and with any line ends, and gives its cues in file order,
each with its start and its end in seconds and its text; a file with no
cue gives an empty list, and a file that does not start so (a page of
HTML, say) gives nothing at all. It tells blocks apart by blank lines
alone, so it expects the header and every cue to end with one: two cues
with no blank line between them read as one cue, and a cue straight
under `WEBVTT` is not read. A block is a cue when the first of its lines
to hold `-->` is its first or second line and is a valid timing line,
whatever the line above it says, as the WebVTT parser has it (W3C
WebVTT, 6.1, which looks for the arrow before `STYLE` or `REGION` and
has no rule for `NOTE`): `NOTE` above a timing line is that cue's name.
The reader looks at that first arrow line only, so a block whose first
arrow line is not a valid timing line is left out, even when a valid one
follows. A `NOTE`, `STYLE` or `REGION` block that follows the format
holds no arrow, so it is no cue and is left out. A timing line is two
times around `-->`, with or without space beside the arrow; a time is
minutes, seconds and thousandths, with hours of one digit or more in
front when there are any. The reader leaves out cue names, cue settings
and the markup inside a cue, reads the character references `&amp;`,
`&lt;`, `&gt;`, `&nbsp;`, `&lrm;` and `&rlm;` (the last two as nothing)
and no other, where the browser reads every HTML one for the player,
joins the lines of a cue with a space, and skips a block with no valid
timing line or no text. The same file holds `clock`, which writes a
time in seconds as a player does (`0:06`, `7:13`, `1:02:03`).

Tests: `apps/web/src/episode/vtt.test.ts`,
`apps/web/src/episode/EpisodeVideo.test.tsx`,
`apps/web/src/episode/lectureVideo.test.ts`,
`apps/web/src/episode/videoStyles.test.ts` (the player's rules live in one
sheet), the video cases of
`apps/web/src/episode/pages.test.tsx`, the "lecture video in the Roadmap"
block of `apps/web/src/windows/content.test.tsx`, and
`apps/web/e2e/video.spec.ts`,
which plays a three second AV1 clip (`apps/web/e2e/media/`), since the
real episodes are H.264 and their MP4s are outside git. The mocked API of
the browser tests serves that clip as the MP4 of every episode with a
`video` entry, and answers a `Range` of one span as the server does (a
browser cannot seek without it): `bytes=a-b`, `bytes=a-` and the suffix
`bytes=-n` get 206 with those bytes, and a span that starts at or past
the end, or a suffix longer than the clip, gets 416. A test in
`video.spec.ts` holds the mock to that. The captions and the poster are
the episode's own files, so the accessibility scan reads the real video
lectures with a player that plays.

One suite runs against the real server, with no mock:
`apps/web/e2e-preview/video.preview.spec.ts`, run with `pnpm
test:e2e:preview` from `apps/web`. Its config,
`apps/web/playwright.preview.config.ts`, starts `deploy/preview.sh` on
this checkout's courses folder (lane port 60840, or `PREVIEW_E2E_PORT`)
and stops it with SIGTERM when the run ends, so the preview stops its
server and Vite and drops its database. It checks, for MATH 101's vectors
episode, that the campus address sends the MP4 by range (206 with the
right bytes, type and `Content-Range`, 416 past the end), the captions and
the poster; that the lecture page shows the video and its default
captions track, with every cue read by the browser and no transcript on
the page; and, where the browser decodes
H.264, that the real video loads, seeks into the middle by a range
request and shows the caption of that moment. In a browser that does not
decode H.264 the last test checks the failure line instead and says so in
its annotation. The suite is local only: the default suite's `testDir` is
`e2e`, which is all the hosted CI runs, and the hosted CI has no media
folder. It needs what a preview needs, and the episode's MP4 in the media
folder the preview serves (`PREVIEW_MEDIA_DIR` names another).

Not checked by a test, to check by hand in a preview: Escape while the
video is full screen leaves full screen and must not close the window;
captions in Safari, which may follow the system setting; and playback in
the Tauri shells, where the app and the API can be on different origins
(captions would then need `crossorigin` and CORS).

## Practice page

Ticket LLS-100, founder answers of 2026-12-19. The practice check of the
lecture file (`practiceCheck`, at least one question) has a page of its
own, so the lecture is for reading and the Practice page is for trying.

- The address is `/course/:school/:course/:episode/practice`; it opens in
  the Episode window like the other pages, titled "Practice", and its tab
  sits second: Lecture, Practice, Cheat sheet, Flash cards, Formulas,
  Takeaways.
- The short header (the title, then the tabs; see "Short header on the other
  pages"), then the practice check, then one link: "Take the season test: " and
  the title of the season the episode is in, which opens that test in the Test
  window (`docs/specs/practice-tests.md`, "Addresses and the Test window"). A
  published episode is in a published season, whose test the course validator
  requires, so the link always leads to a test. The final exam is not linked
  here (founder 2026-12-19).
- No mark button, and nothing written: no progress on the device or the
  server, no saved answers. A signed out learner sees the same page and is
  not asked to sign in, since nothing on it saves. Progress keeps its
  three parts; the Roadmap row links all six pages, Practice included, and
  shows a mark only for those three (LLS-163, plan item B5).
- No video and no "Before this one": those belong to the lecture.
- Loading, an episode that is not found and a server error show as they do
  on every page.
- One `h1`; nothing scrolls sideways at 390 px or at 1280 px.
- The practice check, as it was on the lecture: each question has a Check
  button and answers at once, in a live region, with "Right." or "Not
  quite." and a "Show the answer" button. Nothing is stored: the answers
  live only while the page is open, so moving to another tab and back
  starts them afresh.

| Kind | The learner | Right when |
| --- | --- | --- |
| `multiple-choice` | picks one choice | its index is `answer` |
| `number` | types a number | it is within `tolerance` of `answer`, either side, inclusive (with room for a float's rounding, which grows with the size of the numbers) |
| `predict-output` | reads the code, types its output | it equals `answer`, ignoring spaces at the end of a line and blank lines before or after; spaces at the start of a line count |
| `order` | puts shuffled steps in order | the order equals `answer` |
| `spot-the-mistake` | picks the wrong line, each shown with its line number | its index is `answer` |

The shuffle of an order question is the same on every visit (seeded by the
question id) and is never already in the right order.

### Typing a number

The practice check and the practice test share one number box
(`apps/web/src/episode/QuestionInput.tsx`) and one reading of what is
typed in it (`apps/web/src/episode/check.ts`), so the two never grade a
reply differently.

Founder ruling, 2026-12-19: a number answer takes a point for decimals,
and a reply that holds a comma is refused, not graded, in the practice
check and on the test page alike. It replaces the rule this section held
before it, which read a comma as a decimal point and digits grouped in
threes both ways, and so marked `1,000` right for an answer of 1 and
`8,500` right for an answer of 8.5.

1. The box is a text input with `inputmode="text"`, which MDN's page for
   `inputmode` describes as the "standard input keyboard for the user's
   current locale". Answers can be negative and fractional, and the same
   page promises a minus key on neither number keypad: `decimal` is "the
   digits and decimal separator for the user's locale", and for `numeric`
   "devices may or may not show a minus key". Which keys the standard
   keyboard shows first is the device's choice; no phone was tested.
2. A number is digits with an optional sign, an optional point for the
   decimals and an optional exponent, with spaces around it ignored: `12`,
   `-700`, `+3`, `0.5`, `.5`, `1e-3`. The minus sign U+2212 is read as a
   minus. A reply is read one way only.
3. A reply that holds a comma anywhere is refused, whatever number it
   could stand for: `0,5`, `1,000`, `2,048`, `8,500`, `1,000,000.5`. It is
   never marked right and never marked wrong. Both pages say the same
   sentence: "Use a point for decimals, like 0.5, and no commas in big
   numbers, like 2048." The practice check says it in place of a mark; the
   practice test counts the question as blank, says the sentence in the
   Submit warning, and names the reply in the review with "Has a comma, so
   not marked." (`docs/specs/practice-tests.md`, "Taking it", items 5, 7
   and 8).
4. Anything else that is not a number (`1/2`, `50%`, `8 slices`) is
   refused too. The practice check answers "Type a number first." and
   marks nothing; the practice test counts the question as blank
   (`docs/specs/practice-tests.md`, "Taking it", items 5 and 7).

## Notes text

LLS-122. The notes of a lecture and the text of the cheat sheet are notes
text: a small subset of Markdown that the course format checks
(`packages/course-format/README.md`, "Notes text", which lists the subset
and every rule that refuses what is outside it). This section states what
the app draws.

- One parser. `NotesText` (`apps/web/src/episode/NotesText.tsx`) reads the
  text with `parseNotes` from `@lelastslice/course-format/notes`, the
  function the validator uses, so a note that passed the validator is
  drawn as its author checked it. The app imports only that module and the
  types from the course format, never its index, which reads files with
  `node:fs`; a unit test checks every import.
- Elements, never HTML. The component builds React elements from the
  parsed blocks. Nothing in a note is given to the browser as HTML, so a
  tag typed into a note shows as text. A unit test checks both.
- Where it draws: each beat's note in the lecture, in the story layout and
  under a video alike; the steps of What this really is; the worked
  example's problem, steps and answer; the Next line; and the three text
  blocks of the cheat sheet, on screen and in print.
- Where it does not: the summary, the story scenes, the cards, the
  practice check, and a figure's alt text and caption are plain, shown as
  written. The validator refuses notes markup in all of them but the
  cards (the README's `plain-prose` rule). A video's captions are drawn
  by the browser, not by the page; the same rule refuses notes markup in
  their cues.
- Long notes are formatted (LLS-134). From 1,500 characters of notes
  text, a lecture's notes hold at least one mark and at least one bullet
  list, numbered list or block quote, and a cheat sheet's text at least
  one mark. Bold and inline code do not count. The validator refuses
  plain notes under the README's `notes-unformatted` rule; only the
  fixture courses `sample` and `example-course` are exempt.

| Notes text | Drawn as |
| --- | --- |
| Paragraph | `p` |
| Bullet list | `ul`, each item an `li` |
| Numbered list | `ol`, each item an `li` |
| Block quote | `blockquote` holding a `p` for each paragraph, set apart by a rule down its left side |
| Bold | `strong` |
| Inline code | `code`, in the monospace token; a long one wraps |
| Mark | `mark`, with the cue of its name, below |

The marks. Each names a meaning, and the meaning is fixed (founder
2026-12-14):

| Name | Meaning | Fill | Cue besides colour |
| --- | --- | --- | --- |
| `term` | A maths term, defined here | basil tint `#D3E4D6` | a `dfn`, bold, with a dotted line under it |
| `kitchen` | A pizza picture word | dough tint `#F4E2BD` | `em`, italic |
| `careful` | A common mistake | tomato tint `#F3D3C9` | `strong`, after the label "Watch out:" |
| `takeaway` | The line to keep | cheese `#F2CF5B` | `strong`, after the label "Takeaway:" |

- Colour is never the only cue. The ink `#2B2B2B` on each fill has a
  contrast from 9.34 to 11.10, but a fill against the window's paper
  (`--paper-light`) has only 1.18 to 1.41, too little to see by. So every
  mark carries its own cue, and each cue shows in grey. The dotted line
  sets a term apart from plain bold when the fill cannot be seen.
- What is read aloud: the labels "Watch out:" and "Takeaway:", as text.
  A term and a kitchen word have no spoken cue. They are a `dfn` and an
  `em`, which a screen reader may or may not announce; their cue is for
  the eye.
- Bold inside a mark that is bold already (a term, a mistake, a takeaway)
  takes a line under it, or it would not show.
- The app writes the labels, as text in the page and not in CSS, so a
  screen reader, a copy and a print all carry them. The names and labels
  come from `MARKS` in the course format, one list for the validator, the
  README and the app.
- Tomato and cheese mean other things elsewhere in the app; in notes the
  label settles it.
- A kitchen mark also has a thin dough ring, so it shows inside the worked
  example, whose box is the same dough tint.
- A mark that wraps keeps its fill and its round corners on each line.
- Print keeps the fills (`print-color-adjust: exact`), and the cheat sheet
  with every construct still prints on one page, A4 and US Letter. On
  paper the rule down a quote's side is ink: dough is 1.7 to 1 on white,
  too faint for a grey print.
- With the answer of the worked example, "Answer:" opens the first
  paragraph; before an answer that starts with a list or a quote it stands
  in a paragraph of its own.
- Text outside the subset cannot pass the validator. If it reaches the
  page all the same, the page does not break: the signs of whatever was
  refused are shown as written (an unknown mark, a mark inside a mark, an
  empty or unclosed one, a heading line), and what is well formed inside
  a refused mark is still drawn. The parser never throws, and reads a
  note in one pass.

The sample course's episode 3 holds every construct, in its lecture and
on its cheat sheet, and the tests draw it: the unit tests in both layouts
and on the cheat sheet, and the browser tests (`e2e/notes-text.spec.ts`)
for each mark's fill, ink contrast of at least 7 and cue, bold inside a
mark, the accessibility gate, 390 px, and print with the quote's rule.
Inside a window axe cannot measure contrast, because the paper's drawn
edge is a pseudo element behind the
text and axe files such text as incomplete; so the browser test measures
each mark's ink against its fill itself, with a control that fails on
faint ink.

## Handout page

- One sheet: The kitchen picture, The mechanism (numbered steps), Formula
  and code, The catch, under the episode title. Its text is notes text,
  drawn as "Notes text" above says.
- Print CSS hides the header, footer, links and buttons, the campus and
  every other window (see "Windows over the campus"), and sets the type so
  the sheet fits one page; episodes 1.1 and 1.2 are also tested in the
  Episode window, with Notes open beside it. Long code lines wrap in
  print.
- The sheet on paper (LLS-138). One print style serves every sheet, with
  no rule for one episode, and none of it applies on screen, apart from the
  code font rule below:
  - The page margin is 10 mm.
  - The season and episode line, the title, the lesson and the summary run
    across the page, in that order. On screen the Cheat sheet page has only
    the title and the tabs, like every page but Lecture, so the season line
    (`.print-kicker`, above the title) and the lesson and summary
    (`.print-head`, below it) only print, hidden on screen (LLS-163, rule
    `print-kicker-above-the-title`). Under them the
    sheet is set in two columns: The kitchen picture and The mechanism
    flow down the first and on into the second, Formula and code runs
    across both, and The catch is split over the two again.
  - Body text is 9pt on a line height of 1.25, and that is the floor for
    it: a sheet is never made to fit by smaller body text or tighter lines.
    The rest is set smaller once, for every sheet: code and inline code
    7.5pt; a caption, a plot's readouts, the season line and the lesson
    line 8pt.
  - A figure is 6 cm wide, centred in the block that holds it (a column,
    or a step of The mechanism), with 3pt under it, under a step's figure
    too (on screen that gap is wider). A figure of the formula
    stands to the right of the formula and the code.
  - A formula wider than the sheet wraps between its parts. Left on one
    line, the browser shrinks the whole page to hold it, and the text
    with it.
  - The sheet keeps 0.5em of room at its right edge. A mark that wraps
    keeps its padding on every line, so the fill of a full line ends up
    to 0.25em past its column; without the room that makes the page
    wider than the paper, and the browser shrinks it.
  - Paper is the same in Chromium on macOS and on Linux, the two that
    were measured; Firefox, Windows and the app's WebKit shells were not,
    and Firefox reads the first rule below as `optimizeLegibility` (MDN,
    text-rendering). The sheet asks for the exact widths of its letters
    (`text-rendering: geometricPrecision`), since without it Linux set
    the same words 2% wider than macOS (measured).
    The code takes the font of its block and not the browser's own
    monospace, which the sheet now has from the general rule for every
    code block, on screen too (LLS-143, "Lecture page"); two fonts on one
    line make the line taller than its line height, by 7% on Linux.
    Measured with both rules, no sheet differs between macOS and Linux
    by more than 0.6 mm of height; without them the sequences sheet ran
    onto a second US Letter page on Linux alone. `e2e/episodes.spec.ts`
    tests both rules.
  - Every real cheat sheet is tested at the width of A4 and US Letter
    and to print on one page of each (`e2e/cheat-sheet-print.spec.ts`),
    apart from math-101 softmax, which runs past one page until LLS-139
    cuts it; the test asserts it still does, so the day it fits the test
    fails until its exemption is removed. Also, `e2e/episodes.spec.ts`
    tests the columns, the floor, the wrapped formula, the gap under a
    step's figure and that the screen keeps one column and its own gap.
    A sheet that does not fit at the floor is cut by its author, with the
    founder; the style is not squeezed for it.
- A "Print this sheet" button, and "Mark cheat sheet read", which records
  `handoutSeenAt`; once marked the page says "Cheat sheet read on" and
  the date (LLS-163).

## Deck page

- One card at a time, front first, with its kind named (What, Why, Put in
  order, Spot the mistake) and "Card 2 of 10" under it.
- Flip with the Flip button, or with Space or Enter while the card has
  focus. The flip button carries `aria-pressed`, the card says which side
  it shows, and the side that turns up is read out. The arrow keys, left
  and right, move between cards while the card has focus; Previous and
  Next buttons do the same. A key pressed with Alt, Control or Command,
  or held down so it repeats, is left to the browser.
- A card may carry a figure (`docs/specs/figures.md`), drawn under its
  text and kept as it is, a moved plot included, when the card is flipped.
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
- "Mark flash cards done" records `deckDoneAt`; once marked the page says
  "Flash cards done on" and the date (LLS-163).

## Formulas page

Ticket LLS-101, founder defaults of section 2 of the implementation plan
(2026-12-21), open until the founder rules on the questions there.

- The address is `/course/:school/:course/:episode/formulas`; it opens in
  the Episode window like the other pages, titled "Formulas", and its tab
  is fifth: Lecture, Practice, Cheat sheet, Flash cards, Formulas,
  Takeaways.
- The short header (the title, then the tabs), then one section
  headed "The formula and its code", with the line under it "One formula
  from this lecture, then the same working as code you can run." It draws the lecture's
  `formulaBesideCode` block exactly as the cheat sheet's "Formula and code"
  does: the formula in TeX, the code with a "Copy code" button, and the
  still figure when the block names one (`docs/specs/figures.md`).
- No mark button, and nothing written: no progress on the device or the
  server. Progress keeps its three parts.
- No video and no "Before this one": those belong to the lecture.
- Loading, an episode that is not found and a server error show as they do
  on every page.
- One `h1`; nothing scrolls sideways at 390 px or at 1280 px.
- Until the founder rules otherwise: the page shows the one formula the
  lecture already holds beside its code, not a separate list of formulas,
  and it does not add formulas beyond what the cheat sheet already shows.

## Takeaways page

Ticket LLS-101, founder defaults of section 2 of the implementation plan
(2026-12-21), open until the founder rules on the questions there.

- The address is `/course/:school/:course/:episode/takeaways`; it opens in
  the Episode window like the other pages, titled "Takeaways", and its
  tab is last in the list above.
- The short header, then the tabs, then one section headed "What to keep from
  this episode". It lists every `takeaway` mark of the lecture's notes in beat
  order, using `takeawaysOf` from `@lelastslice/course-format/notes`: each item
  draws the mark's inline children as notes text, with no `mark` element and no
  "Takeaway:" label and no line naming the beat it came from (LLS-163).
- When the lecture marks no takeaways, only this line shows: "No takeaways
  for this episode yet."
- No mark button, and nothing written: no progress on the device or the
  server. Progress keeps its three parts.
- No video and no "Before this one": those belong to the lecture.
- Loading, an episode that is not found and a server error show as they do
  on every page.
- One `h1`; nothing scrolls sideways at 390 px or at 1280 px.
- Until the founder rules otherwise: only the lecture's takeaway marks
  count, in beat order; the cheat sheet's own takeaways are left out, and
  each line is drawn as the author wrote it, even when it does not stand
  alone as a sentence.

## Entry points

- The Course window: each episode's six pages (Lecture, Practice, Cheat
  sheet, Flash cards, Formulas and Takeaways) are links to their six
  addresses, so each opens the Episode window at that part, or brings it to
  the front showing it; the Course window stays open behind it. The mark
  buttons stay in the Course window, as a quick way to record a part without
  opening it, and are drawn only for a signed in learner: a signed out one
  sees none, and one is not shown while the sign in state loads. The
  row links Practice too (LLS-163, the plan's item B5; this
  replaces the founder's 2026-12-19 line that the Course window has no
  Practice link, which the report of LLS-163 slice 8 flags); the page is
  also reached from its tab and from the lecture's "Practice check" link.
- The Practice page links its season's test; a miss on a test still
  links the lecture that teaches it (`docs/specs/practice-tests.md`).
- The classroom (`classroom.md`): the whiteboard opens today's lecture,
  a bookmarked Cheat sheet folder on the desk its cheat sheet and a Flash
  cards folder its flash cards, each in the Episode window, once the
  camera has flown there (the same `visit` the Registrar's Office uses).
  Back or Forward while the camera is flying stops the flight without
  opening the page, and so does leaving the campus; a link or closing a
  window does not stop it.
  The lecture screen is the roadmap and opens the Roadmap window; it has
  no slides since 2026-11-07.
- The breadcrumb's Campus link closes the Episode window (the address
  goes back to `/`); its course link opens the Course window in front of
  it.
- The sample campus at `/demo` has no episode files, so there the
  whiteboard or a folder only flies the camera to it.

## The desk folder tooltip

Each desk folder in the classroom shows its lesson in a tooltip, so the
campus tells a learner what an episode teaches before they open it.

- Shown on hover by a mouse or a pen and on keyboard focus that the
  browser calls focus visible; never on touch, where a tap opens the
  folder.
- The folder's printed label is its stop number, "1.1". The tooltip
  reads "1.1: lesson", for example "1.1: Logarithms turn products into
  sums".
- It is `aria-hidden`, because the folder's accessible name already
  carries "lesson ..." and a screen reader must not say it twice. The
  known trade off: a screen reader user who tabs to a folder gets a
  tooltip they cannot perceive, so their first Escape only dismisses it.
- It is cleared when the camera moves (a wheel, a drag, a flight), when
  the stage is resized, when the pointer or focus leaves the folder that
  raised it, and when its folder leaves the desk (its bookmark taken
  off). It is kept inside the stage and wraps long lessons.
- Escape dismisses it first, without moving focus and without closing a
  window (WCAG 1.4.13). The next Escape does what Escape does with no
  tooltip, see "Keys" under "Windows over the campus": from a field it only
  leaves the field, otherwise it closes the window that holds focus when
  that is the front one, or else the front window.

## Look and access

- The hand drawn look: the paper cards, wobble borders, tape and marker
  highlight of `apps/web/src/design`, the brand fonts, and a monospace
  token (`--font-mono`) for code, which every code block is held to by
  `e2e/code-font.spec.ts`.
- Readable type: body text at 1.15rem with a line height of 1.55; one
  track is held to 46rem wide, and side by side each track takes half the
  page.
- Works at 390 px and at 1280 px wide with nothing overflowing the
  window: its body scrolls up and down, never sideways.
- Reduced motion: the card flip and every transition are instant.
- Keyboard and screen reader: the window is a non modal dialog named by
  its title bar (the tab name alone, such as "Lecture"; the episode title is
  the `h1` inside), described, on the Lecture page only, by the lesson line
  "Logarithms turn products into sums" that sits under the `h1` in Scroll and
  inside the intro, shown on page 1 only, in Pages; inside it
  one `h1`, a heading per beat and block, a breadcrumb `nav` and an
  episode `nav` between the six pages (the current one marked
  `aria-current="page"`), labelled controls, live regions for feedback, and
  visible focus.
- Every interface string is ASCII, with no dash glyph and no hyphen joining
  two words; a unit test renders every page and checks each string.

## Previewing a draft

`deploy/preview.sh` runs a private copy of the app against any courses
folder, such as a draft episode's worktree. A demo lane has one fixed
port, so its links stay put. The campus is served on that port and the
server listens on the next port, the lane port plus 1. `--port 60100`
serves the campus at `http://localhost:60100/` with the server on 60101.
A second lane can use 60200, and its server then listens on 60201.

```sh
deploy/preview.sh --port 60100 /path/to/worktree/courses
```

It validates the folder with `packages/course-format` and stops on any
error. It builds the server with cargo and runs the binary cargo built,
wherever `CARGO_TARGET_DIR` or a cargo config puts it. It gives the server
a database of its own: `lls_preview_` plus a hash of the folder's path,
made by `lelastslice-server db ensure`. A database of its own matters
because the catalogue load replaces the whole catalogue: two servers
sharing one database would show each other's courses. It starts the
server on the lane port plus 1 with that folder as `COURSES_DIR`, starts
Vite on the lane port, listening on `127.0.0.1`, with `--strictPort`,
proxying to that server, and, once both processes it started are still
running, the server log shows its own listening line and the Vite log
shows its ready line, and the server and both campus addresses
(`127.0.0.1` and `localhost`) answer, prints a link to every episode's
lecture page, such as
`http://localhost:60100/course/mathematics/essential-maths/logs-turn-products-into-sums/lecture`.

The server log line that counts is its own listening line: the word
listening, then `127.0.0.1` and this preview's server port. A listening
line for any other port is not this server. The preview then prints no
links. It keeps waiting, and then it stops.

The server check, the two campus page checks (`127.0.0.1` and
`localhost`) and the catalogue check each
give up after 5 seconds. A listener that accepts and never answers
cannot hang the start. The start waits about a minute and then stops,
saying the server or Vite did not answer. If the catalogue does not
answer, it says the catalogue did not answer.

- The lane port is required (`--port PORT` or `--port=PORT`). It must
  be an integer from 1024 to 65534. The courses folder may come before
  or after the options. A value that is not a whole number, is below
  1024, or is above 65535 is refused. 65535 is refused too, because the
  server port would be 65536.
- If the lane port or the server port is already taken, the preview
  stops before it takes the folder lock or starts anything. A port is
  taken when a bind on `127.0.0.1`, `::1`, `0.0.0.0` or `::` fails
  because the address is in use (`EADDRINUSE`) or the bind is not
  permitted (`EACCES`). `EADDRNOTAVAIL` and `EAFNOSUPPORT` are ignored,
  so a machine with no IPv6 still works. A listener on the wildcard
  counts, including one owned by root or another user, and so does any
  listener `lsof` reports when `lsof` is installed. The preview does not
  move to another port. When `lsof` is installed and
  `lsof -nP -iTCP:<port> -sTCP:LISTEN` sees a listener, the message is
  `refused: port N is taken by NAME (pid PID)`. When `lsof` is installed
  but sees nobody, the message is `refused: port N is taken (its holder
  is not visible to lsof)`. When `lsof` is not installed, the message is
  `refused: port N is taken (lsof is not installed)`.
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
- The server's `MEDIA_DIR` (episode video, LLS-99) is the main checkout's
  `media` folder, found through git: a linked worktree uses the checkout
  that holds the git common dir, and a main checkout or a copy with no
  repository uses its own root. `PREVIEW_MEDIA_DIR` names another folder,
  by an absolute path to a folder that exists; anything else is refused.
  An episode rendered in a lane lands in that lane's own `media` folder, so
  preview it with `PREVIEW_MEDIA_DIR` set to that folder. `--plan` prints
  the folder as `media:`.
- A start never drops another preview's database: lock records live under
  each session's own `TMPDIR` and an idle server pool holds no connection,
  so the preview cannot tell a live database from an orphan.
  `lelastslice-server db orphans` lists the `lls_preview_*` and
  `lls_test_*` databases with no connection (list only, it drops nothing)
  and `.claude/bin/sweep.sh` reports them. A session removes only a
  database it started, with `db drop`.
- One preview of a folder runs at a time. A second would share its
  database and drop it under the first when it stops, so a lock
  (`$TMPDIR/lls-preview-<hash>.lock`, holding the preview's pid) refuses
  it. The lock goes when the preview stops; a lock whose pid no longer
  runs counts as free.
- The server and Vite run with clean environments. The server gets only
  `BIND_ADDR`, `COOKIE_SECURE`, `COURSES_DIR`, `DATABASE_URL`, `HOME`,
  `MEDIA_DIR`, `PATH` and `SITE_ORIGIN`, plus any key `--env-file` adds from the
  allowlist below. Vite gets only `API_TARGET`, `HOME`, `PATH` and
  `TMPDIR`. No setting in the shell reaches either process, so Google,
  Apple and the fake payment provider stay off. Sign in by email stays
  off unless the env file sets `SMTP_HOST`. Sign in by passkey stays on,
  for `localhost`, and a mark made signed out is refused with a prompt to
  sign in, so sign in first to save progress.
- `--env-file FILE` adds `KEY=VALUE` lines from that file to the server
  environment only. A blank line is skipped, and so is a line whose first
  non blank character is `#`. The value is the text after the first `=`.
  Values are literal. Nothing strips a quote or an inline comment, and a
  later line for the same key replaces an earlier one. A value that starts
  with a quote, or that ends in whitespace, is refused by the file's name
  and its line number. A value is never printed. The file may set only
  `INVITE_EMAILS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_TLS`, `SMTP_USERNAME`,
  `SMTP_PASSWORD` and `MAIL_FROM`. Any other key is refused by name,
  including a key the preview sets itself (`BIND_ADDR`, `COOKIE_SECURE`,
  `COURSES_DIR`, `DATABASE_URL`, `HOME`, `MEDIA_DIR`, `PATH`,
  `SITE_ORIGIN`). A
  malformed line is refused by the file's name and its line number. A
  missing file is refused by its path. The refusal happens before the
  lock, the database or either process. `--plan` lists the keys that came
  from the file and not their values. The start launches the server and
  Vite in the background, and each is a
  background process that the command replaces (only the database drop
  runs in a subshell). Its environment is built from the names only, so a
  value is not placed on a command line. That replacing needs
  `process.execve`, which Node has from 22.15 or 23.11 (still
  experimental there, so the script hides its warning). Without it the
  preview refuses by name before it starts the server.
- `deploy/preview.sh stop --port N` stops the preview that was started
  on lane port N. The start records the lane port, the courses folder,
  the preview pid and that process's start time, the server and Vite
  pids and their start times, the database name and the wall clock start
  time, in the lock folder. The process start time is `ps -o lstart=` in
  the C locale and UTC, or on Linux the start tick from `/proc`. Stop
  sends SIGTERM only when that start time still matches and the command
  line is exactly the one recorded at start, so a preview started as `cd
  deploy && bash preview.sh` is found too. The command line is read with
  `ps -ww`, so a narrow terminal width (`COLUMNS`) cannot cut it. The
  script traps SIGTERM the same way it traps Ctrl+C, so the preview's
  own trap stops the server and Vite and drops its database. A preview
  started in the background ignores SIGINT, which is why stop does not
  send it. The validator, the cargo build and `db ensure` run where that
  trap can fire at once. Stop waits up to 20 seconds for the preview pid
  to exit and for both ports to be free, and then says so. If the
  preview pid is still running when those 20 seconds are up, stop says
  that pid is still finishing. Stop considers every record that names
  the lane port: a proven preview wins, then an orphan, and a stale
  record never hides either. A record that fails the start time or
  command check is stale. Stop removes it and does not signal the pid.
  It removes a record only if the pid and start time files still hold
  what it read: it renames the folder to a name of its own, compares
  them once more, and only then deletes it, or puts the folder back. A
  start that remakes the folder in the instant between that last compare
  and the rename is the one window left. If the folder cannot be put
  back, the tombstone is left where it is (it may hold a live record), a
  warning names its path, and the removal fails. `list` removes a
  tombstone left by a stop that died between the rename and the delete,
  once it is older than the grace period and its pid is not running. If
  that pid is still running, stop refuses it as not a preview and leaves
  it alive. With no proven preview, stop checks the lane port and the
  server port (the lane port plus 1). A foreign process on either port
  is named and is not killed. If nothing is listening on either port,
  and stop did not refuse a live pid, it says so and exits 0. Only if
  the preview pid is already dead, and the recorded server pid or the
  recorded Vite pid is still that same process (the same start time, and
  a command line for `lelastslice-server` or for Vite) and `lsof` shows
  that it still holds the record's port, the record is an orphan of a
  preview that was killed outright. A live preview pid is never taken
  for an orphan. Stop signals those pids, drops the recorded database,
  and removes the record. When `lsof` is not installed, that proof
  cannot be made, so the pids are not signalled and the record is
  removed as stale.
- `deploy/preview.sh list` prints one line for each preview that is still
  running:
  `port N folder PATH pids SHELL,SERVER,VITE started TIME`.
  That is the lane port, the courses folder, the pids and the start time.
  A record whose preview pid is dead, while its server or Vite is still
  the recorded process and still holds the record's port, is listed with
  `orphaned` on the end and is not removed. That proof needs lsof.
  Without `lsof` no pid is proven to hold a port, so a record whose
  preview pid is dead is removed and is not listed. A record whose preview
  pid is still running but is not proven to be that preview, such as a
  pid that was reused by some other program, is not removed, so the one
  preview per folder lock stays. It is shown as a line ending in
  `unproven: run deploy/preview.sh stop --folder FOLDER`, and a start
  refused by it names the same way out. Any other record that is not this
  preview is removed and is not listed.
- `deploy/preview.sh stop --folder FOLDER` removes the record of that
  one folder's preview and nothing else. It signals nothing and never
  touches another folder's record, so it is the way out of a record that
  blocks a start when its pid was reused by another program (`stop
  --port N` would end a different folder's proven preview that names the
  same port). It acts only when the record's preview pid is dead or is
  not proven to be a preview. It refuses a proven preview, an orphan and
  a start in progress, and names `stop --port N` for the first two. When
  nothing is recorded for the folder it says so and exits 0. A courses
  folder is recorded and looked up by one normalised form: an existing
  folder by `cd -P` and `pwd -P`, so a symlink and its real path are one
  folder, and a missing one with its trailing slashes dropped and its
  parent resolved the same way when the parent exists. An empty
  `--folder` is refused.
- The page address is `localhost` rather than `127.0.0.1`, because the
  passkey library refuses an IP address as the site, and the server's
  `SITE_ORIGIN` names `localhost`. Vite itself listens on `127.0.0.1`
  (`--host 127.0.0.1`, never `0.0.0.0` or `::`, which would open the
  preview to the network). Measured on 2026-12-11 (LLS-104): with
  `--host localhost` the campus listened on `::1` only, `127.0.0.1` got no
  answer, and Safari failed to open the `localhost` address (observed by
  the curriculum session). Binding `127.0.0.1` makes both addresses
  answer. The campus answers on both
  `http://localhost:PORT/` and `http://127.0.0.1:PORT/`; signing in works
  only on the `localhost` address, because the server's Origin check and
  the passkey site are `localhost`. The start waits for both addresses to
  answer.
- The folder defaults to the `courses` folder of the checkout the script
  lives in, so a draft worktree's own copy of the script previews that
  worktree.
- `deploy/preview.sh --plan --port PORT [FOLDER]` prints the folder, the
  database name and host, the server binary, the campus port and the
  server port, the names in the server's and Vite's environments, the
  keys from an env file and who holds the lock, and starts nothing.
  `bash deploy/preview.test.sh` tests the script, mostly through it; CI
  runs it in the server job, where `PREVIEW_TEST_DATABASE_URL` also lets
  it check that both accepted hosts connect.
- The script needs a Node that runs TypeScript files directly, as the
  validator does (CI uses Node 26; the same Node probes whether a port
  is taken), the web app's packages installed with `pnpm install`,
  cargo (it looks in `~/.cargo/bin` and
  `/opt/homebrew/opt/rustup/bin` too) and that Postgres running. `lsof`
  is optional. When it is installed it names whatever holds a taken
  port, and when it is not the preview still stops and says so.

## Out of scope

- The practice test page is built (LLS-70) and has its own spec,
  `docs/specs/practice-tests.md`; this spec covers only what the two
  share, the number box ("Practice page", "Typing a number"), where
  windows open ("Windows over the campus") and the Practice page's link
  to the season test ("Practice page"). Timed tests, and scores kept
  on the device (LLS-71), are not built.
- A link from a takeaway line to its beat in the lecture.
- The cheat sheet's own takeaways on the Takeaways page.
- More than one formula on the Formulas page for an episode.
- A Practice link on the Roadmap, and storing practice answers.
- The TA, and the classroom canvas: later slices.
- Storing practice check answers or card reviews.
- Showing an episode's facts and sources on the pages.
- Gating paid courses.
- Swipe gestures between story scenes.
