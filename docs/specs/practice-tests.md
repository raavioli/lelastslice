# Practice tests

Status: spec for tickets LLS-69, M1 piece 4a, and LLS-70, M1 piece 4b. The
question bank is a format file, `packages/course-format/schemas/test.json`;
this spec says how the server hands it out and how the web app's test page
gives it to a learner, untimed.

## Routes

| Route | Serves |
| --- | --- |
| `GET /api/courses/{course}/seasons/{season}/test` | that season's `seasons/<season>/test.json` |
| `GET /api/courses/{course}/test` | the course's final, `test.json` in the course folder |

Both answer `200` with `application/json`: the test's JSON, serialised
again, compactly, with no field added or removed. Like episodes, every test is read
once at startup into the `Content` struct, held serialised in memory, and
served whole; nothing is read from disk per request.

## The 404 rules

A miss answers `404` with the body `{"error": "test"}`, for each of these:

- an unknown course;
- an unknown season;
- a season with no published episode (a planned season): it has no season
  test, even where a stray `test.json` sits in its folder, which the server
  does not hold;
- a course with no published episode: it has no final, even where a stray
  `test.json` sits in its folder;
- a season or course whose `test.json` is absent. The validator's
  `missing-test` rule, not the server, requires the file, so the server
  starts and answers `404`.

A `test.json` the server holds that is not a JSON object, or is not a
regular file (a folder, or a link to nothing; a link to a regular file is
followed), refuses the load, as an episode file does. A stray bad file in
a planned season is never read.

## Answers reach the client

The served test carries every question's `answer`. A practice test is self
study: the learner's device checks the answers, as the practice check of an
episode does (`docs/specs/episode-pages.md`, "Practice page", the practice
check bullet), and the
server stores nothing and grades nothing in M1. Hiding the answers would
need a round trip per question and would add nothing, since the course is
public content and no score decides anything. If a later slice grades on the
server (the `test_attempt` and `test_score` rows of `docs/erd.md`), it
revisits this decision and says so in this spec.

## The test page

Ticket LLS-70, founder answers of 2026-12-14. The page takes a test untimed;
a bank's `timeLimitMinutes` is not read yet (the timed test is LLS-71).

### Addresses and the Test window

| Address | Opens |
| --- | --- |
| `/course/:school/:course/seasons/:season/test` | that season's test |
| `/course/:school/:course/test` | the course's final exam |

Both open the Test window over the campus, the sixth kind of window
(`docs/specs/episode-pages.md`, "Windows over the campus"): one window, which
shows one test at a time, named `Season test: <season title>` or
`Final exam: <course title>`, and `Season test` or `Final exam` until the
catalogue has loaded. It is a dialog that is not modal, named by its title
bar, and its page has one `h1` with the same words. It opens the first time
in the reading place, where the Episode window opens, and like it keeps to
that place as the space changes until the learner moves or resizes it. A
window opened for the first time while the Test window shows there (open,
not minimised, not maximised) opens beside it on the right, as it does
beside the Episode window, when there is room for one: at 1280 px Notes
starts at 826 px, right of a test that ends at 810 px, not over it. On a
phone it is a full height sheet with its own tab.
The page is loaded on demand, like the episode pages. The window manager
saves the open test with the other windows under `lls.windows.v1`; saved
state from before this window existed loads with the Test window closed.

The Roadmap window links to both (`docs/specs/classroom.md`, "The Roadmap
window"). Each episode's Practice page links the test of its season, "Take
the season test: " and the season title, and not the final exam
(`docs/specs/episode-pages.md`, "Practice page"; founder 2026-12-19,
LLS-100).

### The draw

A test is a fresh draw from the bank the server sent: up to 20 questions,
spread across the bank's episodes. The draw takes one question from each
episode in turn, the episodes in a shuffled order, until it holds 20 or the
bank is empty, so every episode of the bank has a question whenever the bank
has 20 episodes or fewer, and no episode has two more than another unless it
ran out. The drawn questions are shown in the bank's order. A bank of 20
questions or fewer is given whole. The draw is worked out from a seed, so the
same seed gives the same test; "Take a new test" picks a new seed.

### Taking it

Above the questions the page says where it is and what it holds:

- A breadcrumb, a navigation landmark named "Breadcrumb", of three items:
  a link "Campus" to `/`, which closes the Test window as any return to
  the campus does; a link named for the course, to its Roadmap at
  `/course/:school/:course`, named "Roadmap" until the catalogue has
  loaded; and "Season test" or "Final exam", which is not a link and is
  marked as the current page.
- Under the title, one line: "20 questions, drawn from the 126 of this
  test." when the bank holds more than the draw, and "5 questions." (or "1
  question.") when the bank is given whole; then "No clock. Nothing is
  checked until you submit."

1. While the bank loads the page shows a status line, "Loading the test...".
2. A test the server does not have (the 404 rules above), or a course the
   catalogue does not list in that school, shows the not found message
   inside the window.
3. Any other failure shows an alert, "Could not load this test", with the
   reason and a "Try again" button that asks again. No answer in about five
   seconds, or a body still arriving after about thirty once the answer has
   started, is such a failure, with "The server did not answer in time" as
   its reason.
4. Each question is a group named "Question 3 of 20", with the same inputs
   as the practice check on an episode's Practice page (`apps/web/src/episode/QuestionInput.tsx`),
   for every question kind of the format. Nothing is checked until the
   learner submits. Beside the Submit button a line counts, "0 of 20
   answered".
5. A question is blank while it has no choice picked or nothing typed. A
   number box that holds text which is not a number ("8 slices", "1/2",
   "50%") is blank too, exactly as the practice check refuses it with
   "Type a number first." (`docs/specs/episode-pages.md`, "Practice page",
   "Typing a number"). So is a number box whose reply holds a comma
   ("0,5", "1,000", "2,048"): by the founder ruling of 2026-12-19 a number
   takes a point for decimals and a reply with a comma is refused, not
   graded, here and in the practice check. One rule serves both pages,
   `isEmpty` in `apps/web/src/episode/check.ts`, so the line beside Submit
   does not count such a box as answered and its reply is never right. An
   order question can never be blank: its steps always stand in some order,
   so it counts as answered from the start, and the order it starts in is
   never the right one.
6. Enter in a number box, or on a choice, does not submit the test. Only the
   Submit button does.
7. Submitting with blanks is allowed, and a blank counts as a miss. A press
   of Submit with blanks left only says how many, "2 questions have no
   answer.", with a link to the first of them and a "Submit anyway" button,
   brought into view under Submit. Where a blank is a number box holding
   a reply with a comma, the warning adds "Use a point for decimals, like
   0.5, and no commas in big numbers, like 2048." Where one holds other
   text that is not a number, it adds "Words in a number box do not count:
   type a number, like 12 or -0.5." With both, the words sentence comes
   first. Which of the two sentences the warning says is settled at the
   press of Submit, from what the boxes hold then, and stays so until the
   next press: a number half typed ("-", ".", on the way to "-0.5") adds
   no sentence and takes none away. Every further press of Submit with
   blanks left says the warning again and brings it into view again. The
   warning is said in an alert that is on the page, empty, from the start,
   and its words are put in afresh at each press, so a screen reader hears
   them each time. While it shows, its count follows the answers. Once no
   blank is left the warning goes and Submit submits; a box emptied after
   that says nothing until Submit is pressed again.
8. Once submitted the inputs lock, and focus moves to the score, "Your
   score: 14 of 20". Under it a review lists every question in text: its
   number and its prompt, whether it was right ("Right.", "Not quite.",
   "Not answered.", "Not a number." for a number box left holding text
   that is not one, or "Has a comma, so not marked." for a number box left
   holding a reply with a comma, each of the last two with the text shown
   as the learner's answer), the
   learner's answer, and for a miss the right answer (a number with its
   tolerance, as "Show the answer" words it) and a link
   `Lecture: <episode title>` to the lecture of the episode the question
   comes from. The link is `Lecture` alone until
   the catalogue names the episode. It opens the Episode window; the Test
   window stays open behind it and keeps its score.
9. "Take a new test" draws again, clears the answers and moves focus to the
   title.

### What is kept

The seed, the answers and whether the test was submitted are kept in
`sessionStorage`, one entry per test: `lls.test.v1:<course>/season/<season>`
for a season's test and `lls.test.v1:<course>/final` for the final exam. A
slug holds no slash, so a season slugged `final` has an entry of its own,
apart from the final exam's. A reload or a closed window brings the same
test back with its answers or its score. "Take a new test" replaces the
entry. Nothing is sent to the server and nothing outlasts the browser tab;
scores and history on the device come with a later slice (LLS-71).

### Access

Every control is reached and used from the keyboard: the choices are radio
buttons, the steps of an order question move with their Up and Down buttons,
and the review is plain text and links. A number box is a text input with
`inputmode="text"`, the standard keyboard for the learner's locale, not a
number keypad, which need not carry a minus key
(`docs/specs/episode-pages.md`, "Practice page", "Typing a number"). The page
does not scroll sideways at 390 px or at 1280 px. On screen it keeps to a
reading column of at most 52rem, in the middle of a window wider than that,
so a maximised Test window does not run a prompt the whole width of the
screen. `apps/web/e2e/accessibility.spec.ts` scans every test
of every course on the live campus, and `apps/web/e2e/testpage.spec.ts`
scans the scored state.
