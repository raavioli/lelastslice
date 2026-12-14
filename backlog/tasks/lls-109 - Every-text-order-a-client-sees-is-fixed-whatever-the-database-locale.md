---
id: LLS-109
title: Every text order a client sees is fixed whatever the database locale
status: Parked
assignee:
  - '@claude'
created_date: '2026-12-11T13:19:25Z'
updated_date: '2026-12-14T10:14:46Z'
labels:
  - server
dependencies:
  - LLS-105
priority: medium
type: bug
ordinal: 120000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The LLS-105 review swept every ORDER BY on a text column in server/src. Besides the catalogue prerequisites, four orders that reach an API response still follow the cluster locale: the lexical candidates in concepts/retrieve.rs (c.id after ts_rank_cd, which feeds rank fusion and the LIMIT 50 cut), episodes per concept in concepts/search.rs (course_slug, episode_slug), admin products by name in payments/http.rs, and entitlements by course_slug in payments/access.rs; the link walk in concepts/retrieve.rs decides a tie by predicate order. Measured 2026-12-11 on postgres:18, en_US.utf8: stats/pa sorts before stats/p-value, and apple course before Banana course, both reversed under C. Dev, CI and compose agree today; a cluster built with another locale would not.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each listed order sorts by code unit (COLLATE "C" or an equivalent the plan names) or is shown not to reach a client
- [ ] #2 Each fixed order has a test with a pair the two collations order differently, seen failing first
- [ ] #3 A check or a documented rule stops a new text ORDER BY from leaning on the cluster locale
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-14 by a Sonnet planner (read at origin/main 2233071) and approved by the founder the same day as recommended.

(1) Findings, under server/. Searches: S1 order_by, ORDER BY and COLLATE over src and tests; S2 .sort, sort_by, .cmp(, min_by, max_by and BTree over src; S3 DISTINCT, string_agg, OVER (, LIKE, lower( and upper( over src, each hit read with the entity columns.
Unpinned text orders that reach a client:

- src/concepts/retrieve.rs:673 lexical, `ORDER BY ts_rank_cd(..) DESC, c.id LIMIT $3` (feeds rank fusion and the 50 cut).
- src/concepts/retrieve.rs:900 link walk, `ORDER BY from_id, predicate, to_id` (the first edge wins on equal base, so Via.predicate reaches the client).
- src/concepts/search.rs:200 episodes, `ORDER BY concept_id, course_slug, episode_slug`.
- src/payments/http.rs:270 and :271 admin products by Kind and Name; :258 price Currency.
- src/payments/access.rs:65 and :66, Scope and CourseSlug (/me entitlements, via http.rs:241).
- src/lib.rs:540 school Slug and :545 course Slug (catalogue position ties).

Already pinned: src/lib.rs:553 (prerequisite_slug, LLS-105). Not client text orders: Rust sorts on String compare bytes, which is code unit order; position, seq and created_at are numbers or times; ids are uuids; citations order by concept_id then an int; database.rs:171 is dev cleanup; evaluate.rs:264 is a CLI ambiguity check.

(2) The change. One rule: every ORDER BY key that is a text column carries COLLATE "C". Raw SQL `c.id COLLATE "C"`; SeaORM `order_by_asc(Expr::cust(r#""table"."col" COLLATE "C""#))`, as LLS-105 did at lib.rs:553. Only text keys change; ranks, positions and numbers stay. AC3: a source scan test plus a short rule in docs/rust-practices.md.

(3) Files. retrieve.rs (:673 c.id; :900 from_id, predicate, to_id); search.rs (:200 all three keys); payments/http.rs (Kind, Name, Currency); payments/access.rs (Scope, CourseSlug); lib.rs (:540, :545); tests in server/tests concepts_retrieve.rs, concepts_search.rs, payments_admin.rs, api.rs; new server/tests/collation_pins.rs; docs/rust-practices.md.

(4) Tests first, each starting as LLS-105's did with `SELECT 'x' < 'y' AS locale_order` so it cannot pass on a C cluster vacuously:

- lexical: ids stats/pa and stats/p-value with equal rank; expect ["stats/p-value","stats/pa"], with a limit so the cut shows it.
- link walk: two predicates (pair p-x and pa, from the vocabulary in vocabulary.rs) or two from_ids to one target; assert the winning via.
- episodes: apple and Banana, and ab-c and abb; expect Banana before apple and ab-c before abb.
- admin products named apple and Banana of one kind; expect Banana first.
- entitlements for courses apple and Banana; expect Banana first from /me.
- catalogue: two courses of equal position with slugs abb and ab-c; expect ab-c first.
- currency and kind: covered by the scan test.

Negative control for each: remove one COLLATE, the named test fails, restore. Scan test: a #[test] reads src/**/*.rs and fails on any order_by_asc, order_by_desc or ORDER BY key that is not on an explicit list of non text keys (position, seq, created_at, valid_from, amount_minor, n, uuid ids) and lacks COLLATE "C"; strip one pin and it fails naming the file and key.

(5) Founder answers (2026-12-14, as recommended): pin the catalogue slugs and currency the ticket did not list; add the scan test, not only a doc rule.

(6) Risks. Each test database costs a migrated TestDb; share databases where setups allow (episodes, lexical and link walk in one file; products and entitlements in one test). COLLATE on c.id may stop the id index serving the sort, immaterial at 50 rows. The tests fail on a C cluster by design (CI and compose use en_US.utf8). The scan is textual and can miss a key built by a helper; say so in its doc comment.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-14, parked under the focus rule (decision-42, founder): one product lane at a time, held by LLS-84 (M1 row 1). A phase 1 test draft by Grok 4.7 xhigh was stopped part way (4 test files changed, server/tests/collation_pins.rs new; never compiled or run): saved on the founder machine at scratch/LLS-109/phase1-tests.patch (766 lines, 5 files, verified to reverse apply onto its lane at 5c70649). Treat it as a draft to check, not a finished phase 1.
<!-- SECTION:NOTES:END -->
