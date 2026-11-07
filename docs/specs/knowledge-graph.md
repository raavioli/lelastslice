# Knowledge graph

Status: draft for the founder's review, 2026-11-05. Builds the "Knowledge
graph" tables of [the ERD](../erd.md). The TA chat that will read it is a
separate lane.

## What it builds

1. One OKF concept bundle for the whole campus, on disk, in git, grouped by
   subject. It is the source of truth.
2. An indexer that rebuilds five Postgres tables from the bundle. The tables
   are an index: they are never edited in the database.
3. A read only search endpoint: full text search, then a 2 hop walk over
   links, ranked by trust tier and status, every result carrying its
   citations.

Decided earlier and not reopened: Postgres tables, not a graph database; one
bundle for the whole campus, courses point at a concept by id; the retrieval
pattern of the OKF Graph Wiki gist (hybrid search, 2 hop expansion, trust
tiers, stale and superseded markers, citations).

## The bundle on disk

Location: `concepts/` at the repo root, next to `courses/`. Why there and
not inside a course: a concept such as `softmax` exists once and every
course points at it, so it cannot live under any one course folder. A
campus level folder also lets the indexer read one tree without knowing
which courses exist.

### Subject folders

Founder decision, 2026-11-04: concepts are grouped by subject, not by course
or season. The course structure (season, episode) stays in
`courses/<slug>/` and points at concepts; a concept file records only which
episodes teach it. The 14 subjects of the seed bundle, with the number of
concepts in each:

| Folder | Concepts | Holds |
| --- | --- | --- |
| `foundations` | 8 | functions, notation, exponentials, logarithms, sine and cosine |
| `numerics` | 7 | floating point, rounding, precision formats, log sum exp |
| `linear-algebra` | 22 | vectors, matrices, norms, decompositions |
| `calculus` | 9 | limits, derivatives, gradients, the chain rule, integrals |
| `probability` | 9 | events, conditional probability, Bayes, the chain rule |
| `random-variables` | 18 | distributions, expectation, variance, covariance |
| `information-theory` | 7 | surprisal, entropy, cross entropy, KL divergence |
| `statistics` | 24 | likelihood, estimation, sampling, intervals, the bootstrap |
| `experiments-and-causality` | 14 | hypothesis tests, power, controlled experiments |
| `machine-learning` | 11 | regression, classification losses, generalisation |
| `evaluation` | 6 | confusion matrix, precision, recall, thresholds |
| `optimisation` | 12 | loss, gradient descent, momentum, Adam, schedules |
| `deep-learning` | 4 | computational graphs, backpropagation, gradient problems |
| `language-models` | 7 | logits, softmax, temperature, decoding |

Rules for placing a concept:

1. By the field a textbook of that subject would define it in, not by the
   season that first teaches it. When two subjects could claim it, it goes
   to the more basic one (so `log-sum-exp` sits in `numerics`, not
   `language-models`).
2. Between 8 and 14 subject folders, none with fewer than 3 concepts. A
   folder that reaches about 25 concepts is split, or gets subfolders; the
   largest today, `statistics`, has 24.
3. One level of folders. Nesting is allowed by the indexer but unused until
   a subject passes about 25 concepts.
4. A new concept whose subject is not here asks for a new folder with at
   least 3 concepts, or waits; it is not parked in the nearest folder.

The test `the_concepts_sit_in_the_documented_subject_folders` pins the list
and rules 2 and 3.

### Ids, slugs and links

The concept id is the file path minus `.md`, as OKF and the ERD say:
`concepts/calculus/jacobian.md` has id `calculus/jacobian`. The slug is the
file name alone, `jacobian`.

Slugs are unique across the whole bundle, not just within a folder, so a
course (and `courses/essential-maths/docs/concepts.md`, which names every
concept by bare slug) can name a concept by slug and mean exactly one. The
check refuses two files with the same slug in different folders; the
database repeats the rule with a unique generated `slug` column on
`concept`.

Links between concepts are root relative paths, `/calculus/jacobian.md`.
Where a file names another concept in `relations` or `superseded_by`, a
bare slug (`jacobian`) is also accepted and the indexer resolves it to the
one id that has that slug; the stored link always carries the full id. Ids
and slugs are lower case words of letters, digits and hyphens.

A link to a concept that is not in the bundle is a warning, not an error.
OKF tolerates links to knowledge not yet written, and the ERD's `resolved`
column exists for exactly that, so the check prints
`warning: calculus/jacobian.md: needs /calculus/ghost.md names no concept in
the bundle` and exits 0, the indexer stores the link with `resolved = false`,
and search never follows it. The seed bundle has none, and a test pins that.
A dangling `superseded_by` is an error: a superseded concept with no
successor to point to is a mistake, not unwritten knowledge. A
`superseded_by` loop (a by b, b by a) is an error too, since no concept in
it would be current. The same relation written once as a slug and once as a
path is one link listed twice, and is an error.

Other file rules: a NUL byte anywhere in a concept file, raw or made by a
YAML escape, is an error (Postgres text cannot hold one). The walk does not
follow symlinks, files or folders, so a link can neither loop it nor pull in
files from outside the bundle. Brackets and backslashes in a title are
escaped in the index.md link text.

### index.md and log.md

OKF reserves both names; neither is ever a concept.

1. Every folder, the root included, has an `index.md`. A missing one is an
   error naming the folder.
2. An `index.md` has no frontmatter, except the root one, which may carry
   `okf_version` and nothing else. A `log.md` has none either.
3. An `index.md` links every concept in its folder, and every subfolder, by
   root relative link, with the concept's `description` under it. The root
   index lists the subject folders. Extra prose is allowed; a missing link
   is an error.
4. `lelastslice-server concepts reindex` writes them all (see Indexer), so
   nobody keeps them by hand.

### A concept file

```markdown
---
type: Concept
title: Log of product
description: "log(a * b) = log(a) + log(b), so a long product becomes a sum."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /foundations/logarithm.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---

# Log of product

Body text.

# Citations

[1] [Source title](https://example.org/page)
```

| Key | Required | Meaning |
| --- | --- | --- |
| `type` | yes | OKF's one hard rule: non empty, top level. We use `Concept`. |
| `title` | yes | Display name; also the exact title match signal. |
| `description` | no | One line for the folder's index.md. |
| `trust_tier` | no | `human-reviewed`, `machine-confirmed` or `unverified` (default). |
| `status` | no | `current` (default), `stale` or `superseded`. |
| `stale_reason` | no | Why a stale concept is stale. |
| `superseded_by` | with `superseded` | The successor: a root path or a slug; must exist. |
| `relations` | no | Typed links: `predicate` plus `object`, a root path ending `.md` or a slug. |
| `episodes` | no | Episodes that teach or use it: `course`, `episode`, `relation` (default `teaches`). |

Other keys are tolerated, as OKF requires. The `episode` value is the number
from the course outline for now ("1.1"); it becomes an episode slug when
`essential-maths` gets a `course.json`. Citations are under a `# Citations`
heading as numbered `[n] [title](url)` lines; the body above that heading
is what gets searched. The `relations` field and the `trust_tier` names come
from the gist. The seed bundle uses one predicate, `needs` (this concept
needs the object first), copied from `concepts.md`. Because a concept file
carries a title in its frontmatter and may carry `# Citations`, markdownlint
runs on `concepts/` with the single-title rule off, in
`concepts/.markdownlint.jsonc`.

The 158 seed files are generated from
`courses/essential-maths/docs/concepts.md`: title from the id, the
definition as `description`, the Needs column as `needs` relations, the
episode column as the `episodes` entry, a body that says it is a placeholder
plus the same definition, no citations, trust `unverified`. A test pins the
seed to that file (158 concepts, 288 links, no cycles). No mathematical
content was written.

## Tables

As in the ERD, in migration `m20261105_000004_knowledge_graph`:
`trust_tier` (seeded: `human-reviewed` rank 0, `machine-confirmed` rank 1,
`unverified` rank 2), `concept` (with a stored generated `search` tsvector,
GIN indexed, title weight A and body weight C), `concept_link`,
`concept_episode`, `concept_citation`. `concept.embedding` is a nullable
`real[]` that nothing writes yet. Only `superseded_by` and `trust_tier` are
foreign keys; links, episodes and citations are index rows of one concept.

Two differences from the ERD diagram, for the ERD to absorb: `concept` has a
generated `slug` column (last path segment, unique), and `description` lives
in the file's frontmatter only, not in a column.

## Indexer

Three subcommands of `lelastslice-server`, wired like `admin create`.
`DIR` defaults to `$CONCEPTS_DIR`, then `concepts`.

1. `concepts index [--dir DIR] [--rev REV]` rebuilds the tables. `REV` is
   stored as `bundle_rev`; it defaults to `git rev-parse HEAD` in `DIR`,
   then `unknown`.
2. `concepts check [--dir DIR]` is the validation alone, with no database,
   for CI: exit 1 on any error, warnings on stderr, exit 0 otherwise.
3. `concepts reindex [--dir DIR]` writes the `index.md` files.

The index run:

1. Reads every file, parses it, and checks every rule above, including the
   index.md rules and slug uniqueness. All errors are collected and printed
   with the file name; any error means exit 1 and the database is not
   touched.
2. In one transaction: takes a Postgres advisory lock (so two runs at
   once queue instead of colliding on duplicate keys), deletes every row of
   the four index tables and inserts the new ones. A reader sees the old
   index or the new one, never half.
3. Sets `resolved` from the bundle's own ids. `content_hash` is the SHA 256
   of the file.

Bundle validation lives in the server crate, next to the one parser, and not
in `packages/course-format`: that validator checks the JSON course contract,
and a second YAML parser there would be two readers of one format that can
disagree. Nothing in `packages/course-format` validates concept references
today (it has no concept field at all); when course files start naming
concepts by slug, that check belongs there and can read the slug list from
`concepts check`.

Staleness derived from a changed ticket fact or source (ERD) needs the
content tables `fact` and `source`, which do not exist yet; until then
`stale` is set by hand in the file.

## Retrieval

`GET /api/concepts/search?q=TEXT[&seeds=5][&limit=20][&include_superseded=false]`

No sign in needed, like the catalogue; read only. `q` is required and at
most 500 characters, with no NUL byte (a blank, longer or NUL query is 400
`{"error":"query"}`; the cap keeps Postgres's query parser inside its stack
limit). `q` is a bag of words, not a query language: quotes, `-`, `or`,
`&`, `!` and `:*` are ignored as punctuation, so `dot -matrix` searches for
both words and does not exclude anything. `seeds` is 1 to 10, `limit` 1 to 50,
`include_superseded` is `true` or `false`; anything else is 400 with the
parameter's name as the error.

1. Seeds. Two ranked lists over concepts: Postgres full text (the query's
   stemmed words, stop words dropped, joined with OR, ranked by
   `ts_rank_cd`), and exact title match (the
   whole title appears in the query at word boundaries). They are fused by
   reciprocal rank fusion, `sum 1/(60 + rank)`, with the title list counted
   twice, as in the gist. A third list, embeddings, comes from an
   `EmbeddingScorer` seam that returns nothing today. The top `seeds` become
   hop 0.
2. Expansion. Follow resolved links in either direction, at most 2 hops from
   a seed. A concept reached at hop `h` gets its nearest seed's fused score
   times `0.5^h`.
3. Weighting. Final score is that score times a trust factor
   (`1.0 - 0.2 * rank`: 1.0, 0.8, 0.6) times a status factor (`current` 1.0,
   `stale` 0.5).
4. Superseded concepts are dropped, and not walked through, unless
   `include_superseded=true`; then they come after every non superseded
   result whatever their score, each carrying its `superseded_by`.
5. Sort by score descending (ties by id), cut to `limit`.

Response, 200:

```json
{
  "query": "dot product",
  "bundle_rev": "6bf8fa1",
  "results": [
    {
      "id": "linear-algebra/dot-product",
      "title": "Dot product",
      "type": "Concept",
      "trust_tier": "unverified",
      "status": "current",
      "stale_reason": null,
      "superseded_by": null,
      "hop": 0,
      "score": 0.0098,
      "via": null,
      "body": "...",
      "citations": [{ "n": 1, "title": "...", "url": "..." }],
      "episodes": [{ "course": "essential-maths", "episode": "2.1", "relation": "teaches" }]
    }
  ]
}
```

`via` is `{ "from": id, "predicate": "needs", "direction": "out" | "in" }`
for an expanded result, null for a seed. `citations` is always present, and
empty for a concept that cites nothing.

## Out of scope

The TA chat and any UI; embeddings; predicate and intent weighting (every
predicate weighs the same); links written inside the body prose; stale
detection from facts and sources; a time based `stale_after`; writing
`ta_context` rows; running the indexer at server start; copying `concepts/`
into the Docker image; a slug lookup endpoint (the `slug` column is ready
for one).

## Open decisions

1. The embeddings model. Not chosen, and pgvector is not added: the stock
   `postgres:18` image lacks it. Search is lexical now. The column is
   `real[]`; adopting pgvector later is one migration that changes the
   column type, plus an `EmbeddingScorer` implementation and a backfill in
   the indexer. The gist uses `nomic-embed-text` through Ollama; that is
   its choice, not ours.
2. Predicate weights per question intent (the gist's WHY and WHEN idea).
   Wait until the bundle has more than one predicate.
3. Whether the TA may read concepts of a paid course for a learner without
   an entitlement. The endpoint is public today because the seed bodies are
   placeholders; revisit before real bodies land.
4. Episode keys: outline numbers today, slugs once the course has a
   `course.json`.
5. Subject placement of borderline concepts (`sine-and-cosine` in
   `foundations`, `tail-latency` in `statistics`, `integral` in `calculus`)
   is the drafter's judgement; the founder may move any of them, and the
   rest of the system follows from the file move plus `concepts reindex`.
