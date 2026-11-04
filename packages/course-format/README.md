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
  campus.json                     schools, their tile place, course order
  <course>/                       folder name is the course slug
    course.json                   prerequisites, seasons and episodes in order, sources
    test.json                     the course's final test
    seasons/<season>/test.json    that season's test, one per season
    episodes/<episode>/
      ticket.json                 the verified facts
      lecture.json                the episode page
      handout.json                the cheat sheet
      deck.json                   the flash cards
```

Episodes sit in one flat `episodes/` folder rather than under their
season: episode slugs are unique in the course, so moving an episode to
another season changes only `course.json`, and a final test question can
name any episode by slug alone.

`examples/minimal/` is a complete campus folder with one school, one course,
one season, two episodes, a season test and a final, all placeholder text.

## The files

Each schema lives in `schemas/` under the same name as the file it checks;
`schemas/common.json` holds the shared definitions.

| File | Purpose |
| --- | --- |
| `campus.json` | Every school: slug, title, its optional `place` on the campus grid, and its course slugs in the order the school shows them. Carries `formatVersion`. |
| `course.json` | Slug, title, school slug, `formatVersion`, `prerequisites` (course slugs, `[]` for none), seasons in order, and each season's episodes in order. Each episode lists its sources: an id, a title, a kind (`course-article` or `primary-source`), and a url, a citation, or both. |
| `ticket.json` | The episode's verified facts. Each has a stable id, the statement, and the ids of the sources that back it. Every other episode file cites facts by these ids. |
| `lecture.json` | The episode page: a one line summary; the story as scenes and the notes, each in the six beats (`coldOpen`, `theTrick`, `whatThisReallyIs`, `formulaBesideCode`, `theCatch`, `next`); a worked example with real numbers inside `whatThisReallyIs`; the formula beside the code; `needs` links; and a practice check. |
| `handout.json` | The cheat sheet: `kitchenPicture`, `mechanism`, `formulaAndCode` and `theCatch`, each citing facts. |
| `deck.json` | Flash cards of kind `what`, `why`, `order` or `spot-the-mistake`. An `order` card carries `steps` in the right order; the others carry a `back`. Each card cites facts. |
| `test.json` | A practice test bank: one per season and a final per course. `questions` holds the questions; each carries its answer, the episode it comes from and the fact in that episode's ticket it rests on. The optional `timeLimitMinutes`, a whole number of 1 or more, means the test can be taken timed with that limit or untimed; without it the test is untimed only. A practice check question in `lecture.json` has the same shape without `episode`, since it comes from its own episode. |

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

## Campus grid

A school's `place` is a block of tiles on the campus grid:
`{ column, row, columns, rows }`. `column` and `row` are integers giving the
top left tile (`column` grows rightwards, `row` downwards, and either may be
negative); `columns` and `rows` are the footprint in tiles, whole numbers of
1 or more. The grid has no unit in pixels or SVG; the app decides how big a
tile is drawn. Two schools may not share a tile (rule `place-overlap`);
blocks that only touch along an edge are fine.

Places are optional, all or nothing: either every school has a `place` or
none does. A client that ignores places lays the campus out itself, schools
in `campus.json` order. Courses inside a school are always laid out by the
app, in the school's `courses` order.

## Prerequisites

`prerequisites` in `course.json` lists the slugs of the courses a learner
should take first, with no repeats; `[]` means none. Each names another
course of the campus. The courses together form a graph with no loop:
course A needing B while B needs A, directly or through others, is an error.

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
13. `campus-place`: every school has a `place`, or none does.
14. `unknown-needs`: every `needs` link names a course and an episode in it.
    A single course package checks only links into itself.
15. `answer-range`: a `multiple-choice` or `spot-the-mistake` answer points
    at one of its choices or lines.
16. `orphan-folder`: every folder in a course's `episodes/` and `seasons/`
    is an episode or a season in its `course.json`, so a typo or a renamed
    slug cannot leave files the app never loads.
17. `missing-test`: every season in `course.json` has its
    `seasons/<season>/test.json`, and the course has its final `test.json`.
18. `place-overlap`: no two schools' tile places share a tile. Reported on
    the later school's `place`.
19. `unknown-prerequisite`: every prerequisite names a course of the campus.
    A single course package cannot see the campus and skips this check.
20. `self-prerequisite`: no course lists itself as a prerequisite.
21. `prerequisite-cycle`: the prerequisites of all courses never loop. The
    message names the loop, such as `a -> b -> a`, and the error sits on the
    prerequisite that closes it.

Parse failures are reported under `json` and schema failures under `schema`.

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
holding every kind of question and card, or that coverage shrinks.
