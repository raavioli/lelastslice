# Drafting pipeline

How episode 1.1 was drafted, so the next episode repeats it. One lane
drafts one episode; the founder reviews it before the next one starts.
Fable drafts the story and its kitchen analogies. Opus drafts the
maths and the fact ticket, runs every correctness check, and reviews
all of it before it lands.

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
   including what each code listing prints. Where a source's sentence is
   looser than the arithmetic, state the computed version and cite the
   source only for what it does support.
4. Write `ticket.json`: one fact per claim, in our own words, each with
   its source ids. Add the sources to `course.json`.

## 3. Draft

Draft the story first, on Fable: the beats and one kitchen mechanism for
each maths idea in the ticket. The story must meet the rubric below. Then
Opus writes `lecture.json`, `handout.json` and `deck.json` from the
ticket and that story, in the six beats and the kitchen voice. Opus
formats every notes text of `lecture.json` and `handout.json` as it
first writes them, never as a later pass: lists and marks used the way
`packages/course-format/README.md`, "Notes text", describes. The
validator refuses plain notes (`notes-unformatted`): from 1,500
characters, a lecture's notes need a mark and a list or quote, and a cheat
sheet a mark. Every
scene, note, block and card cites the facts it states; a scene that
cites none must state none. Add or extend the season test and the final
test.

### The story rubric

The kitchen explains the maths; it does not just decorate it.

1. Each maths idea maps to a kitchen mechanism that behaves like it, so
   following the kitchen gives the right answer. Example from 1.2: the
   slices of a pizza are the significant bits and the pizza's size is
   the exponent, so a bigger pizza has bigger slices, which is why the
   step doubles at each power of two.
2. The images are concrete and sensory: a 1 kg dough ball beside a
   0.001 kg chili flake, not "a large and a small number".
3. Something is at stake, or there is a little humour: a dish that comes
   out wrong, a guest who notices.
4. The analogy never states a false number. Where the kitchen and the
   maths part ways, the story says so.

## 4. Review

One review round runs the four checks below over every file, and counts
as one review pass under decision-32.

1. Correctness: every claim against its fact, every fact against its
   source, every number and code output against a fresh run.
2. Clarity: read as a learner with no maths background; define each term
   where it first appears; keep it to one sitting.
3. Format and voice: the schema, the cast, ASCII prose with no dash
   glyphs and no hyphen joining two words, fact ids cited where stated.
4. Story editor, on Opus: every story against the rubric in section 3.
   Name each maths idea and the kitchen mechanism that carries it; an
   idea with no mechanism, or a mechanism that only sets the scene, is a
   finding.

Before any review pass, run decision-32's deterministic checks:
markdownlint-cli2 and the ASCII and dash scan on the changed files, a
copied text check where text was moved, and the legend clash check once
it exists. Section 5 still runs before hand over.

Repeat the round while it reports any high or medium finding, or while a
high or medium finding from the Cursor pass is still open. After a round
with none, fix each remaining low finding once and verify it with a
labelled check. A Cursor accuracy pass, on a
model family other than the drafter's and the reviewer's, runs beside the
first round only. Every later round is given the list of points already
settled. A fix that makes a new claim about how something works (decision-32 calls
this stating a mechanism) is checked by the next round like any other
fix; a low fix of that kind, made after the last round, gets one more
round, on that fix only.
Keep a log of what each round found and fixed.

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
of each in a scratch copy and see the scan fire. Run each code listing
straight from the JSON and compare its output with the text.

## 6. Hand over

Leave everything uncommitted for the founder's review. Report the files,
the validator output, the test tails, the fact table, the review log and
any correction the outline needs.
