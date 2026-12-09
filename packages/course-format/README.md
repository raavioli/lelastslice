# @lelastslice/course-format

The contract every Le Last Slice course rests on: JSON Schemas (draft
2020-12) for each file of a course package, and a validator that checks
each file against its schema and the rules that join the files together.
The app loads only packages that pass it. This is format version 1.

## Layout

A campus folder holds `campus.json` and one course package per subfolder.
Subfolders without a `course.json` are not packages and are skipped, so a
course folder can keep its plan and story guide beside the package.

```text
<campus>/
  campus.json                     schools, their lattice slot, course order
  <course>/                       folder name is the course slug
    course.json                   prerequisites, seasons and episodes in order, sources
    roadmap.json                  every season of the plan, its stops to come; optional
                                  unless a season has no published episode
    test.json                     the course's final test, once any episode is published
    seasons/<season>/test.json    that season's test, one per season with a published episode
    episodes/<episode>/
      ticket.json                 the verified facts
      lecture.json                the episode page
      handout.json                the cheat sheet
      deck.json                   the flash cards
      figures/<name>.svg          still figures the lecture, handout and deck name
```

Episodes sit in one flat `episodes/` folder rather than under their
season: episode slugs are unique in the course, so moving an episode to
another season changes only `course.json`, and a final test question can
name any episode by slug alone.

`examples/minimal/` is a complete campus folder with one school, one course,
one season, two episodes, a season test and a final, all placeholder text.
Its episode 1 carries a still figure and a vector plot.

## The files

Each schema lives in `schemas/` under the same name as the file it checks;
`schemas/common.json` holds the shared definitions.

| File | Purpose |
| --- | --- |
| `campus.json` | Every school: slug, title, its `slot` on the campus lattice, and its course slugs in the order the school shows them. Carries `formatVersion`. |
| `course.json` | Slug, title, school slug, `formatVersion`, `prerequisites` (course slugs, `[]` for none), the optional card fields `code`, `summary` and `kitchenPicture` with its alt text (see "Course card fields" below), seasons in order, and each season's episodes in order. Each episode has its story `title`, its `lesson` (the maths lesson name in plain words, at most 60 characters), and its sources: an id, a title, a kind (`course-article` or `primary-source`), and a url, a citation, or both. |
| `ticket.json` | The episode's verified facts. Each has a stable id, the statement, and the ids of the sources that back it. Every other episode file cites facts by these ids. |
| `lecture.json` | The episode page: a one line summary; the story as scenes and the notes, each in the six beats (`coldOpen`, `theTrick`, `whatThisReallyIs`, `formulaBesideCode`, `theCatch`, `next`); a worked example with real numbers inside `whatThisReallyIs`; the formula beside the code; `needs` links; a practice check; and an optional `video` entry (see "Episode video" below). |
| `handout.json` | The cheat sheet: `kitchenPicture`, `mechanism`, `formulaAndCode` and `theCatch`, each citing facts. |
| `deck.json` | Flash cards of kind `what`, `why`, `order` or `spot-the-mistake`. An `order` card carries `steps` in the right order; the others carry a `back`. Each card cites facts. |
| `test.json` | A practice test bank: one per season with a published episode, and a final per course once any episode is published. `questions` holds the questions; each carries its answer, the episode it comes from and the fact in that episode's ticket it rests on. The optional `timeLimitMinutes`, a whole number of 1 or more, means the test can be taken timed with that limit or untimed; without it the test is untimed only. A practice check question in `lecture.json` has the same shape without `episode`, since it comes from its own episode. |

Question kinds, in tests and in a lecture's practice check. Each kind
requires its own fields and rejects the fields of the other kinds:

| Kind | Fields | answer |
| --- | --- | --- |
| `multiple-choice` | `choices` | index of the right choice, from 0 |
| `number` | `tolerance` | the number; a reply within `tolerance` either side is right |
| `order` | none | the steps in the right order; the app shuffles them |
| `spot-the-mistake` | `lines` | index of the wrong line, from 0 |
| `predict-output` | `code` | the exact output |

Every fact a piece of text states is cited by id. A story scene lists the
facts it states and may list none when it states none; every note,
handout block and card cites at least one; the `next` note cites none,
because it only points at the next episode.

## Roadmap

`roadmap.json` is the whole plan of a course, so the app can draw every
season before its episodes are written. Each season has its `title`, the
`room` of the story it happens in, and its `stops` in order. A stop is
either `{ "episode": "<slug>" }`, an episode `course.json` publishes, or
`{ "title": ..., "lesson": ... }`, one still to come, which the app shows
but cannot open. When an episode is published, its stop changes from the
second form to the first; episodes are published in the order of the
plan, since a published stop may not follow one still to come, and across
seasons, since a season is published only after every earlier one
(`season-out-of-order`). The file
is required when any season has no published episode (see Planned courses
below); otherwise it is optional, and a course without one shows only what
`course.json` lists.

## Planned courses

A planned course is a course whose plan exists before any episode does:
`course.json` lists its seasons, each with `"episodes": []` (it still needs
at least one season), and `roadmap.json` lists the stops of those seasons,
all of the `{ "title": ..., "lesson": ... }` form, so the app shows every
stop as Coming soon. A course may be part planned: some seasons published,
others with `"episodes": []`. Seasons are published in plan order: a season
has published episodes only when every earlier season has, so the planned
seasons are the last ones (`season-out-of-order`). A season with no published
episode needs no
`seasons/<season>/test.json`, and a course with no published episode at all
needs no final `test.json`; a season with a published episode, and a course
with any, still need theirs. Each season with no published episode needs an
entry in `roadmap.json`, at the same place in its `seasons` list, or
`planned-season-no-stops` refuses it; an entry always has at least one stop,
since the schema of `roadmap.json` refuses an empty `stops` list.
Publishing the first episode of a season adds its folder and its season
test, and changes its stop to the `episode` form; only the first episode of
the whole course also adds the final test.

## Figures

A lecture or handout passage can carry one figure under its text, in an
optional `figure` key: every story scene; the notes of `coldOpen`,
`theTrick` and `theCatch`; each step of `whatThisReallyIs` and of its
worked example; `formulaBesideCode`; and every handout block and
mechanism step. A flash card in `deck.json` may carry one too. Tests stay
text: a figure on a test question is refused. The passage's `facts` cover
the figure. The full design
is `docs/specs/figures.md`.

A still figure is an SVG file the episode keeps in `figures/`:

```json
{
  "kind": "still",
  "file": "two-arrows.svg",
  "alt": "Two arrows from one corner, nearly level.",
  "caption": "Optional."
}
```

Write it by hand, or export it plainly (in Inkscape, save as "Plain
SVG", which drops Inkscape's own namespaces): one `svg` root in the SVG
namespace with a `viewBox`, at most 512 KiB, drawing elements only. No
script, no `foreignObject`, no image, link or animation, no event
handler, no `href` or `url()` except to `#name` in the same file, no
`data:` URL, and styles plain: no `@` rule, comment, escape,
`animation`, `transition` (with or without a vendor prefix) or loading
function such as `image-set()`. A `metadata` element is fine if it holds
only text and an `id`.
The app shows it as an image, so it prints on the cheat sheet as drawn;
an image cannot use the app's web fonts, so name a fallback font for any
text and keep words few.

A vector plot is drawn by the app from data. The learner can drag any
tip marked `draggable`, with a pointer or with the arrow keys, and the
readouts follow:

```json
{
  "kind": "vectorPlot",
  "alt": "Arrow a lies flat; arrow b, which you can drag, points up and right.",
  "axes": {
    "x": { "label": "cheese", "min": -1, "max": 5 },
    "y": { "label": "basil", "min": -1, "max": 4 },
    "grid": 1
  },
  "vectors": [
    { "id": "a", "label": "a", "x": 4, "y": 1, "colour": "tomato", "draggable": false },
    { "id": "b", "label": "b", "x": 2, "y": 3, "colour": "basil", "draggable": true }
  ],
  "readouts": [
    { "kind": "length", "of": "b" },
    { "kind": "cosine", "between": ["a", "b"] }
  ],
  "arcs": [{ "between": ["a", "b"] }],
  "snap": true
}
```

- `axes`: a label and a range per axis, holding 0, and the grid spacing.
  Both axes share one scale, so angles look as they are.
- `vectors`: one to four arrows from the origin; `colour` is `tomato`,
  `basil`, `olive` or `ink`.
- `readouts` (optional): `length` `of` one vector; `angle` (degrees),
  `cosine` or `dot` `between` two.
- `arcs` (optional): mark the angle `between` two vectors.
- `snap` (optional): tips land on whole numbers; the ranges and starting
  tips must then be whole numbers too.

`alt` is required on both kinds and `caption` is optional; they, the
axis labels and the vector labels follow the prose rule: printable
ASCII, no dash glyph, no double hyphen, no hyphen joining two words.

## Episode video

A lecture may carry an optional `video` entry: `file` (a media key to the
MP4, which lives outside git), `captions` (a `.vtt` file in the episode
folder), `poster` (an image in the episode folder) and `durationSeconds`
(greater than 0). The full rules, and rules 32 and 33 below, are in
`docs/specs/episode-video.md`.

## Campus slots

The campus is a lattice of island slots (spec doc-5, "Lattice and
slots"). A school's `slot` is its place on that lattice: `{ i, j }`,
two whole numbers, either of which may be negative. The lattice has no unit
in pixels or SVG; the app decides how far apart two slots are drawn.

Every school has a `slot` (rule `campus-slot`). The schema leaves the
key optional, so that this rule, and not the schema, reports a school
without one: a schema failure stops the campus rules from running, and
a key the schema required would only ever be reported as `schema`. Two
schools may not share
one (rule `slot-duplicate`). Two slots are reserved for islands that are
not schools, and no school may take them (rule `slot-reserved`): `0, 0`,
the hub, and `1, 0`, the sports island.

The app draws each school on the island at its slot. Courses inside a
school are always laid out by the app, in the school's `courses` order.

## Prerequisites

`prerequisites` in `course.json` lists the slugs of the courses a learner
should take first, with no repeats; `[]` means none. Each names another
course of the campus. The courses together form a graph with no loop:
course A needing B while B needs A, directly or through others, is an error.

## Course card fields

`course.json` may carry three optional fields for the course card; the
spec is `docs/specs/course-card.md`. `code` is two to six capital letters,
a space and three digits (`MATH 101`). `summary` is one line of plain text
of at most 280 characters, with no control character. `kitchenPicture` is
an object `{ "file", "alt" }`: the file name of an SVG in the course
folder's `figures/` folder, checked by the same `figure-file` and
`figure-safety` rules as a still figure, and its alt text, which is
required. The rule `card-prose` holds the `summary` and the picture's
`alt` to printable ASCII with no dash glyph, no double hyphen and no
hyphen joining two words, as `lesson-prose` does a lesson name. Any other
key is still refused.

## Cross file rules

The validator checks these after the schemas. A file that fails its schema
is left out of these checks, so fix schema errors first and run it again.
Each error names its rule.

1. `format-version`: `formatVersion` in `campus.json` and `course.json` is
   one this validator supports (1). Episode files and tests follow the
   version of their `course.json`.
2. `missing-file`: every episode in `course.json` has its `ticket.json`,
   `lecture.json`, `handout.json` and `deck.json`; a campus folder has its
   `campus.json`.
3. `unknown-fact`: every fact id cited in a lecture, handout or deck is in
   that episode's ticket, and every test question's fact is in the ticket of
   the episode the question names.
4. `unknown-episode`: every test question names an episode of the course; in
   a season test, an episode of that season.
5. `unknown-source`: every source id a fact cites is among that episode's
   sources in `course.json`.
6. `duplicate-slug`: slugs are unique within their scope: schools and
   course slugs in the campus, seasons and episodes in a course; and a
   course is listed by one school, once.
7. `duplicate-id`: ids are unique within their scope: sources in an episode,
   facts in a ticket, cards in a deck, questions in a test or a practice
   check.
8. `unknown-course`: every course a school lists has a folder holding a
   `course.json`.
9. `unknown-school`: the school a `course.json` names is in `campus.json`.
10. `unlisted-course`: that school lists the course.
11. `school-mismatch`: no other school lists it instead.
12. `folder-slug`: in a campus folder, a course folder's name is its slug.
13. `campus-slot`: every school has a `slot`. The schema does not require
    the key; this rule does. Reported on the school.
14. `unknown-needs`: every `needs` link names a course and an episode in it.
    A single course package checks only links into itself.
15. `answer-range`: a `multiple-choice` or `spot-the-mistake` answer points
    at one of its choices or lines.
16. `orphan-folder`: every folder in a course's `episodes/` and `seasons/`
    is an episode or a season in its `course.json`, so a typo or a renamed
    slug cannot leave files the app never loads.
17. `missing-test`: every season in `course.json` with a published episode
    has its `seasons/<season>/test.json`, and a course with any published
    episode has its final `test.json`. A season with no published episode,
    and a course with none, need no test.
18. `slot-duplicate`: no two schools share a slot. Reported on the later
    school's `slot`.
19. `unknown-prerequisite`: every prerequisite names a course of the campus.
    A single course package cannot see the campus and skips this check.
20. `self-prerequisite`: no course lists itself as a prerequisite.
21. `prerequisite-cycle`: the prerequisites of all courses never loop. The
    message names the loop, such as `a -> b -> a`, and the error sits on the
    prerequisite that closes it.
22. `figure-file`: a still figure's file is in the episode's `figures/`
    folder, a regular file and not a link, inside the course folder once
    every link on its way is followed, at most 512 KiB, UTF 8, and an
    SVG: one `svg` root in the SVG namespace with a `viewBox`. A missing
    file is reported on each passage naming it; a problem inside the file
    is reported once, on the file.
23. `figure-safety`: the SVG holds only drawing elements, no event handler,
    no `href` or `url()` but to `#name`, only CSS functions that load
    nothing, no `javascript:` or `data:` URL (after character references
    are decoded), no `@` rule, CSS comment, CSS escape, `animation` or
    `transition` in a style, nothing but text in a `style` element, no
    doctype, `CDATA` or processing instruction, no namespace but SVG and
    XLink, no `xml:` attribute but `xml:space` and `xml:lang`, and at most
    100 `use` elements, none of something that holds another `use`. The
    first 50 problems of a file are listed, then a count.
24. `figure-plot`: each axis range has `min` below `max` and holds 0; at
    most 40 grid spaces (41 lines) across the longer axis; neither axis
    more than three times the other; every tip inside the ranges; a
    `between` names two different vectors; no readout or arc given twice;
    with `snap`, whole numbers for range ends and tips.
25. `unknown-vector`: a readout or arc names vectors of its plot. A vector
    id used twice in a plot is `duplicate-id`.
26. `figure-prose`: a figure's `alt`, `caption`, axis labels and vector
    labels are printable ASCII with no dash glyph, no double hyphen and no
    hyphen joining two words.
27. `lesson-prose`: an episode's `lesson` in `course.json` is printable
    ASCII with no dash glyph, no double hyphen and no hyphen joining two
    words. The schema holds it to 1 to 60 characters. The check runs even
    for an episode whose slug is a duplicate. The same rule holds the
    `lesson` of a stop still to come in `roadmap.json`.
28. `roadmap-mismatch`: where a course has a `roadmap.json`, it has at
    least as many seasons as `course.json`; each of those seasons carries
    its `course.json` title, and its published stops (the ones naming an
    `episode`) are that season's episodes in `course.json` order, ahead of
    every stop still to come, so a stop has one number, such as 1.3, on the
    map and in `course.json`. Seasons past the last one in `course.json`
    hold only stops still to come.
29. `slot-reserved`: no school's `slot` is `0, 0` (the hub) or `1, 0` (the
    sports island). Reported on the school's `slot`.
30. `planned-season-no-stops`: a season in `course.json` with
    `"episodes": []` has an entry in `roadmap.json`, at the same place in
    its `seasons`. It refuses a missing `roadmap.json` (every such season is
    reported, on `roadmap.json` at `/seasons/<n>`) and a `roadmap.json` with
    no entry at that place. It does not refuse an entry with an empty
    `stops` list: the schema does, under `schema`, since every entry needs at
    least one stop. A season is planned by its own `episodes` list.
31. `season-out-of-order`: a season has published episodes only when every
    earlier season in `course.json` has some, so the published seasons are
    a prefix of the list: planned seasons come last. Published, published,
    planned is valid; planned, published and published, planned, published
    are refused. Reported on `course.json` at `/seasons/<n>` of each season
    that is published after a planned one.
32. `video-file`: a lecture's `video` captions and poster files exist by
    exact name as regular files in the episode folder, with no link on the
    path and the real path inside the course folder.
33. `video-captions`: the captions file is WebVTT.

Parse failures are reported under `json` and schema failures under `schema`.

Every prose text (story titles, the lesson, lecture and handout text)
must start and end with a visible character, so blank text and stray
leading or trailing spaces are schema failures. A code listing's `source`
keeps its indentation and closing newline but must hold a visible
character.

## Validate

From the repository root:

```sh
node packages/course-format/src/cli.ts validate packages/course-format/examples/minimal
```

The package's bin is `course-format validate <dir>`. Give it a campus folder
or a single course folder (one holding `course.json`). It prints each error
as `file#pointer: message [rule]`, with the file relative to `<dir>`, and
exits 1 if there are any, 0 if there are none, and 2 on a usage mistake.

From code:

```ts
import { validatePackage } from '@lelastslice/course-format'

const errors = validatePackage('courses') // [{ file, pointer, message, rule }]
```

The sources are TypeScript run directly by Node's type stripping, so there
is no build step; it is run and tested on Node 26, the version the repo
uses.

## Develop

```sh
pnpm --filter @lelastslice/course-format test
pnpm --filter @lelastslice/course-format typecheck
```

Each test breaks one thing in a copy of the minimal example and asserts the
one error it causes. `test/validate.test.ts` covers each cross file rule and
each schema constraint. `test/closed.test.ts` is generated from the example:
it drops every key that is not optional, adds a stray key to every object,
and gives every question the fields of the other kinds. Keep the example
holding every kind of question, card and figure, or that coverage shrinks.
`test/figures.test.ts` covers the figure rules and `test/svg.test.ts` the
SVG checker. `test/kit.test.ts` runs that checker over every SVG in the
illustration kit, `brand/illustrations/kit`, so the kit stays fit to copy
into a figure.
