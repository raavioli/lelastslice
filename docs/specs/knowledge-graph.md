# Knowledge graph

Status: draft for the founder's review, 2026-11-05; extended 2026-11-06
with the rest of the OKF Graph Wiki gist, audited section by section in
[knowledge-graph-gist-gaps.md](knowledge-graph-gist-gaps.md). Builds the
"Knowledge graph" tables of [the ERD](../erd.md). The TA chat that will read
it is a separate lane.

## What it builds

1. One OKF concept bundle for the whole campus, on disk, in git, grouped by
   subject. It is the source of truth.
2. An indexer that rebuilds five Postgres tables from the bundle. The tables
   are an index: they are never edited in the database.
3. A read only search endpoint: full text search, then a 2 hop walk over
   links, ranked by trust tier and status, every result carrying its
   citations.
4. `context_for(question)`, the gist's deliverable: the same retrieval
   under the gist's policy (predicate weights by question intent,
   supersession, a confidence gate), serialised as fact lines and the
   seeds' prose inside a character budget. A library function and the
   command `concepts query`; no endpoint.
5. The operations around it: a governed vocabulary, lint, evaluate (a hard
   gate on every index run), ingest, drift and rebuild candidates.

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
   is an error. A superseded concept keeps its entry, followed by
   `(superseded by [Title](/successor.md))` (gist 7.7); an entry without it
   is an error too. A wrapped description, like a wrapped `log.md` entry,
   never starts a line with a list, heading or quote marker.
4. `lelastslice-server concepts reindex` writes them all (see Indexer), so
   nobody keeps them by hand.

### A concept file

```markdown
---
type: Concept
title: Log of product
description: "log(a * b) = log(a) + log(b), so a long product becomes a sum."
tags: [logarithm-rules]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /foundations/logarithm.md, source: 1 }
  - { predicate: needed_by, object: /statistics/maximum-likelihood-estimation.md }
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
| `relations` | no | Typed links: `predicate` (declared in `vocabulary.yaml`) plus `object`, a root path ending `.md` or a slug; optional `date` (a quoted ISO date the fact holds from) and `source` (the number of one of this file's citations). |
| `episodes` | no | Episodes that teach or use it: `course`, `episode`, `relation` (default `teaches`). |
| `tags` | no | Lower case words a learner would type, searched with the title; never a bare number. |
| `generated` | no | `{ by, at }`: who or what wrote the current text, and when (OKF 5.2). |
| `verified` | with a tier above `unverified` | `{ by, at }`: who checked it. A `human:` actor allows only `human-reviewed`, any other actor only `machine-confirmed`, and no stamp only `unverified`. |
| `stale_after` | no | A quoted ISO date from which the concept counts as stale, checked at query time. |
| `supersedes` | no | On a successor: the concepts it replaces, paths or slugs. |
| `superseded_at` | with `superseded` only | The quoted ISO date it was replaced. |

Other keys are tolerated, as OKF requires, with two refusals from the
gist's validated pitfalls: no key at any depth may be `on`, `off`, `yes`,
`no`, `y` or `n` (a YAML 1.1 reader takes them for booleans, gist 10.1), and
every date or date and time in the frontmatter is quoted (an unquoted one
may be parsed as a date object, gist 10.2). The second check reads the
frontmatter with a YAML event parser (`yaml-rust2`) and refuses a plain,
untagged scalar, key or value, that is wholly a date; text in a block
scalar, a longer string, or a `!!str` tag passes. The `episode` value is the number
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
seed to that file (158 concepts, 286 `needs` links, no cycles). The pilot
ingest of 2026-11-06 wrote the 20 concepts of episodes 1.1, 1.2 and 2.1 from
cited primary sources, with their `needed_by` inverses; the test allows a
written concept only for those episodes, and every other one stays a
placeholder.

### Vocabulary

`vocabulary.yaml` at the bundle root declares every `type` and every
predicate a concept may use (gist 8). The vocabulary stays open, since
coining a word is one line here in the same change, but governed:
`concepts check` refuses a type or predicate that is not declared. Each
predicate has a `meaning`, an optional `inverse` (which must be declared
and point back; gist 9.1), `single: true` when a subject holds one object
at most (the contradiction lint), and `weights` per question intent
(`general`, always present and the fallback, `why`, `when`, `entity`,
`usage`, `historical`), each above 0 and at most 1. Names under `proposed`
are reserved and refused until accepted; `illustrated_by`, for the story
bible's kitchen mappings, waits there. Today: `needs` and its inverse
`needed_by`.

### Other files at the root

`evaluate.json` holds the evaluation cases (see Evaluate). `log.md` is the
OKF dated changelog, newest first, written by `concepts ingest`.
`references/` holds mirrored sources: the walk skips it, so its files are
never concepts, and a citation whose address starts `references/` (or
`/references/`) marks the concept as drawn from a mirror (gist 4.2, 7.6).
Third party pages are not mirrored today, so there is no `references/`.

## Tables

As in the ERD, in migration `m20261105_000004_knowledge_graph`:
`trust_tier` (seeded: `human-reviewed` rank 0, `machine-confirmed` rank 1,
`unverified` rank 2), `concept` (with a stored generated `search` tsvector,
GIN indexed, title weight A and body weight C), `concept_link`,
`concept_episode`, `concept_citation`. `concept.embedding` is a nullable
`real[]`, written by `concepts index` since migration
`m20261106_000009_concept_vectors` (see Embeddings). Only `superseded_by`
and `trust_tier` are foreign keys; links, episodes and citations are index
rows of one concept.

Two differences from the ERD diagram, for the ERD to absorb: `concept` has a
generated `slug` column (last path segment, unique), and the gist's fields
below.

Migration `m20261106_000008_knowledge_graph_gist` adds to `concept` the
columns `description`, `tags text[]`, `stale_after date` and
`superseded_at date`, and rebuilds `search` from title and tags (weight A),
description (B) and body (C); to `concept_link` it adds `date` and `source`.
It creates `concept_predicate (predicate, meaning, inverse, single,
weights jsonb)`, the vocabulary as indexed, so the walk reads the weights
with no file at hand.

## Indexer

Three subcommands of `lelastslice-server`, wired like `admin create`.
`DIR` defaults to `$CONCEPTS_DIR`, then `concepts`.

1. `concepts index [--dir DIR] [--rev REV]` rebuilds the tables, then runs
   Evaluate as a hard gate: a failing case exits 1 with the rebuild kept
   (gist 7.4, 7.5). `REV` is stored as `bundle_rev`; it defaults to
   `git rev-parse HEAD` in `DIR`, then `unknown`.
2. `concepts check [--dir DIR]` is the validation alone, with no database,
   for CI: exit 1 on any error, warnings on stderr, exit 0 otherwise.
3. `concepts reindex [--dir DIR]` writes the `index.md` files, and
   `evaluate.json` when there is none (one title case per concept).
4. `concepts lint [--dir DIR]` prints the health findings (see Lint), no
   database, exit 0.
5. `concepts evaluate [--dir DIR]` runs the cases alone; exit 1 on a failure.
6. `concepts query [--budget CHARS] QUESTION...` prints the context block.
7. `concepts inverses [--dir DIR] [--only ID]...` writes every missing
   inverse into its object's file; with `--only`, those whose subject or
   object is listed.
8. `concepts ingest --message TEXT [--dir DIR] [--rev REV] [--only ID]...`
   is the gist's ingest loop after the writing: inverses, index files,
   rebuild, the evaluate gate, and only when it passes a `log.md` entry.
9. `concepts drift [--dir DIR]` compares each file's SHA 256 and the
   vocabulary with the index; exit 1 when they differ (gist 9.3).
10. `concepts rebuild-candidates [--dir DIR]` lists the concepts citing a
    file under `references/` (gist 7.6, step 1). Deleting and reingesting
    them stays a person's decision, as the gist's step 2 says.

A one off command logs to stderr, so its stdout is only its result; the
server still logs to stdout.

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
   `ts_rank_cd`), and exact title match (the whole title appears in the
   query at word boundaries; where titles nest, the longest wins, so
   "Sigmoid function" does not also match "Function", unless "function"
   also stands alone in the query). They are fused by
   reciprocal rank fusion, `sum 1/(60 + rank)`, with the title list counted
   twice, as in the gist. A third list, embeddings, comes from the
   configured provider through the `EmbeddingScorer` seam (see Embeddings);
   with embeddings off it is empty. The top `seeds` become hop 0.
2. Expansion. Follow resolved links in either direction, at most 2 hops from
   a seed. A concept reached at hop `h` gets its nearest seed's fused score
   times `0.5^h`.
3. Weighting. Final score is that score times a trust factor
   (`1.0 - 0.2 * rank`: 1.0, 0.8, 0.6) times a status factor (`current` 1.0,
   `stale` 0.5; a concept on or past its `stale_after` date counts as
   stale).
4. Superseded concepts are dropped, and not walked through, unless
   `include_superseded=true`; then they come after every non superseded
   result whatever their score, each carrying its `superseded_by`.
5. Sort by score descending (ties by id), cut to `limit`. The cut never
   drops a seed for a neighbour (a strong seed's neighbours can outscore a
   weak seed): the seeds are kept first, best first if there are more than
   `limit`, and the rest of the room goes by score.

Response, 200:

```json
{
  "query": "dot product",
  "bundle_rev": "6bf8fa1",
  "vectors": "used",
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

The endpoint and `context_for` share one pipeline,
`server/src/concepts/retrieve.rs`, run under a policy: the endpoint's is
the one above (every predicate weighs 1, superseded concepts dropped or
listed last); `context_for`'s is the gist's, next.

## Retrieval for a model: `context_for`

`context_for(db, question, budget, today, embeddings)` in
`server/src/concepts/context.rs`, and `concepts query` around it.

1. Intent. A keyword classifier (`server/src/concepts/intent.rs`) puts the
   question in one bucket, first match winning: `historical` ("previously",
   "superseded"), `usage` ("used for", "applications"), `why`, `when`,
   `entity` ("what is", "define"), else `general`. Whole words only.
2. Seeds as in Retrieval, with the embeddings list now carrying a cosine.
   A superseded concept never seeds; the end of its `superseded_by` chain,
   followed at most 5 links, seeds in its place and says so. A
   `historical` question lifts that rule and may seed the old concept
   (gist 7.7).
3. Walk. Each link multiplies the score by its predicate's weight for the
   intent, read from `concept_predicate`; a link followed backwards weighs
   as its declared inverse, so `needs` walked backwards is `needed_by`.
   Then hop decay, trust and status as in Retrieval. A hop onto a
   superseded concept keeps 0.15 of its score and the walk goes on through
   it (gist 7.7); a superseded seed, which only a historical question
   allows, keeps its whole score.
4. Confidence (gist 10.3 to 10.5). Confident when a whole title is in the
   question, or the top text match holds more than half of the question's
   content words (Postgres's English stems, stop words dropped), or the
   best vector match reaches the model's calibrated bar (0.69 for nomic;
   none for an uncalibrated model). A text hit alone is not confidence. When not
   confident, the block is `No confident match in the concept bundle for
   this question.` and nothing else.
5. Serialisation (gist 6.5). Fact lines for every link walked between two
   concepts found, an inverse pair stated once:
   `- Softmax needs Exponential function, as of D (trust: unverified;
   source: [1] title; X stale since D; Y superseded by /z.md as of D)`,
   where the subject is the concept whose file asserts the link. Then each
   seed's passage: `## Title (id; trust: tier; markers)`, its body, and its
   citations as `[n] title <url>`.
6. Budget, in characters. The best seed's passage first, then the fact
   lines best first, then the other seeds' passages; each goes in whole if
   it fits. A passage that does not fit is cut to the words that do, with
   its header and citations kept; a fact line is never cut. The block never
   exceeds the budget.

## Embeddings

Founder decision, 2026-11-06: nomic-embed-text v1.5 through Ollama by
default, and a third party provider when the operator chooses one. Code:
`server/src/concepts/embed.rs` (configuration and HTTP client),
`VectorScorer` in `retrieve.rs`, `index_bundle_with` in `index.rs`;
migration `m20261106_000009_concept_vectors`.

1. One provider for the whole server, from the environment: `EMBEDDINGS`
   (`ollama`, the default; `openai_compatible`; or `off`),
   `EMBEDDINGS_URL` (default `http://ollama:11434`), `EMBEDDINGS_MODEL`
   (default `nomic-embed-text:v1.5`), `EMBEDDINGS_API_KEY` (a bearer token,
   redacted from every `Debug`), `EMBEDDINGS_DIMENSIONS`,
   `EMBEDDINGS_TIMEOUT_MS` (per question, default 2000),
   `EMBEDDINGS_INDEX_TIMEOUT_MS` (per batch of 16 documents, default
   120000, since a cold CPU model took 19.65 s for the bundle), prefix
   overrides, and `EMBEDDINGS_CONFIDENT_COSINE`. Ollama is
   called at `POST /api/embed`; a third party at `POST {url}/embeddings`
   with the OpenAI request and response shape (`data[].embedding` by
   `index`).
2. The model profile holds the task prefixes: for nomic models,
   `search_document:` before an indexed text and `search_query:` before a
   question, each followed by a space; none for other models unless set.
   It also holds the cosine from which a vector match alone is confident:
   0.69 for nomic, measured on this bundle (gaps doc, "Vector threshold");
   none for an uncalibrated model, whose vectors then rank but never
   confirm. The bar is thin: it is 0.004 above one measured off bundle
   question, and 6 of the 20 measured in bundle questions fall below it,
   so for those the vectors only rank. Recalibrate it as concepts are
   added (gaps doc, "Recalibrating the bar").
3. `concepts index` embeds each concept's title, description and body,
   16 per request, before its transaction. All vectors must have one
   nonzero length. They go into `concept.embedding`, and
   `concept_vector_space` (one row) records provider, model, prefixes,
   dimensions and count. A failed batch is retried once (a cold model). If
   it fails again, the index is still rebuilt on text alone, with no
   vectors and no space row, and `concepts index` (or `ingest`, which then
   logs nothing) exits 1: embeddings are on and none were stored.
4. At query time `VectorScorer` compares the configured space with the
   indexed one first. A different provider, model, prefix or dimension is
   a mismatch: no comparison, a warning in the log, and `concepts drift`
   exits 1 with the reason until `concepts index` runs. Otherwise it embeds
   the question and ranks every stored vector by cosine, in Rust.
5. A provider that is down, slow past the timeout, or answering badly
   costs the vector list for that question only. The search response
   carries `vectors`: `used`, `off`, `not_indexed`, `mismatch` or
   `unavailable`; `concepts query` prints it on stderr. Never a 500.
6. Tests use fake HTTP providers; `server/tests/embed_live.rs` runs against
   a real Ollama only when `OLLAMA_URL` is set.
7. Privacy: with `openai_compatible`, every learner's search question (and
   every concept text, at index time) goes to that vendor. The default,
   Ollama on our own hosts, keeps them here. `EMBEDDINGS_URL` may not carry
   a user, password, query or fragment, and provider errors are kept
   without their URL, so no credential reaches a log line.
8. Load: `GET /api/concepts/search` is limited per client (the address rule
   of sign in: behind one of `TRUSTED_PROXIES`, the rightmost untrusted
   X-Forwarded-For hop) to 60 a minute after a
   burst of 20; past it, 429 `{"error":"rate"}` with `Retry-After` in
   seconds. Question vectors are cached, the 1024 most recent, keyed by
   the space and the question's exact text, only its surrounding
   whitespace trimmed (in maths, case and notation carry meaning: "e^-x"
   is not "e^x"). A failed or timed out call frees its slot. At most 4 provider
   calls run at once; a question past that runs on text alone at once,
   with `vectors: "unavailable"`, rather than queueing.
9. The gate: with embeddings on, `concepts evaluate` (and the gate of
   `concepts index`) fails when any case ran without vectors, so it can
   never pass on text alone by accident; its summary line says how many
   cases used vectors. So that one slow answer cannot flake it, the gate
   (only, not a learner's search) first warms the model with one call on
   the index timeout, and asks a question once more when its vectors were
   unavailable.

## Lint

`concepts lint` (`server/src/concepts/lint.rs`) reads a bundle that passes
the check and reports, never rewrites (gist 7.3, 7.6, 7.7): `orphan` (no
relation and no prose link from another concept), `broken-target`,
`stale` (past `stale_after`), `predicate-drift` (declared predicates that
differ only by case, `_`, `-` or a trailing `s`), `contradiction` (two
objects for a `single` predicate), `asymmetric-relation` (a relation whose
predicate declares an inverse, without the inverse back),
`dangling-supersession` (a `supersedes` naming no concept),
`asymmetric-supersession`, `stale-eval-case` (an unreadable
`evaluate.json`, or a case naming no concept), `missing-negative-eval-case`
(10 or more concepts and no `expectNoMatch` case) and `unreviewed-reference`
(a file under `references/` that no citation names). A dangling
`superseded_by` and a supersession cycle are check errors, so they never
reach lint.

## Evaluate

`evaluate.json` is a JSON array of cases: `{ "question", "expectSeed" }`,
the concept that must seed first (an id, a root path or a slug), or
`{ "question", "expectNoMatch": true }`. Six built in canaries always run
as no match cases: a flat bicycle tire, sourdough bread, a pasta sauce, an
unladen swallow, centring a div in CSS, the 1966 football world cup. Each
question runs through the retrieval `context_for` uses. A seed case passes
when retrieval is confident and the expected concept seeds first; a no
match case passes when it is not confident. The report counts seed hits,
the mean reciprocal rank of the expected concept among the seeds, and the
no match cases declined. `concepts index` and `concepts ingest` fail on any
failed case, and ingest then logs nothing. Grow the file with questions
confirmed correct; `concepts reindex` seeds it with one title case per
concept when it is missing.

## Out of scope

The TA chat and any UI; pgvector (at hundreds of concepts a scan in Rust
is enough); typed links written
inside the body prose (lint reads prose links for orphans only); literal
relation objects (a bare literal cannot be told from the slug shorthand);
`timeline.md` (no relation carries a date yet); the harness hook and its
`wiki-trigger-keywords.txt` (gist 12; the gaps doc recommends against
them); stale detection from facts and sources; writing `ta_context` rows;
running the indexer at server start; copying `concepts/` into the Docker
image; a context endpoint; a slug lookup endpoint (the `slug` column is
ready for one).

## Open decisions

1. The embeddings model: decided 2026-11-06, see Embeddings. Nomic's
   confidence bar was recalibrated on this bundle to 0.69 (2026-11-07); a
   larger question set should recheck it as the bundle grows.
2. Predicate weights per question intent are built, with hand set starting
   values in `vocabulary.yaml`; the evaluate set is what retunes them.
3. Whether the TA may read concepts of a paid course for a learner without
   an entitlement. The endpoint is public today because the seed bodies were
   placeholders; the pilot has landed 20 real bodies, so this is now live.
4. Episode keys: outline numbers today, slugs once the course has a
   `course.json`.
5. Subject placement of borderline concepts (`sine-and-cosine` in
   `foundations`, `tail-latency` in `statistics`, `integral` in `calculus`)
   is the drafter's judgement; the founder may move any of them, and the
   rest of the system follows from the file move plus `concepts reindex`.
