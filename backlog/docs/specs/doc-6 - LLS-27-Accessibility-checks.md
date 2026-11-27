---
id: doc-6
title: LLS-27 Accessibility checks
type: specification
created_date: '2026-11-15 15:26'
---

Status: spec for LLS-27, 2026-11-13. The browser suite scans every
address of the app with axe, and the states listed under Scope, and fails
on what a learner cannot get past. It is a floor, not
proof: axe finds what a machine can find, and the keyboard and wording
rules of `classroom.md` and `episode-pages.md` still hold on their own.

## Scope

The scan runs in the Playwright suite, in
`apps/web/e2e/accessibility.spec.ts`, against the production build that
the suite serves.

1. The addresses of the app live in one place,
   `apps/web/src/routePaths.ts`. The route table in
   `apps/web/src/routes.tsx` is built from it, and a unit test fails when
   the two differ. The test compares full addresses, so a route nested
   under another is seen as `admin/notes`, never as `notes` alone: an
   index child counts as its parent's address, and a parent that draws a
   page of its own counts as well as its children.
2. The pages scanned live in `apps/web/e2e/routes-list.ts`. Each entry
   names the route it covers and one real address for it. A test fails,
   naming the route, when a route has no entry, and when an entry names a
   route that is gone.
3. A route with a parameter is scanned with real content: every course
   on the live campus and every episode of it, each with its lecture,
   cheat sheet and flash cards. No course is left out. The sample course
   is served to learners on the live campus like any other, so it is
   scanned too; its second episode holds the only figures. A test fails,
   naming the pages, when a course or an episode that the catalogue
   serves has a page that is not scanned.
4. The campus is scanned at `/`, at every window address, at every place,
   at `/demo` and at an address that is not found.
5. One lecture, named in the test, is scanned again after a practice
   check has been answered wrongly and again after it has been answered
   rightly, so the feedback a learner sees is checked too. The right
   answer is read from the course, not written into the test.
6. Every scan waits for the map to stop moving and for the fonts to load,
   so it reads the colours the learner sees.
7. The season tests have no address yet: a test shows only as a prop on
   the campus. When a route serves one, the two lists above gain it and
   the scan covers it.
8. Four states that have no address of their own are scanned at `/`:
   the campus while it loads, the campus when it cannot load, the campus
   with no school, and the error page (`ErrorPage` in
   `apps/web/src/pages.tsx`) inside the header and footer. Each is
   reached by what the server answers for the catalogue, the way a
   learner would reach it: an answer held back, a 503, an empty list of
   schools, and an answer with no list of schools, which makes the campus
   throw while it draws. The shipped app gains no route that exists only
   to break. None of these states draws a campus, so no exclusion
   applies to them.
9. The live campus is scanned once more as a returning learner finds
   it, at `/`, with the cheat sheet and the flash cards of one episode
   bookmarked, so the two folders lie on the desk of that course. The
   test names the episode, and bookmarks it the way a learner does: with
   the Bookmark buttons of the Roadmap window. Every other scan starts
   from a device that holds no notes, no bookmarks and no progress.
   Every scan except the one of item 13 runs signed out: the server
   answers that nobody is signed in.
10. Every scan above runs on a wide screen, 1280 by 800, with its
    windows open. Two layouts of the window layer are drawn only
    otherwise, and are scanned on their own. On a wide screen, `/notes`
    is scanned with its window minimised, so the "Minimised windows"
    tray and its button are on the page. On a phone, 390 by 844, where
    a window is a full height sheet and the "Open windows" tabs switch
    between sheets, three pages are scanned: `/`, `/notes` with its one
    tab, and two windows open, once with each of them in front.
11. Not scanned: on a phone, every address other than the three of
    item 10, so the places, the Roadmap, the lecture, the cheat sheet
    and the flash cards are scanned only on a wide screen; any screen
    width other than those two; a tray that holds more than one
    minimised window; the error page drawn when the layout itself fails
    (`RootError`, the same page in a frame of its own), which no server
    answer reaches; the live campus with the learner's own progress
    (lessons marked done, today's lesson moved on) and with any bookmark
    other than the two of item 9; and the other states inside a page.
    Of the flash cards, those are the back of every card other than
    the two of item 12, the front of every card after the first other
    than that order card, an order card whose steps the learner has
    moved, and the end of every deck other than that one. Of the
    Meditation Room, they are a session that is paused, stopped or
    finished. Of a learner who is signed in, they are these:
    signed in, every address other than `/registrar`, each of which
    draws the account badge in its header; the Account view and the
    badge on a phone; and the notices of the Account view, which are
    a passkey added, a passkey that could not be added and a sign out
    that fails. There are more, such as an episode that is loading or
    fails to load, a sign in that fails, a course address that names
    no course, and the notes window before the campus has loaded. This
    list is not complete: a state is scanned only when an item above
    names it. A folder bookmarked on any other
    episode carries the Label in Name fault described under Exclusions,
    and no exclusion names it, so it fails the day it is scanned. The
    rules of `classroom.md` and `episode-pages.md` still hold for these
    states on their own.
12. Two pages are scanned again in states a learner reaches by
    pressing the page's own buttons, on a wide screen. The flash cards
    of the episode named in the test are scanned four more times: with
    the first card turned over, so its answer is read on the tint of
    the back; on the first order card of that deck, with its steps and
    the buttons that move them; on that card turned over, with its
    verdict and the right order; and on the screen that ends the deck,
    once every card is marked known. The Meditation Room is scanned
    once more while a session runs, with the lengths locked, Stop live
    and the breath spoken. The test asserts each state before its
    scan: the card's name ends in `back`, the list is on the card, the
    closing words are shown, the lengths are locked. So a scan never
    passes on the face the page loads with. The test fails when the
    named deck no longer opens on a card with a written back, or no
    longer holds an order card.
13. `/registrar` is scanned once more signed in, on a wide screen. The
    server names a learner who has an email, one role and two ways to
    sign in, so the Registration window draws the Account view in
    place of the sign in form, and the header draws the account badge
    in place of "Sign in". The test asserts the "Your account"
    heading, the learner's email, the Sign out button and the badge
    before the scan, so the scan never passes on the sign in form.

## Standard

The scan runs the axe rules tagged `wcag2a`, `wcag2aa`, `wcag21a` and
`wcag21aa`: WCAG 2.1 at levels A and AA. The best practice rules and the
WCAG 2.2 rules are not part of the gate yet. A control plants one fault
for each of the four tags, so a tag dropped from the list fails the
suite.

The suite uses `@axe-core/playwright` 4.14.0, which brings `axe-core`
4.14.0.

## Gate

| Impact | What happens |
| --- | --- |
| critical | the test for that page fails |
| serious | the test for that page fails |
| moderate | noted on the test as an annotation; the test passes |
| minor | noted on the test as an annotation; the test passes |

A failure names the page, the rule, the impact and the element. An
annotation names the same four.

Items that axe marks as needing review ("incomplete") do not fail the
suite, so a green run is not a claim that a page is fully accessible.

No rule is switched off, for one page or for all of them. Every scan
goes through one axe run, and a control reads that run back: the rules
it ran are those filed under violations, passes, incomplete and
inapplicable, and they must hold every rule that the installed axe
lists for the four tags and has not held back itself. A rule switched
off fails the suite, naming the rule. That control reads the axe run
itself. It does not read what the gate keeps of the run, so it does
not see a rule whose findings are dropped after the run; the only
code that drops a finding is the impact filter and the `ALLOWED`
table, and controls 1 to 5 and 7 to 9 below guard those.

Every scan covers the whole document. The axe run is given no include
and no exclude, so no part of a page is left out of it: a region is
never skipped, and an exclusion lives only in the `ALLOWED` table
below. A control plants a fault inside a window and fails when the run
no longer reaches it.

## Exclusions

An exclusion lets one rule pass on one element while another ticket
rewrites that element. It lives in the `ALLOWED` table of
`apps/web/e2e/axe.ts`, one line each, with the owning ticket.

1. An exclusion names one element exactly: a campus button by its full
   `data-id`, compared with `=`. It never matches by a part of an id, so
   the same fault on a new course, a new desk or a new button still
   fails. A test fails, naming the line, when a line of the table is
   not that selector whole: the drawing, every button of it, a part of
   an id, or a second selector after the first.
2. An exclusion names the campus it belongs to, live or sample. It
   applies only on pages that draw that campus: every window address
   draws the live campus behind the window, `/demo` draws the sample
   campus, and the not found page draws none.
3. An exclusion covers a node only when the node is that element, or
   sits inside it, and the rule matches too. Any other rule on that
   element still fails, and the same rule anywhere else on the page
   still fails.
4. An exclusion is allowed only for `apps/web/src/iso` and
   `apps/web/src/windows`, and only while a ticket that rewrites the
   element is open and records the fault. A test reads the ticket each
   line names from `backlog/tasks` and fails, naming the ticket, when
   it is not there (a Done ticket swept to `backlog/archive/tasks`, or to `backlog/completed` before Backlog.md 1.54, is not),
   when its status is Done, or when its text does not hold the id of
   the axe rule. So a ticket cannot close, or drop the fault from its
   scope, while its lines stay.
5. An exclusion whose rule no longer fires on its element fails the
   suite and names its ticket, so it is removed when the fix lands. So
   does an exclusion that names no element of its campus, or more than
   one. The
   check runs on the first scanned page that draws its campus: `/` for
   the live campus, `/demo` for the sample one. A line for a folder
   that lies on the desk only once it is bookmarked says so, and is
   checked on the campus of Scope item 9.

All eighteen exclusions today are one fault, WCAG 2.5.3 (Label in
Name), rule `label-content-name-mismatch`, owned by acceptance
criterion 9 of LLS-45: a button drawn on the campus map paints words
that its spoken name does not hold, so a learner who speaks the painted
words to voice control does not reach it. Each selector is
`.iso svg g.hit[role="button"][data-id="<id>"]`, with the id below.

| Campus | Kind | Ids |
| --- | --- | --- |
| live | whiteboard | `sample-school/sample/whiteboard/whiteboard/9`, `mathematics/essential-maths/whiteboard/whiteboard/9` |
| live | lecture screen | `sample-school/sample/lecture/screen/1`, `mathematics/essential-maths/lecture/screen/1` |
| live, bookmarked | cheat sheet folder | `mathematics/essential-maths/desks/season-1/logs-turn-products-into-sums/sheet` |
| live, bookmarked | flash cards folder | `mathematics/essential-maths/desks/season-1/logs-turn-products-into-sums/cards` |
| sample | whiteboard | `<course>/whiteboard/whiteboard/9` for each of the five courses below |
| sample | lecture screen | `<course>/lecture/screen/1` for each of the five courses below |
| sample | cheat sheet folder | `ai-engineering/large-course/desks/s1/s1-e4/sheet` |
| sample | flash cards folder | `ai-engineering/large-course/desks/s1/s1-e4/cards` |

The five sample courses are `sample/sample-course`,
`sample/second-course`, `ai-engineering/large-course`, `maths/algebra`
and `maths/geometry`.

| Kind | What is painted | What the name says | Remove when |
| --- | --- | --- | --- |
| whiteboard | "Today's lesson", the lesson, "Open lesson" | "Whiteboard: today's lesson, ..." | the name holds the painted words as painted |
| lecture screen | "Roadmap" and the season numbers | "Roadmap: 32 stops, 0 done, ..." | the season numbers are hidden from the name, or held in it |
| cheat sheet folder | the episode number and "Cheat": "1.4 Cheat" on the sample campus, "1.1 Cheat" on the live one | "Cheat sheet: 1.4, ..." | the name holds the painted words, or the paint matches the name |
| flash cards folder | the episode number and "Cards": "1.4 Cards" on the sample campus, "1.1 Cards" on the live one | "Flash cards: 1.4, ..." | the name holds the painted words, or the paint matches the name |

## Negative controls

The suite carries its own proof that the gate can fail. The controls
are of two kinds.

Controls 1 to 5, 7 to 9 and 14 plant a fault in a loaded page and
read it back through `violationsFor`, the function the gate uses.

The other five do not go through that function. Control 6 plants a
fault and reads it in the findings of the scan, before the gate cuts
them down. Control 11 reads the axe run itself. Control 13 plants
links and counts them in the page; it does not read what axe reports
on them. Controls 10 and 12 plant nothing and load no page: they
check the text of a ticket and the text of a selector. They sit
outside the group that loads the not found page before each control,
so a fault in that page cannot fail them, and the suite checks for
each that the browser is still on its blank first page.

1. An image with no alt text is reported as `image-alt`, critical.
2. A link with no name is reported as `link-name`, serious.
3. A page whose two language attributes disagree
   (`html-xml-lang-mismatch`, moderate) and a retired role
   (`aria-deprecated-role`, minor) are seen by axe and are not reported
   as failures. Each is noted on the test as an annotation that names
   its impact, the page, the rule and the element.
4. Of two faults of one rule, the one inside an exclusion passes and the
   one outside it still fails; inside the exclusion, a fault of another
   rule still fails.
5. A button planted outside the campus drawing, with painted words its
   name does not hold, still fails under the real `ALLOWED` table.
6. An exclusion that matches nothing is seen as stale.
7. Three copies of an excused campus button still fail under the real
   `ALLOWED` table: one with an id that shares nothing with it, one
   with the excused id and words in front of it, and one with the
   excused id and words behind it. So an exclusion compares the whole
   id: loosening `=` to `$=`, `^=`, `*=` or `|=` fails the suite.
8. An exclusion for one campus excuses nothing on a page that draws
   another campus, or none.
9. One fault for each tag of the standard is reported: `image-alt`
   (`wcag2a`), `color-contrast` (`wcag2aa`),
   `label-content-name-mismatch` (`wcag21a`) and `autocomplete-valid`
   (`wcag21aa`). The tag list holds those four tags and no more.
10. An exclusion is reported as having no owner when its ticket is not
    on the board, when its ticket is Done, and when its ticket does not
    name its rule; an open ticket that names the rule owns it.
11. A run with `button-name` switched off is reported as not running
    it, and the run of the gate is reported as running every rule of
    the standard.
12. An exclusion typed as `.iso`, as every campus button, as a part of
    an id, or as a named button with a second selector behind it is
    refused; the selector of one named button is not.
13. An exclusion whose selector names two elements, or none, is seen;
    one that names one element is not.
14. An image with no alt text planted inside the window of `/notes` is
    reported as `image-alt`, critical, and the node reported sits
    inside the window. The other controls plant at the end of the
    page, outside every window, so this is the one that fails when the
    run is narrowed to leave the windows out.

Each line that carries a rule in `apps/web/e2e/axe.ts` is tagged
`// rule: name`. Deleting any one of them turns the suite red. The
five presses that reach the states of Scope item 12 are tagged the
same way in `apps/web/e2e/accessibility.spec.ts`: without the press,
the state is not drawn and its test fails before the scan. The plant
of control 14 is tagged there too: without it, the control finds no
fault and fails. So is the answer that names the learner in the scan
of Scope item 13: without it, the sign in form is drawn and the test
fails before the scan.
