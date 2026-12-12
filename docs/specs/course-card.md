# Course card fields

Status: spec for LLS-67, 2026-12-08, piece 3a of the M1 plan
(`docs/m1-plan.md`). The course card on the campus shows a course's code,
a short summary and a kitchen picture. This slice puts the three in
`course.json` and serves them in `/api/catalogue`. The card itself is
LLS-68, 2026-12-11, piece 3b: "The card in the Roadmap window" below.

## The three fields

All three are optional in `course.json`, and the course stays closed: any
other key is still refused (`additionalProperties` false). A course with
none of them validates exactly as before.

| Field | Shape | Example |
| --- | --- | --- |
| `code` | A string matching `^[A-Z]{2,6} [0-9]{3}$`: two to six capital letters, one space, three digits. | `"MATH 101"` |
| `summary` | Plain text of 1 to 280 characters, counted as characters (code points, not bytes). The first and last character are visible: not whitespace, not a control or format character (so no zero width space). No character is a control character (no line break, tab or NUL), a line or paragraph separator (U+2028, U+2029) or a lone surrogate. | `"Maths for people who cook."` |
| `kitchenPicture` | An object with two required keys and no others. `file`: the file name of an SVG, a slug followed by `.svg` (`^[a-z0-9]+(-[a-z0-9]+)*\.svg$`), held in the course folder's own `figures/` folder, `courses/<course>/figures/<file>`. `alt`: what the picture shows, for a screen reader, text that starts and ends with a visible character. | `{ "file": "kitchen.svg", "alt": "A pizza cut into slices." }` |

A summary of exactly 280 characters is accepted and one of 281 is refused.
The schema is `packages/course-format/schemas/course.json`.

The picture is the course's memory hook, not decoration, so it needs alt
text. It is named as a still figure is (`docs/specs/figures.md`, "still"):
a file name, not a path, so it cannot climb out of the folder. The
difference is the folder: an episode's figures live under
`episodes/<episode>/figures/`, the course's picture under
`<course>/figures/`.

The summary pattern closes the character gaps of a plain non whitespace
check. `title` and the other free text fields of the format still have the
pre existing gap that a lone surrogate passes their pattern; this slice
does not widen to them.

## Validator

1. `figure-file` and `figure-safety`, the same two rules that check a
   still figure (`docs/specs/figures.md`, "Validator rules"), run on the
   kitchen picture, with the one function that checks every other course
   SVG (`figureFiles` in `packages/course-format/src/validate.ts`, and
   `checkSvg` in `src/svg.ts`). The file must exist, be a regular file
   inside the course folder (a link, or a link in the path, that leads out
   is refused), be at most 512 KiB, be UTF 8 and be a safe SVG with a
   `viewBox`. A missing file is reported as `the course has no
   figures/<file>` at the pointer `/kitchenPicture/file` of `course.json`;
   an unsafe or malformed SVG is reported against the file itself.
2. `card-prose`: the `summary` and the picture's `alt` are learner facing
   prose, so they are printable ASCII with no dash glyph, no double hyphen
   and no hyphen joining two words, the repo's prose rule, as for
   `lesson-prose`. The schema's character rules for the summary hold
   first; this rule is the stricter one the validator adds. A summary with
   an em dash (U+2014) in it is refused.

## Server

The catalogue is read from the database, so the card fields are four
nullable columns of `courses` (migration `m20261208_000012_course_card`:
`code`, `summary`, `kitchen_picture`, the file name, and
`kitchen_picture_alt`). A load writes them from `course.json`, and a
course without a field leaves its column empty. A JSON `null` is read as
absent.

The server checks only what it must to load and serve safely. `code`,
`summary`, the picture's alt and its closed shape (no other key) are the
validator's, which CI runs over `courses`. The server does need the shape to
read the file: a `kitchenPicture` that is not an object with `file` and
`alt` stops the load with a parse error saying "an object with file and
alt". It checks:

- no NUL character in `code`, `summary`, the picture's file name or alt:
  Postgres refuses a NUL in text, so the load fails at once with an error
  naming `course.json` and the field, not a database error;
- the picture's file name is a slug followed by `.svg`, and the file is a
  regular file, not a link itself, whose real path is inside the course
  folder, at most 512 KiB, as for a still figure.

A refused file stops the server starting and names it.

`GET /api/catalogue` gives each course the keys `code`, `summary` and
`kitchenPicture` when `course.json` has them, and leaves each key out when
it does not: absent, never `null`. `kitchenPicture` in the answer is an
object `{ "src": "/api/courses/<course>/kitchen-picture", "alt": "..." }`.
The catalogue's other fields and their order do not change, and the query
count stays at five.

`src` is an address, not the file name, as a still figure's is, because the
app draws the picture as an image and an image needs an address, and
inlining the SVG would put its bytes in every catalogue load (the
reasoning of `docs/specs/figures.md`, "Server").

`GET /api/courses/{course}/kitchen-picture` serves the file whole. The
server reads it once at startup, in the same read as the episode content.
The answer carries the headers of a still figure: `Content-Type:
image/svg+xml`, `X-Content-Type-Options: nosniff`, the same
`Content-Security-Policy`, an `ETag` and `Cache-Control: public,
max-age=300`, and a matching `If-None-Match` answers 304. A course with no
picture, a course that does not exist, and any other path under the
address (`/kitchen-picture/` and `/kitchen-picture/{*rest}`) answer 404
`{"error":"figure"}`. As for a figure, the server runs no safety check of
the SVG; that is the validator's, which CI runs over `courses`.

## The card in the Roadmap window

The Roadmap window (`docs/specs/classroom.md`, "The Roadmap window"), at
`/course/:school/:course`, shows the course card under the course title
and the school, before the season test picker. The card is
`apps/web/src/windows/CourseCard.tsx`.

1. The card shows the `code`, the `summary` and the kitchen picture, each
   only when the catalogue has it. The picture is an image whose address
   is the catalogue's `src` and whose alt text is the catalogue's `alt`.
2. A course with no card field and no prerequisite has no card at all: no
   box and no empty heading. Every course in `courses/` is like this
   today, so the card first shows when a course gains a field or a
   prerequisite.
3. A course with prerequisites has a "Requires" heading and a list under
   it, one item for each prerequisite, in the order the catalogue sends
   them. The card does not sort. The server sends them in the database's
   order: it reads the prerequisite edges back sorted by slug under the
   database's collation, which is not plain code unit order (under
   `en_US.utf8`, `abb` comes before `ab-c`). A server ticket will pin
   the order with `COLLATE "C"`. A course with prerequisites and no card
   field shows the list alone.
4. A prerequisite that the catalogue serves is a link to
   `/course/<school>/<slug>`, the school being the prerequisite's own.
   The link text is the course title alone.
5. A prerequisite that the catalogue does not serve is plain text, its
   slug, with no link: it has no window to open and no title to show.
   This cannot happen in the running app today, because the server
   refuses to load a prerequisite that is not a course and the campus
   layout refuses a catalogue with one (`buildCampusLayout`); the card
   handles it all the same, and a unit test holds it.
6. Following a Requires link shows that course in the same window, and
   the address follows by a new step in history, so Back returns to the
   course the learner came from.
7. When the window changes course while focus is in it, or after focus
   dropped to the page because the link that held it is gone, focus moves
   to the title of the course now shown. The title is the level 3 heading
   of the window; it takes focus from a script and is not a Tab stop. So
   a keyboard learner stays in the window, a screen reader reads the new
   course, and the next Tab goes on from the title. This holds for a
   Requires link and for Back after one. Each course has a title element
   of its own, so the move is a real one every time, Back straight after
   a link included: focus left on one element whose words changed fires
   no focus event, and a screen reader would say nothing. It does not
   apply when the window opens, or when a course is opened from the
   campus: then the window itself takes focus, as before
   (`docs/specs/episode-pages.md`, "Keys").
   Whenever the window changes course, its body scrolls back to the top,
   so the new course starts at its title however far the last one was
   scrolled. The page behind the window does not move.
8. The picture is never wider than the card, whatever width and height
   the SVG gives itself, so it does not push a window or the phone sheet
   sideways. It is at most 220 pixels wide and 220 high, its border
   included, and keeps its shape. Beside the words in a wide window, it
   drops under them in a narrow one.
9. Headings in the window step down one level at a time: the window title
   (level 2), the course title (level 3), then "Requires", the season
   test picker and "Roadmap" (level 4).

Not in this slice: card fields on the real courses, a card on the map or
the whiteboard, "Required by", a done state for a prerequisite, an author
order for Requires, and dropping "MATH 101:" from a title once the course
has a code.

### Tests

- `apps/web/src/windows/CourseCard.test.tsx`: the fields and the alt
  text, nothing for a bare course, the link addresses, the unknown slug as
  plain text, placement, following a link, focus and Back.
- `apps/web/e2e/course-card.spec.ts`: the same in a browser on the real
  catalogue, where the sample course is served with a card
  (`serveCardCourse` in `apps/web/e2e/fixtures.ts`; no course file
  changes), a picture drawn 2400 wide staying inside a window and the
  phone sheet at no more than 220 pixels wide, beside the words in the
  window and under them on the sheet, and a picture drawn three times as
  tall as wide staying no more than 220 high.
- `apps/web/e2e/accessibility.spec.ts`, "the Roadmap window with a course
  card": the axe scan with the card showing, and the heading levels.
- `apps/web/src/episode/fixture.test.ts`: the catalogue the web tests
  compose equals the server's golden file
  (`server/tests/fixtures/catalogue.golden.json`), the order of its
  prerequisites included, and carries the card fields as the server does.
  The fixture sorts prerequisites by code unit, which matches the server
  only while two slugs differ before any hyphen.

The rules tagged in the code, each with a negative control
(`.github/scripts/rule-control.mjs`): `no-card-without-content`,
`kitchen-picture-has-alt`, `unknown-prerequisite-is-plain-text`,
`followed-course-takes-focus`, `each-course-has-its-own-title`,
`changed-course-starts-at-top` and `fixture-prerequisites-sorted`.
