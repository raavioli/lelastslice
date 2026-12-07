# Practice tests

Status: spec for ticket LLS-69, M1 piece 4a. The question bank
is a format file, `packages/course-format/schemas/test.json`; this spec says
how the server hands it out.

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
episode does (`docs/specs/episode-pages.md`, "Lecture page", the practice check
bullet), and the
server stores nothing and grades nothing in M1. Hiding the answers would
need a round trip per question and would add nothing, since the course is
public content and no score decides anything. If a later slice grades on the
server (the `test_attempt` and `test_score` rows of `docs/erd.md`), it
revisits this decision and says so in this spec.
