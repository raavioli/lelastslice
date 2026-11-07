# Knowledge graph: gaps against the OKF Graph Wiki gist

Status: audit for the founder's review, 2026-11-06. Measured on `main` at
`78f525f`, in the worktree `.claude/worktrees/okf-graph-wiki`.

The gist is Vivian Balakrishnan's "OKF Graph Wiki: Agent Maintained
Knowledge Graph for Context Retrieval"
(<https://gist.github.com/VivianBalakrishnan/83d1ea5f929d0ae51bca7fe25129b0d7>),
an implementation spec of 1099 lines. What this repo has is described in
[knowledge-graph.md](knowledge-graph.md); the gist's own goal, which every
row below is judged against, is its section 0: given a question posed to an
LLM, retrieve and assemble the right slice of the graph into that LLM's
context window.

## Coverage

The gist's headings, enumerated with
`rg -n '^#{1,4} ' okf-graph-wiki-gist.md`: one title, 13 numbered sections
(0 to 12), 35 numbered subsections and the Appendix, so 49 sections to
audit. Four more `#` lines in that output (205, 229, 604, 611) sit inside
fenced code examples and are not sections. The table has 49 rows: 49 of 49
covered.

Status words: **built** (the repo does what the gist asks), **partial**
(some of it), **missing** (none of it), **deliberately different** (the repo
does something else on purpose, for a reason that still serves the gist's
goal).

Bundle facts quoted as evidence, measured with `rg` over `concepts/`: 158
concept files, all `type: Concept`, all `trust_tier: unverified`, all 158
placeholders; 286 relations, all with predicate `needs`; no file has a
`# Citations` heading; no file uses `tags`, `sources`, `generated`,
`verified`, `stale_after`, `supersedes`, `superseded_at`, or a relation
`date` or `source` (0 matches); no `concepts/log.md`, no
`concepts/evaluate.json`, no `concepts/references/`.

## The audit

| Section | The gist asks | Status | Evidence | Action |
| --- | --- | --- | --- | --- |
| 0. What changed | Retrieval into an LLM context is the primary purpose; browsing is a side benefit. | partial | `server/src/concepts/search.rs`, `search` returns a ranked JSON list; nothing assembles a context block. | Build `context_for(question)` (rows 6 to 6.5). |
| 1. Goals | Markdown bundle as the only source of truth; typed, sourced triples; a bounded, ranked context that fits a budget; every other artifact regenerable. | partial | Source of truth and regeneration: `concepts/`, `index_bundle` in `server/src/concepts/index.rs`. Triples are typed but unsourced (no relation `source`). No budget anywhere. | Relation `source`; `context_for` with a budget. |
| 2. Non-goals | Not agent memory, not a fixed ontology, not a graph database. | built | Postgres tables, no memory store; predicates are free text (`Front` in `bundle.rs` takes any string). | None; row 8 adds governance without fixing the vocabulary. |
| 3. Bundle structure | Schema doc, index, `log.md`, `timeline.md`, trigger keywords, `entities/`, `computations/`, `references/`; drop `router.md`. | partial | `index.md` per folder is built (`write_indexes`, `check_reserved`). `log.md`, `timeline.md`, keywords and `references/` are absent (`ls` above). Subject folders replace `entities/` (founder decision 2026-11-04, knowledge-graph.md, Subject folders). The schema doc is `docs/specs/knowledge-graph.md`, outside the bundle. No `router.md`. | Add a machine readable vocabulary file to the bundle; `log.md` written by ingest; `references/` excluded from the concept walk. `timeline.md` and keywords: see rows 7.4 and 12. |
| 4. Concept file format | OKF v0.2 file per concept plus a `relations` extension; identity is the path minus `.md`. | built | `parse_concept` and `walk` in `bundle.rs`; test `read_bundle_walks_folders_and_the_id_carries_the_folder`. | None. |
| 4.1 Page types | Entity pages (`Person`, `Organization`, `Product`, `Place`, `Country`, `Entity`) and Concept pages; filed back synthesis pages are Concept pages. | deliberately different | All 158 files are `type: Concept`; a maths bundle has no people or organisations. Any non empty `type` is accepted today with no record of what is in use. | Govern `type` in the vocabulary file (row 8): `Concept` declared, an undeclared type refused by the check. |
| 4.2 Frontmatter fields | `type`, `title`, `description`, `tags`, `sources`, `generated`, `verified` (drives trust), `status`, `stale_after`, `superseded_by`, `supersedes`, `relations`; local references cited by `resource: references/...`. | partial | Built: `type`, `title`, `description`, `status`, `superseded_by`, `relations`. Missing: `tags`, `generated`, `verified`, `stale_after`, `supersedes` (`Front` in `bundle.rs`). `trust_tier` is written by hand with nothing recording who checked. `sources` is replaced by the numbered `# Citations` section (spec decision). | Add `tags` (searched), `generated` and `verified` (`{ by, at }`, trust tier must agree with `verified`), `stale_after`, `supersedes`, `superseded_at`. Keep `# Citations`; a citation whose address starts `references/` is the local mirror convention. |
| 4.3 The `relations` field | Implicit subject; free text predicate; object a path or a literal; optional quoted `date`; optional `source` joining to the concept's own sources. | partial | Predicate and path object built (`RawRelation`). A literal object is refused (test `a_relation_object_must_be_a_bundle_path`). No `date`, no `source`. Prose links in bodies are not read. | Add `date` (quoted ISO) and `source` (a citation number of the same file, checked). Literal objects stay out: a bare literal cannot be told from the slug shorthand the spec allows; recorded as remaining work. |
| 4.4 Example, Entity page | A worked Entity page. | deliberately different | The equivalent worked example is knowledge-graph.md, A concept file; there are no Entity pages (row 4.1). | Extend that example with the new fields. |
| 4.5 Example, Concept page | A Concept page with no `relations`, linking entities in prose. | built | `relations` is optional (`#[serde(default)]` in `Front`); test `defaults_are_unverified_and_current`. | None. |
| 5. The index | A loader into one table; list fields as JSON; FTS over title, description, tags and body; an embeddings table; rebuilt as the last step of every ingest; a cache, never a source of truth. | deliberately different | Postgres, not SQLite, because the app already runs Postgres: migration `m20261105_000004_knowledge_graph`. Relations, episodes and citations are normalised tables (already the gist's row 11.2 shape). `concept.search` covers title and body only, not description or tags. `embedding real[]` is empty. Nothing ties ingest to a rebuild. | Migration adding `description` and `tags` to the searched text; ingest runs the rebuild (row 7.1). |
| 5.1 Why not mnemon | Do not use `mnemon` as storage. | built | No such dependency (`server/Cargo.toml`). | None. |
| 6. `context_for(question)` | The deliverable: a question in, a context block out. | missing | No function or command produces one; `rg -n context_for server` finds nothing. | Build it in `server/src/concepts/`, as a library function and a CLI `concepts query`. |
| 6.1 Seed matching | Exact title at word boundaries, FTS ranking, vector cosine (`nomic-embed-text` via Ollama), fused by RRF with `k` 60 and the title list counted twice. | partial | Title: `title_in_query` (Unicode aware `normalise`). FTS: `lexical`, ranked by `ts_rank_cd`, since Postgres has no BM25. RRF: `fuse`, `RRF_K = 60.0`, title weight 2. Vectors: `EmbeddingScorer` seam, `NoEmbeddings` returns nothing, and returns ids only, so no cosine reaches the fusion or a threshold. | Seam returns `(id, cosine)`; a fake scorer in tests; RRF over three lists stays. Model choice is the founder's (decision 1 below). |
| 6.2 Intent detection | Keyword classification into WHY, WHEN, ENTITY, GENERAL (extendable), driving predicate weights. | missing | Spec, Out of scope: "predicate and intent weighting". | A keyword classifier with a HISTORICAL bucket (row 7.7). |
| 6.3 Weighted expansion | BFS to 2 hops; score = predicate weight per intent times hop decay to the hop times trust multiplier (1.0, 0.8, 0.6); never return the whole neighbourhood. | partial | 2 hops: `MAX_HOPS`; decay 0.5: `HOP_DECAY` (the gist's 0.6 is an example; 0.5 is spec'd); trust: `trust_factor` gives 1.0, 0.8, 0.6. Predicate weight: none, every predicate weighs 1. Bounded: `limit` cut. | A per intent weight table in the vocabulary file, stored by the indexer, read by the walk. |
| 6.4 Trust and budget filtering | Take the top N facts by context budget; drop or demote past `stale_after`; trust ranks; superseded gets its own pass. | partial | Trust and status factors: `trust_factor`, `status_factor` (stale 0.5). No `stale_after`. No budget. | Budget in characters; `stale_after` stored and applied at query time against today's date. |
| 6.5 Serialization | Compact fact lines with trust and source, plus prose from the seeds' bodies, not JSON. | missing | Only `SearchResponse` JSON. | A text renderer: fact lines, then seed bodies with citations, inside the budget. |
| 7. Operations | Ingest, query, lint, reindex, evaluate, rebuild, supersession. | partial | CLI: `concepts index`, `check`, `reindex` (`server/src/main.rs`). | Rows 7.1 to 7.7. |
| 7.1 Ingest | Read a source; write concept files; assert both directions of each relation; regenerate the index, run Evaluate as a hard gate; append to `log.md` only when clean; never hand edit derived files. | missing | No ingest command; no `log.md`; no inverse rule (one predicate, `needs`, no inverse declared); no gate. | `concepts inverses` (assert both directions), `concepts ingest` (check, index files, rebuild, evaluate gate, then a `log.md` entry), and the pilot of Phase 3. |
| 7.2 Query | `context_for` is the hot path; a good answer is filed back as a Concept page. | partial | `/api/concepts/search` is the hot path today. Filing back needs the TA chat, which does not exist. | `concepts query`; filing back stays with the TA chat lane. |
| 7.3 Lint | Orphans, broken targets, stale, predicate drift, contradictions (except multi valued predicates), asymmetric relations, stale eval cases, missing negative eval case; lint detects, never rewrites. | partial | Broken targets: `dangling_links` (a warning in `concepts check`). Supersession loops and dangling successors are errors in `load`. Everything else is absent. | `concepts lint` with every check named in the gist plus the 7.6 and 7.7 checks, read only. |
| 7.4 Reindex | Full rebuild of the index, timeline and keywords; then Evaluate as a hard gate; idempotent. | partial | Rebuild and idempotence: `index_bundle`, test `running_it_twice_gives_the_same_index`. Index files: `concepts reindex`. No gate, no timeline, no keywords. | Evaluate after every `concepts index`, nonzero exit on a regression, the rebuild kept. `timeline.md`: deferred, 0 dated relations to put in it. Keywords: row 12. |
| 7.5 Evaluate | `evaluate.json` cases (`expectSeed`, `expectNoMatch`), auto seeded from titles when absent; built in off domain canaries; a hard gate. | missing | No file, no command. | `concepts evaluate`, the canaries, metrics (hit at 1, mean reciprocal rank, no match accuracy); `concepts reindex` seeds the file when it is missing. |
| 7.6 Rebuild from references | Find concepts citing `references/...`; confirm, delete, reingest, reindex, lint, one log entry; lint `unreviewed-reference`. | missing | No `references/`, no command. | `concepts rebuild-candidates` (read only) and the `unreviewed-reference` lint. Deleting and reingesting stay a person's call, as the gist says (step 2). |
| 7.7 Supersession | `status: superseded` with `superseded_by`, `superseded_at`, and `supersedes` on the successor; both directions asserted; bounded chain walk to the end; seeds resolve to the successor; expansion onto a superseded concept times 0.15; a HISTORICAL intent lifts the exclusion; a marker in fact lines; lint for dangling, asymmetric and cyclic chains; index.md annotated. | partial | Built: status, `superseded_by`, dangling and cycle refusals (`load`, `supersede_cycles`), and an `include_superseded` switch on search. Missing: `supersedes`, `superseded_at`, chain resolution, the 0.15 multiplier (search drops superseded concepts, test `expansion_does_not_walk_through_a_superseded_concept`), HISTORICAL, the marker, the asymmetric check, the index note. | All of the missing parts, in `context_for`. The public search endpoint keeps its documented superseded handling; see question 3 below. |
| 8. Vocabulary governance | Open `type` and predicate vocabularies, documented as coined, synonyms pruned by lint; no ontology designed up front. | missing | Any non empty predicate or type is accepted (`parse_concept`); nothing documents `needs`. | `concepts/vocabulary.yaml`: each type and predicate with its meaning, inverse, whether it holds one object, and its intent weights. The check refuses an undeclared one; lint flags near duplicates. Machine readable instead of a bundle `CLAUDE.md`, so the rule can be enforced. |
| 9. Design decisions | Record why, not just what. | built | This document and knowledge-graph.md, Open decisions. | None. |
| 9.1 Inverse relations | Assert both directions at ingest; lint catches a miss; no inverse lookup at query time. | missing | `needs` has no declared inverse; search walks links in both directions instead (`direction: "in"`, test `expansion_follows_links_in_both_directions_and_says_which`). | Declare `needed_by` as the inverse of `needs`; `concepts inverses` (with `--only ID` to limit it) writes it; the `asymmetric-relation` lint counts what is left. See question 1 below for the 138 placeholder files. |
| 9.2 Embedding backend | `nomic-embed-text` via local Ollama. | deliberately different | Open founder decision (knowledge-graph.md, Open decisions 1); pgvector is not in the stock `postgres:18` image. | Not chosen here; decision 1 below sets out the options. The seam and the threshold are built and tested with a fake scorer. |
| 9.3 Regenerate, never drift | Derived files are rebuilt on every ingest and never hand edited. | partial | The index is fully deleted and refilled in one transaction (`index_bundle`). Nothing tells you when the database no longer matches the files. | `concepts drift`: compares each file's SHA 256 with `concept.content_hash` and reports added, removed and changed concepts; nonzero exit on drift. |
| 10. Pitfalls | Treat the validated pitfalls as hard rules. | partial | Only 10.3 is enforced. | Rows 10.1 to 10.5. |
| 10.1 Never key `on` | YAML 1.1 reads `on` as a boolean. | missing | Unknown keys are tolerated, so `on:` passes the check silently. | The check refuses `on`, `off`, `yes`, `no`, `y` and `n` as keys at any depth of the frontmatter. |
| 10.2 Quote dates | An unquoted date may parse as a date object. | partial | Only episode numbers are named in a shape error (`parse_concept`); dates are not checked. | The check refuses an unquoted date literal anywhere in the frontmatter text. |
| 10.3 Exact title required | Exact title at Unicode word boundaries must stay. | built | `title_in_query`; tests `a_title_matches_only_at_word_boundaries`, `an_exact_title_beats_a_page_that_merely_mentions_the_words`. | Keep; the evaluate gate's title cases guard it. |
| 10.4 Coverage, not presence | A text match is confident only if more than half of the question's content words are in the top match. | missing | Any lexical hit seeds (`lexical`). | Coverage of the top text match, from Postgres's own stemming; `> 0.5` to be confident; calibrated by evaluate. |
| 10.5 Vector threshold | Recalibrate on the real bundle; 0.65 on the gist's bundle. | missing | No cosine reaches the code. | Threshold constant 0.65 behind the seam, tested with the fake scorer; recalibration waits for a model (decision 1). |
| 11. Scaling | Build nothing now; record triggers. | built | Nothing built for scale. | None. |
| 11.1 What degrades | Per component axes and thresholds. | built | At 158 concepts and 353 links no threshold is near. | None. |
| 11.2 Edge table | Flatten relations into an indexed edge table when needed. | built | `concept_link` with primary key `(from_id, predicate, to_id)` and index `concept_link_to_id`. | None. |
| 11.3 `sqlite-vec` | An indexed vector store at low thousands of vectors. | deliberately different | The Postgres equivalent is pgvector, part of decision 1; at this scale a scan over `real[]` is enough. | None now. |
| 11.4 Graph database | Only for dense graphs or whole graph algorithms. | built | Bounded 2 hop walk in SQL. | None. |
| 12. Harness hook | An optional `UserPromptSubmit` hook nudging the agent to query. | missing | No hook. | Recommendation 2 below; no hook is installed. |
| 12.1 Split trigger from retrieval | The hook only says yes or no, cheaply. | missing | As row 12. | As row 12. |
| 12.2 Trigger list | `wiki-trigger-keywords.txt` from titles and tags. | missing | No file. | Not built unless recommendation 2 is overruled. |
| 12.3 Hook mechanism | A shell script reading stdin JSON, `grep -qiFw` per keyword, exit 0 always, timeout 5. | missing | As row 12. | As row 12. |
| 12.4 Hook pitfalls | Whole word matching; strip harness wrapper text; do not assume `jq`. | missing | As row 12. | Recorded for whoever builds a hook. |
| 12.5 Cost model | The gate costs a few milliseconds and tokens only on a match. | missing | As row 12. | As row 12. |
| Appendix | A reference implementation, one file per concern, each with unit tests. | deliberately different | Rust in the server crate, not TypeScript on Bun: `bundle.rs` (frontmatter, `build-index` input), `index.rs` (`build-index`), `search.rs` (`context-for`, `rrf`, `graph-score`). No `lint`, `evaluate`, `timeline` or `keywords` module. | New modules for lint, evaluate, vocabulary and context, each with unit tests; keywords and timeline as rows 12 and 7.4. |

## Decisions for the founder

### 1. The embeddings model and where it runs

Resolved by the founder, 2026-11-06: option A by default, nomic-embed-text
v1.5 through Ollama, and the app must also be able to use a third party
provider (option B). Built, with storage in the existing `real[]` column
scanned in Rust (no pgvector):

1. One provider for the server, set in the environment (`EMBEDDINGS`:
   `ollama` by default, `openai_compatible`, or `off`, with URL, model,
   optional key, dimensions and timeout). The model profile carries the
   task prefixes; for nomic, `search_document:` and `search_query:`.
2. `concepts index` embeds every concept and records the space (provider,
   model, prefixes, dimensions) in `concept_vector_space`. A question is
   embedded at query time and fused by RRF with the text and title lists.
3. A question is never compared across spaces: another configured model is
   a mismatch, search runs on text alone and logs why, and `concepts drift`
   exits 1 until `concepts index` runs again.
4. A provider that is down or slower than the timeout (2 s by default)
   leaves search on text alone for that question, with `vectors:
   "unavailable"` in the response; never an error for a learner.
5. `deploy/compose.yaml` runs Ollama 0.40.15 with a one shot pull of the
   model. CI needs no Ollama: tests use fake HTTP providers, and
   `server/tests/embed_live.rs` runs against a real one only when
   `OLLAMA_URL` is set.

The options as they were weighed:

| Option | What it adds to the deploy | For | Against |
| --- | --- | --- | --- |
| A. `nomic-embed-text` v1.5 via Ollama (the gist's choice) | An Ollama container next to the server; a 274 MB model (Ollama library page) | Open weights, Apache 2.0, 768 dimensions, 8192 token input, `search_document:` and `search_query:` prefixes (model card on Hugging Face); no data leaves our hosts | A second service to run and monitor; CPU cost per query |
| B. A hosted embeddings API | An API key and a network call at index and query time | No new service; vendor managed models | Cost per call; questions leave our hosts; search depends on a third party being up |
| C. A model inside the server process (an ONNX runtime) | A larger server image and its model file | No new service, no network | More memory in every server replica; a native dependency in the Rust build |
| D. No embeddings for now | Nothing | Exact title plus text search seeds 158 of 158 title questions first and declines 11 of 11 off bundle questions | Natural questions miss: 12 of 20 curated ones seed the right concept first on the pilot bodies (4 of 20 on placeholders), and paraphrases with no shared word miss outright |

Storage is a second, smaller choice: the existing `real[]` column with a
scan in Rust (enough at hundreds of concepts, gist 11.3), or pgvector, whose
image `pgvector/pgvector:pg18` would replace `postgres:18` (pgvector README)
and needs one migration to change the column type.

### 2. The harness hook (gist 12)

Recommendation: it does not apply to the product, and it is not worth
adding to development sessions now.

1. In the product, the TA chat is the only caller, and every learner
   question to a course TA is about the course, so a keyword pre filter has
   nothing to decide. Our `context_for` is a handful of indexed Postgres
   queries with no model call (no embeddings yet), so the cost the gist's
   hook saves (12.1, 12.5) is not there to save. The off domain case the
   hook would catch is handled better by the confidence gate (10.4, 10.5):
   `context_for` says "no confident match" and the TA can say so.
2. In development sessions, the people and agents editing this repo write
   the bundle; they are not asking it questions. A hook firing on concept
   titles such as "Function" or "Vector" would fire on most prompts about
   code (the gist's 12.4 warns about exactly that false positive rate).
3. So no `wiki-trigger-keywords.txt` and no hook were built. If the founder
   wants one for sessions, it belongs in the project's `.claude/settings.json`
   and `.claude/hooks/`, not in `~/.claude`, and it would read titles from
   `concepts check`, not a separate file.

### 3. The analogy relation the story bible will fill

A clear place, with no content: the proposed predicate is `illustrated_by`,
read "this concept is illustrated by that kitchen mapping". It is
documented in the vocabulary file as proposed and not declared, so the check
refuses it until the founder accepts the name. Two points for the story
lane: an analogy belongs to one course's story while a concept is campus
wide, so the relation carries `course`; and its object is a mapping in the
course's story bible, not a concept, so it needs an object kind the parser
does not have yet (a reference outside the bundle).

## Questions this audit raises

1. Inverses for the 138 placeholder files. The gist's rule (9.1) means a
   `needed_by` line in the object file for each of the 288 `needs` links.
   The pilot wrote 65 of them, into 18 of the 20 pilot files (the other two
   have no dependents), as the instruction said not to touch the other
   placeholders; lint still counts 223 `asymmetric-relation` findings. The
   rest is one command, `concepts inverses`, whenever the founder says; the
   walk keeps following links both ways meanwhile, so retrieval loses
   nothing.
2. The public endpoint now returns real text. `GET /api/concepts/search` is
   open without sign in because the bodies were placeholders (knowledge
   graph spec, Open decisions 3: "revisit before real bodies land"). The
   pilot lands 20 real bodies, so that decision is now live. `context_for`
   is a library function and a CLI only; it adds no endpoint.
3. Superseded concepts are handled two ways. `context_for` follows the gist
   (resolve to the successor, multiply by 0.15 on a hop, lift for a
   HISTORICAL question). The search endpoint keeps its documented rule
   (left out, never walked through). The bundle has no superseded concept
   today, so the difference is not visible yet; converging the endpoint on
   the gist is a small change once agreed.

## After this lane

Measured on the working tree of `feat/okf-graph-wiki-end-to-end`, on top
of `main` at `4656f79`, 2026-11-06. The audit table above stays as the
picture of `78f525f`.

Built: every row marked partial or missing, except the ones listed under
"Not built" and the two partial ones below. That includes the 7.7 index
note: a superseded concept's `index.md` entry names and links its
successor, `concepts reindex` writes it and `concepts check` refuses an
index without it. The migration is `m20261106_000008_knowledge_graph_gist`.

Partial: 9.1, the inverse rule, is built (declared, written by
`concepts inverses` and `concepts ingest`, counted by lint), but applied
to the 20 pilot files only; the 138 placeholders lack 223 inverses, which
is question 1. 10.5, the vector threshold, and the hybrid seeding of 6.1
are built and were measured with nomic vectors of this bundle: the bar is
0.69 (see "Vector threshold" below), on a question set of 31, small
enough that it should be rechecked as the bundle grows.

The bundle: 158 concepts; 20 written from cited primary sources (the
concepts of episodes 1.1, 1.2 and 2.1), each reviewed by a separate Opus
pass, three passes per file, and `machine-confirmed`; 138 placeholders; 288
`needs` links and 65 `needed_by` inverses; 107 citations, all in the 20
written files; `vocabulary.yaml`, `evaluate.json` (181 cases with the
canaries) and `log.md` (one entry, the pilot ingest).

Lint: 223 `asymmetric-relation` (the inverses the placeholders lack) and 37
`orphan`, from 335 findings on `78f525f`.

Retrieval, through `concepts evaluate` on the scratch database:

| Question set | On placeholders | With the 20 pilot bodies |
| --- | --- | --- |
| 158 title questions, first seed | 158 of 158 | 158 of 158 |
| 20 curated natural questions, first seed | 4 of 20, mean reciprocal rank 0.418 | 12 of 20, mean reciprocal rank 0.829 |
| 5 curated and 6 built in off bundle questions declined | 11 of 11 | 11 of 11 |

`evaluate.json` keeps only the cases confirmed correct: the 158 title
cases, the 12 natural questions that now pass, and the 5 curated negatives.
The 8 that still fail are tuning work, not regressions: a short generic
title in the question takes first place from the concept asked about
("length of a vector" seeds Vector before Vector norm; "what undoes
exponentiation" seeds Exponential function before Logarithm), or no word
overlaps enough (capital pi, machine epsilon's "next representable
double"). Measured with nomic vectors at the bar of 0.69, embeddings fix
2 of those 8 (capital pi, e to the x); see "Vector threshold" below for
the 6 left.

Found by the gate during the pilot and fixed: once Function and Vector
had reviewed bodies (trust 0.8), they took first place from placeholder
concepts whose titles contain them (Sigmoid function, Matrix vector
product), 152 of 158. Exact title matching now lets the longest title win
where titles nest; a shorter title still counts where it also stands
alone. This refines gist 10.3; it does not remove the signal.

Not built, with the reason: `timeline.md` (no relation carries a date);
the hook and its keywords file (recommendation 2); literal relation objects
(a bare literal cannot be told from the slug shorthand); filing answers
back (needs the TA chat).

## Vector threshold (gist 10.5), measured 2026-11-07

With nomic-embed-text v1.5 through Ollama, the whole bundle indexed (158
vectors in 20.10 s wall on a CPU), `concepts evaluate --details` over the
20 curated in bundle questions, the 5 curated off bundle questions and the
6 canaries. The best cosine of each question:

| Set | Count | Cosines |
| --- | --- | --- |
| In bundle | 20 | 0.674, 0.677, 0.680, 0.680, 0.682, 0.684, 0.695, 0.699, 0.702, 0.707, 0.708, 0.710, 0.717, 0.722, 0.727, 0.730, 0.735, 0.743, 0.819, 0.857 |
| Off bundle | 11 | 0.478, 0.504, 0.528, 0.537, 0.538, 0.569, 0.579, 0.594, 0.617, 0.649, 0.686 |

The two overlap from 0.674 to 0.686, so no bar keeps every hit and
declines every negative. The rule, fixed before choosing: hold out every
third case of each set in file order (6 in bundle, 3 off bundle), then put
the bar strictly above the highest off bundle cosine of the rest, rounded
up to 0.01. That highest is 0.686 ("What is a Markov chain?", coverage
0.50), so nomic's bar is 0.69, set in its model profile, not as one global
constant. A model nobody calibrated has no bar: its vectors rank but never
make retrieval confident alone. `EMBEDDINGS_CONFIDENT_COSINE` overrides.

How thin the bar is, stated plainly. 0.69 is 0.004 above one in sample
negative (Markov chain, 0.686), so it was set by a single case. With only
11 negatives measured, a new off bundle question has roughly a 1 in 12
chance of scoring above all of them, and so possibly above the bar (an
estimate: the chance a new draw beats 11 earlier ones is 1 in 12 if they
come from one distribution; not measured). And 6 of the 20 in bundle
cosines (0.674 to 0.684) fall below the bar, so for those questions the
vectors only rank results; confidence there comes from title or coverage,
or not at all.

The cost: "What is the gap between 1 and the next representable double?"
(cosine 0.684, coverage 0.20) is no longer confirmed. Combining the vector
with word coverage was considered, but Markov (0.686, coverage 0.50) and
that question sit too close for any rule that is not fitted to these two.

| Run | Seeded first | Mean reciprocal rank | Off bundle declined |
| --- | --- | --- | --- |
| Text only | 12 of 20 | 0.829 | 11 of 11 |
| Vectors, bar 0.65 | 15 of 20 | 0.867 | 10 of 11 |
| Vectors, bar 0.69 | 14 of 20 | 0.867 | 11 of 11 |
| Calibration set, bar 0.69 | 11 of 14 | | 8 of 8 |
| Hold out, bar 0.69 | 3 of 6 | | 3 of 3 |

The hold out tests the bar weakly: its off bundle cosines top out at 0.579.
The committed `evaluate.json` (158 title cases, 12 natural questions, 5
negatives) passes all 181 cases with vectors on.

The 5 remaining first place misses are concepts with short generic titles
and full reviewed bodies (Vector three times, Function, Exponential
function) taking first place in the text and vector lists, not only in the
title list. Neither the bar nor a rank rule fixes them: counting an exact
title once instead of twice when it is under half the question's words was
measured, fixed none of the 5, broke nothing, and was not kept.

## Recalibrating the bar

A runbook step for every time concepts are added or the model changes:

1. With the provider up, run `lelastslice-server concepts index`, then
   `lelastslice-server concepts evaluate --details` over the bundle and a
   question set that has both in bundle questions and off bundle ones
   (next to the bundle's subject, not only the canaries).
2. Take each line's `cosine`. Hold out every third case of each set, in
   file order, chosen before looking.
3. Set the bar strictly above the highest off bundle cosine of the rest,
   rounded up to 0.01, in the model's profile
   (`NOMIC_CONFIDENT_COSINE` in `server/src/concepts/embed.rs`, or
   `EMBEDDINGS_CONFIDENT_COSINE` for an operator's own model).
4. Report the calibration set and the hold out separately, with both
   distributions, here; add every off bundle question that beat the old
   bar to `evaluate.json` as an `expectNoMatch` case, so it cannot return.
