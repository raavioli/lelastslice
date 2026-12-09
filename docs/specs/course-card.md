# Course card fields

Status: spec for LLS-67, 2026-12-08, piece 3a of the M1 plan
(`docs/m1-plan.md`). The course card on the campus shows a course's code,
a short summary and a kitchen picture. This slice puts the three in
`course.json` and serves them in `/api/catalogue`. The card itself is
LLS-68.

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
