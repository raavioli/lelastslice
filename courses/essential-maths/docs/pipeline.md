# Drafting pipeline

How episode 1.1 was drafted, so the next episode repeats it. One lane
drafts one episode; the founder reviews it before the next one starts.
Drafting and review run on Opus.

## 1. Read the inputs, and only these

- The repo root `CLAUDE.md`.
- From [outline.md](outline.md): "The promise", "How to read an episode",
  "Seasons at a glance", the season's section and the episode's own
  section. Not the rest.
- From [concepts.md](concepts.md): the rows of the episode's concepts.
- `docs/architecture.md`, "What it is" and "The course format".
- The schemas in `packages/course-format/schemas` and the package in
  `courses/sample`, as the shape to copy.
- The cast in `courses/ai-engineering/docs/show-guide.md`, "The cast".

The spine, `math-for-llms`, is for structure only. Take no fact from it.

## 2. Gather the facts

1. List every claim the episode will make.
2. Back each claim with a primary source: the ones the outline names,
   plus others where those fall short. Fetch free sources to a scratch
   folder outside the repo and search them on disk; read only the
   matching passages. Note the edition and section seen. If a site
   refuses connections, try the Internet Archive's copy and say so in the
   citation. If a named book cannot be opened at all, cite what was
   opened instead and record the gap in the outline's sources.
3. Compute every number in `python3` and keep the exact output,
   including what each code listing prints. Where a source's sentence is
   looser than the arithmetic, state the computed version and cite the
   source only for what it does support.
4. Write `ticket.json`: one fact per claim, in our own words, each with
   its source ids. Add the sources to `course.json`.

## 3. Draft

Write `lecture.json`, `handout.json` and `deck.json` from the ticket
alone, in the six beats and the kitchen voice. Every scene, note, block
and card cites the facts it states; a scene that cites none must state
none. Add or extend the season test and the final test.

Keep the lecture to about 1,550 to 1,650 words, counted over every prose
string of `lecture.json` except code, TeX, ids, fact lists and answers
(1.1 is 1,534 by this count, 1.2 is 1,623). Give an order card or
question only steps that each need the one before, so exactly one order
is right. Pick worked numbers that come out exact, such as the 3, 4, 5
triangle, so floating point noise never reaches a printed answer.

## 4. Review three times

Run three independent passes over every file, fixing after each:

1. Correctness: every claim against its fact, every fact against its
   source, every number and code output against a fresh run.
2. Clarity: read as a learner with no maths background; define each term
   where it first appears; keep it to one sitting.
3. Format and voice: the schema, the cast, ASCII prose with no dash
   glyphs and no hyphen joining two words, fact ids cited where stated.
   Grep for words that could carry two meanings (on 2.1: "size" for both
   the pizza and a number's absolute value, "length" for both a vector
   and a document) and keep each to one.

Repeat a pass until it finds nothing new. Keep a log of what each pass
found and fixed.

## 5. Validate

From the repo root:

```sh
node packages/course-format/src/cli.ts validate courses/essential-maths
node packages/course-format/src/cli.ts validate courses
pnpm -r test
pnpm exec markdownlint-cli2 "courses/essential-maths/docs/pipeline.md"
```

A fresh worktree has no `node_modules`; run
`pnpm install --frozen-lockfile --offline` first.

Run a negative control first: break one fact id in a scratch copy and
see the validator fail. A new episode changes the course's catalogue
entry, so update the server test `real_catalogue_is_served_exactly` in
`server/tests/api.rs` before `course.json`, and see it fail; it needs
Postgres and `DATABASE_URL` to run.

Also scan the JSON with a short script: every string ASCII, and no
hyphen joining two words outside code, ids and quoted titles. Plant one
of each in a scratch copy and see the scan fire. Scientific notation
such as `1e-10` is a number, not a joined word, so exempt it; write
dates in words ("5 November 2026") so they never trip the scan. Run each
code listing straight from the JSON and compare its output with the
text, and plant a wrong expected output to see that check fail too.
A season's first episode also adds the season to `course.json` and
creates `seasons/<season>/test.json`; the validator rejects a season
without one.

## 6. Hand over

Leave everything uncommitted for the founder's review. Report the files,
the validator output, the test tails, the fact table, the review log and
any correction the outline needs.
