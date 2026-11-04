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
   matching passages. Note the edition and section seen.
3. Compute every number in `python3` and keep the exact output,
   including what each code listing prints.
4. Write `ticket.json`: one fact per claim, in our own words, each with
   its source ids. Add the sources to `course.json`.

## 3. Draft

Write `lecture.json`, `handout.json` and `deck.json` from the ticket
alone, in the six beats and the kitchen voice. Every scene, note, block
and card cites the facts it states; a scene that cites none must state
none. Add or extend the season test and the final test.

## 4. Review three times

Run three independent passes over every file, fixing after each:

1. Correctness: every claim against its fact, every fact against its
   source, every number and code output against a fresh run.
2. Clarity: read as a learner with no maths background; define each term
   where it first appears; keep it to one sitting.
3. Format and voice: the schema, the cast, ASCII prose with no dash
   glyphs and no hyphen joining two words, fact ids cited where stated.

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

Run a negative control first: break one fact id in a scratch copy and
see the validator fail. If the course's catalogue entry changes, the
server test `real_catalogue_is_served_exactly` in `server/tests/api.rs`
changes with it; it needs Postgres and `DATABASE_URL` to run.

## 6. Hand over

Leave everything uncommitted for the founder's review. Report the files,
the validator output, the test tails, the fact table, the review log and
any correction the outline needs.
