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
Its episode 1 carries a still figure, a vector plot and a function plot.

## The files

Each schema lives in `schemas/` under the same name as the file it checks;
`schemas/common.json` holds the shared definitions.

| File | Purpose |
| --- | --- |
| `campus.json` | Every school: slug, title, its `slot` on the campus lattice, an optional `hidden` flag, and its course slugs in the order the school shows them. Carries `formatVersion`. |
| `course.json` | Slug, title, school slug, `formatVersion`, `prerequisites` (course slugs, `[]` for none), the optional card fields `code`, `summary` and `kitchenPicture` with its alt text (see "Course card fields" below), seasons in order, and each season's episodes in order. Each episode has its story `title`, its `lesson` (the maths lesson name in plain words, at most 60 characters), and its sources: an id, a title, a kind (`course-article` or `primary-source`), and a url, a citation, or both. |
| `ticket.json` | The episode's verified facts. Each has a stable id, the statement, and the ids of the sources that back it. Every other episode file cites facts by these ids. |
| `lecture.json` | The episode page: a one line summary; the story as scenes and the notes (notes text, see "Notes text" below), each in the six beats (`coldOpen`, `theTrick`, `whatThisReallyIs`, `formulaBesideCode`, `theCatch`, `next`); a worked example with real numbers inside `whatThisReallyIs`; the formula beside the code; `needs` links; a practice check; and an optional `video` entry (see "Episode video" below). |
| `handout.json` | The cheat sheet: `kitchenPicture`, `mechanism`, `formulaAndCode` and `theCatch`, each citing facts. Its text is notes text. |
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

## Notes text

The notes of a lecture and every text of the cheat sheet are notes text: a
small, checked subset of Markdown. In `lecture.json` that is each `text`
under `notes`, and the worked example's `problem`, step `text` and
`answer`. In `handout.json` it is each `text`. The schemas name these
`notes`, in `schemas/common.json`. Every other text is plain and shown as
written: the summary, the story scenes, a card, a question, alt text and a
caption, and the captions file. Which of these the validator checks for
stray markup is under `plain-prose` below.

The parser never throws, and reads a text in one pass with no recursion,
so its work grows with the length of the text; the tests hold it to 100,000
characters of each sign in well under two seconds.

One parser, `src/notes.ts`, reads notes text for the validator and for the
app (`parseNotes`), so a note that passes is drawn as its author checked
it. It imports nothing, so a browser can load it; the app imports
`@lelastslice/course-format/notes` and `/types`, never the index, which
reads files with `node:fs`.

Blocks. A blank line ends a block, and so does a line of another kind. A
line ends with a line feed, a carriage return, or both.

| Block | Written as |
| --- | --- |
| Paragraph | Lines of text. A line break inside it is a space. |
| Bullet list | Lines that start with a dash and a space. One level; an item holds text only. |
| Numbered list | Lines that start `1.`, `2.`, `3.` and a space, counting from 1. One level; an item holds text only. |
| Block quote | Lines that start with `>` and a space. Paragraphs only, one level; a bare `>` line starts its next paragraph. |

Inline, inside any block:

| Part | Written as |
| --- | --- |
| Bold | `**words**`: whole words, with no space just inside either pair of asterisks |
| Inline code | A backtick, the code, a backtick. Nothing inside is read as markup. |
| Mark | `==name:words==`. It names a meaning, never a colour. |

The marks. The app picks the fill and adds the cue, so colour is never the
only signal, and it writes the label: do not type "Watch out:" yourself.

| Name | Meaning | The app draws |
| --- | --- | --- |
| `term` | A maths term, defined here | A basil tint; a definition (`dfn`), bold with a dotted line under it |
| `kitchen` | A pizza picture word | A dough tint; italic |
| `careful` | A common mistake | A tomato tint; bold, after the label "Watch out:" |
| `takeaway` | The line to keep | Cheese yellow; bold, after the label "Takeaway:" |

How to use them, in every course. Mark a `term` once in each file, the
lecture and the cheat sheet, where it is first defined there, not each
time it comes back in that file. Give each beat of the lecture, and each
block of the cheat sheet, at most one `takeaway`. Mark a common mistake as
`careful` and a pizza picture word as `kitchen`. Leave most lines
unmarked: a mark used on most lines means nothing. Inside one text, a run
of steps goes in a numbered list and parallel cases in bullets; each item
of a `steps` array is already drawn as a numbered step, so its text does
not start with its own number. Every notes text, of the lecture and of the
cheat sheet, is written this way from the first draft.

`takeawaysOf` in `src/notes.ts` lists every `takeaway` mark of a lecture's
notes in beat order, with each mark's inline children and plain text.
The app's Takeaways page draws that list.

Bold and inline code may sit inside a mark, and a mark inside bold. A mark
does not sit inside a mark. A mark may run over a line break, and may close
with `==` on a line of its own. Inside a mark, `==name:` opens another
mark, and is refused, whatever the name and whatever comes before it.
There is one way out: a name that is not a mark's, hard against the text
before it and with a space after its colon, is text after the closing
sign, so `==kitchen:slice==s: two` closes where it should.

These stay as written, because the notes already use them or because they
mean nothing here: an underscore (`v_1`, and `_word_` is not emphasis), a
`*` with a space on either side of it (`3 * 4 * 5`), square brackets
(`[|V| x d]`), a `<` before a space or a digit (`x < 5`), a `>` inside a
line, bars at the start of a line, a backslash (there are no escapes) and
an entity such as `&amp;`, which shows as those five characters. A single
`*` with a visible character after it is refused only when a later single
`*` has one before it, as in `*word*` or `2*3 and 4*5`; one such `*` alone,
as in `2*3`, stays as written. A `<` before a letter, a `==` and a `**`
are read as markup, so in prose they go in inline code: write
`` `'<f'` ``, `` `a == b` `` and `` `x**2` `` in backticks.

Everything else is refused, each under its own rule, reported at the text.
A quote's lines and a list item's text are checked by the same rules as
any other line, so `- # Title`, `- - flour` and `- > said` are refused.

| Rule | Refuses |
| --- | --- |
| `notes-heading` | A heading (`#`), a line of three or more `=` or two or more `-`, or a rule across the page (`___`, `***`, `- - -`, with any spaces between). The page writes the headings and draws its own rules. |
| `notes-html` | Raw HTML: a `<` before a letter, `/`, `!` or `?`. |
| `notes-link` | A link, `[words](address)`, whatever brackets or code its words hold, or a link definition. Nothing in the address is then read as markup, up to its closing bracket or, with none, its first space. |
| `notes-image` | An image, `![alt](file)`. A picture is a figure of its own. |
| `notes-autolink` | An address in angle brackets, or a bare `http://`, `https://` or `www.` address, in any case. Nothing in the address, up to its closing bracket or the next space, is then read as markup; a `**` or `==` that ends a bare address closes the bold or mark around it. |
| `notes-fence` | A code fence of backticks or tildes. Code goes in the beat's own listing. |
| `notes-indented-code` | A line that starts with four spaces, or with a tab after up to three; in a quote, counted after the `>` and its space. |
| `notes-table` | A table: a row of bars and dashes. |
| `notes-bullet` | A bullet written with `*` or `+`. |
| `notes-nested-list` | A list marker after spaces, or at the start of a list item: a list inside a list. |
| `notes-numbering` | A numbered list that does not count 1, 2, 3, a number written `01.`, or a number with a bracket, `1)`. |
| `notes-quote` | A quote inside a quote, a list inside a quote, a `>` at the start of a line with no space after it, or a quote after spaces. |
| `notes-emphasis` | Emphasis between single asterisks, `*word*`: a visible character just inside each. So is `2*3 and 4*5`. Also three or more asterisks together, as in `***word***` or a row of stars, and two bolds that touch, `**a****b**`. |
| `notes-strike` | Struck text, `~~word~~`. |
| `notes-unclosed` | Bold, inline code or a mark that never closes; a `**` that opens or closes nothing, as in `2 ** 3`; or a `**` between two values, as in `x**2`, `(x + 1)**2`, `v[i]**2` and `a**(n)`. A backtick that never closes stays as written, and the text after it is still read. |
| `notes-empty` | Inline code, a mark, a list item or a quote with nothing in it. |
| `notes-nested-mark` | A mark inside a mark, reported once for each inner mark. |
| `notes-unknown-mark` | A mark whose name is not one of the four, inside another mark or not, or a `==` with no name. |

Four rules look across texts:

- `notes-term-repeated`: a term is marked once in a file, where it is
  first defined. The same words marked `term` again, in any case, are
  refused at the second place. The lecture and the cheat sheet are counted
  apart.
- `notes-takeaway`: a beat of the lecture, or a block of the cheat sheet,
  keeps at most one takeaway. The steps and the worked example of
  `whatThisReallyIs` are one beat; the steps of `mechanism` are one block.
- `notes-unformatted`: long notes are formatted. When the notes text of a
  lecture, all its beats together, runs to 1,500 characters or more, it
  holds at least one mark and at least one bullet list, numbered list or
  block quote; reported once, at `/notes`. When the text of a cheat sheet,
  its three blocks together, runs to 1,500 characters or more, it holds at
  least one mark, and needs no list; reported once, on the whole file.
  Bold and inline code do not count. A character is a Unicode code point
  of the text as written, markup included. The fixture courses `sample`
  and `example-course` are exempt, by `UNFORMATTED_OK` in
  `src/validate.ts`, not by a field of `course.json`; every other course
  is checked.
- `plain-prose`: text the page shows as written holds no notes markup
  (bold, inline code, a mark, a list or a quote; an empty code, mark,
  list or quote counts, and so does bold, code or a mark inside a line
  the subset would refuse, such as a heading). A row of asterisks, as in
  a star rating, is not markup.
  That is the summary and the story scenes of a lecture; the prompts,
  choices, lines and steps to order of the lecture's practice check,
  though not a question's code or the output it asks for, and not the
  questions of a `test.json`; the alt text and caption of
  every figure, in a lecture, a cheat sheet or a deck; and each cue of a
  video's captions file. A cue may start with a dash or a greater than
  sign, as a change of speaker does, so in cues only bold, inline code and
  marks are looked for. Cues are read by `src/captions.ts` the way the
  app's reader reads them (`apps/web/src/episode/vtt.ts`; a test runs
  both over the same files):
  blocks are told apart by empty lines, the header block is no cue, and
  a block is a cue when its first line to hold `-->` is its
  first or second line and is a timing line, whatever the line above it
  says. A `NOTE`, `STYLE` or `REGION` that follows the format holds no
  arrow, so it is not read; one with a timing line under its name is a
  cue, and is read. The lines of a cue are read
  together, their tags dropped, so markup that runs over two lines is
  seen. Both readers are a part of the WebVTT parser a browser runs for
  the player, not the whole of it: they read six character references
  only (`&amp;`, `&lt;`, `&gt;`, `&nbsp;`, `&lrm;` and `&rlm;`), where
  the player reads every HTML one. So the check is of the cue as these
  readers read it, and a sign spelled as any other reference, such as
  `&#42;` for an asterisk, is not seen. Cards are shown as written
  too, and are not checked: a card may hold such signs on purpose, as in
  "In Python, `**` means to the power".

Text that is refused cannot pass the validator. `parseNotes` still gives
blocks for it, so a page that draws it does not break. The signs of a
refused inline part (a mark, bold, code, emphasis, a link, a tag) and a
refused line (a heading, a fence, a table row) are left in the text as
written, and what is well formed inside a refused mark is still drawn.
The layout of refused blocks is not kept: an empty list item and a quote
with nothing in it draw nothing, a misnumbered list is drawn counting
from 1, and spaces at the start of a line are dropped.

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

A function plot is drawn by the app from small expressions in x, with
optional marked points:

```json
{
  "kind": "functionPlot",
  "alt": "Sample function plot: a curve that climbs faster and faster, and a dashed straight line that touches it at one point.",
  "axes": {
    "x": { "label": "x", "min": 0, "max": 4, "grid": 1 },
    "y": { "label": "y", "min": 0, "max": 16, "grid": 4 }
  },
  "functions": [
    { "id": "curve", "label": "x squared", "expr": "x^2", "colour": "tomato", "dashed": false },
    { "id": "line", "label": "4 times x, less 4", "expr": "4*x - 4", "colour": "basil", "dashed": true }
  ],
  "points": [{ "label": "P", "on": "curve", "x": 2 }]
}
```

- `axes`: a label, a range (min below max) and a `grid` above zero per
  axis; scales are independent, unlike a vector plot.
- `functions`: one to four curves; `expr` is parsed by `src/expr.ts` (also
  exported as `@lelastslice/course-format/expr` for the app).
- `points` (optional): one to six; `on` names a function id; y is computed.

`alt` is required on every kind and `caption` is optional; they, the
axis labels, vector labels, function labels and point labels follow the
prose rule: printable ASCII, no dash glyph, no double hyphen, no hyphen
joining two words.

## Episode video

A lecture may carry an optional `video` entry: `file` (a media key to the
MP4, which lives outside git), `captions` (a `.vtt` file in the episode
folder), `poster` (an image in the episode folder) and `durationSeconds`
(greater than 0). The full rules, and rules 32 and 33 below, are in
`docs/specs/episode-video.md`.

## Hidden schools

A school may carry `hidden`, a boolean that defaults to false and may be
left out. Any value that is not a boolean is refused by the schema. A
hidden school is not drawn on the campus; the web app also leaves its
courses out of the Notes course picker (unless one is the course picked, or
already holds a note, bookmark or reminder on the device) and out of the
Library and Stadium next step, and gives a prerequisite that names one no
road. Beyond those four effects its
courses, episodes and tests are still validated in full, imported and
served at their addresses, so a learner who has the address still opens
them. Nothing in the validator branches on `hidden`; a hidden school still
needs its `slot` and every other rule applies as before.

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
24. `figure-plot`: for a vector plot, each axis range has `min` below
    `max` and holds 0; at most 40 grid spaces (41 lines) across the longer
    axis; neither axis more than three times the other; every tip inside
    the ranges; a `between` names two different vectors; no readout or arc
    given twice; with `snap`, whole numbers for range ends and tips. For a
    function plot, each axis has `min` below `max` and at most 40 grid
    spaces on that axis; each curve must parse and have a finite sample
    inside the y range; each point's `x` lies in the x range with a
    finite y in the y range; no two points share a label.
25. `figure-expression`: a function plot's `expr` must parse; a refusal
    names the position.
26. `unknown-vector`: a readout or arc names vectors of its plot. A vector
    id used twice in a plot is `duplicate-id`.
27. `unknown-function`: a function plot point's `on` names a function of
    the plot. A function id used twice in a plot is `duplicate-id`.
28. `figure-prose`: a figure's `alt`, `caption`, axis labels, vector
    labels, function labels and point labels are printable ASCII with no
    dash glyph, no double hyphen and no hyphen joining two words.
29. `lesson-prose`: an episode's `lesson` in `course.json` is printable
    ASCII with no dash glyph, no double hyphen and no hyphen joining two
    words. The schema holds it to 1 to 60 characters. The check runs even
    for an episode whose slug is a duplicate. The same rule holds the
    `lesson` of a stop still to come in `roadmap.json`.
30. `roadmap-mismatch`: where a course has a `roadmap.json`, it has at
    least as many seasons as `course.json`; each of those seasons carries
    its `course.json` title, and its published stops (the ones naming an
    `episode`) are that season's episodes in `course.json` order, ahead of
    every stop still to come, so a stop has one number, such as 1.3, on the
    map and in `course.json`. Seasons past the last one in `course.json`
    hold only stops still to come.
31. `slot-reserved`: no school's `slot` is `0, 0` (the hub) or `1, 0` (the
    sports island). Reported on the school's `slot`.
32. `planned-season-no-stops`: a season in `course.json` with
    `"episodes": []` has an entry in `roadmap.json`, at the same place in
    its `seasons`. It refuses a missing `roadmap.json` (every such season is
    reported, on `roadmap.json` at `/seasons/<n>`) and a `roadmap.json` with
    no entry at that place. It does not refuse an entry with an empty
    `stops` list: the schema does, under `schema`, since every entry needs at
    least one stop. A season is planned by its own `episodes` list.
33. `season-out-of-order`: a season has published episodes only when every
    earlier season in `course.json` has some, so the published seasons are
    a prefix of the list: planned seasons come last. Published, published,
    planned is valid; planned, published and published, planned, published
    are refused. Reported on `course.json` at `/seasons/<n>` of each season
    that is published after a planned one.
34. `video-file`: a lecture's `video` captions and poster files exist by
    exact name as regular files in the episode folder, with no link on the
    path and the real path inside the course folder.
35. `video-captions`: the captions file is WebVTT.
36. The notes text rules, in "Notes text" above: one `notes-` rule for each
    thing the subset refuses, `notes-term-repeated`, `notes-takeaway`,
    `notes-unformatted` and `plain-prose`.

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

Subpath exports: `./types`, `./notes` and `./expr` (the function plot
expression parser). The main entry reads files with `node:fs`; the
browser loads the subpaths only.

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
into a figure. `test/notes.test.ts` covers notes text: each construct, the
signs that stay as written, one refusal for each rule, and the sample
course's episode 3 (`courses/sample`), which must keep every construct
because the app's tests draw it.
