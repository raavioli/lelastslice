---
id: LLS-78
title: Essential Maths leaves the campus
status: Parked
assignee: []
created_date: '2026-12-07T09:39:16Z'
updated_date: '2026-12-23T05:54:08Z'
labels:
  - web
milestone: m-1
dependencies: []
priority: medium
type: feature
ordinal: 91000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 7 (docs/m1-plan.md). decision-24: Essential Maths leaves courses/campus.json once MATH 101 publishes its first episode; its folder stays. The route waits on the Essential Maths removal decision.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 courses/campus.json no longer lists essential-maths and courses/essential-maths stays
- [ ] #2 Unit and Playwright tests that load Essential Maths move to MATH 101 or the sample course, and all pass
- [ ] #3 The served catalogue no longer shows Essential Maths after import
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
Spec by Fable 5.2, 2026-12-21, read at main 647e0c7 (decision-46: Fable specs and reviews, the cheapest able model builds). It replaces the Sonnet draft in scratch/LLS-78/plan.md.

### 1. Status and goal

WAITS ON decision-35, still `proposed`. This spec is written to its recommended option (b), a small platform PR. Do not start the build until the founder accepts decision-35.

Goal: Essential Maths leaves `courses/campus.json` and the served catalogue, its folder stays as source material (decision-24), and every test and smoke check that loaded it reads MATH 101 or the sample course. Saved progress under the old slug is left where it is and never shown (decision-24); nothing is moved or purged.

Measured for this spec:

- `read_courses` in `server/src/lib.rs` refuses the load with "school mathematics does not list course essential-maths in campus.json" when a `courses/*/course.json` is not listed (read in the code, not run). The course format validator does the same: run on a copy of `courses/` with the slug dropped it exits 1 with `unlisted-course`, and exits 0 once `essential-maths/course.json` is renamed (run, control seen to fail).
- Both loaders and both web fixtures skip a folder with no `course.json`, so the rename needs no loader change.
- No source file under `apps/web/src` outside tests names the slug.
- MATH 101 has six episodes, a final `test.json`, a season test and no `roadmap.json`. No real course will carry a `roadmap.json` after this ticket.

### 2. Founder questions

1. How does the folder stay when the loader refuses an unlisted course? Default until the founder rules: rename `courses/essential-maths/course.json` to `course.retired.json` with `git mv`; nothing else in the folder moves. Gives up: its content is no longer validated or loaded. Alternatives: move the folder (breaks AC 1 and decision-24), or teach the loader a retired flag (a schema change, a wider rule).
2. Do the six MATH 101 episodes on main count as "episode 1 is published"? Default until the founder rules: yes.
3. What does an old Essential Maths link show? Default until the founder rules: the existing "not on the menu" page, no redirect. Gives up: a bookmark lands on a dead page. A redirect is a separate ticket if wanted.
4. The real roadmap tests lose the only course with a `roadmap.json`. Default until the founder rules: they move to MATH 101, which the server builds from its seasons; the made up roadmaps already in `server/tests/roadmap.rs` and `apps/web/src/episode/fixture.test.ts` keep covering the file. No `roadmap.json` is written for MATH 101 here, since that is course content.

### 3. Steps

Lane `lls-78-essential-maths-leaves`, branch `feat/lls-78-essential-maths-leaves` (not a `content/` branch, so the campus guard skips it). Builders are Composer and Sonnet only, never Grok, so the Grok review stays on a family other than the drafter's (decision-32). A step moves up one tier only after a recorded failure on these instructions. The web and browser suites are red between step 1 and step 4; that is expected.

The swap table for every step. The literals come from `courses/math-101/course.json`; if the file differs, the file wins.

| Old | New |
| --- | --- |
| `essential-maths` | `math-101` |
| Essential Maths and Stats | MATH 101: Maths for AI, the essentials |
| The Pantry Scales | Lists and charts |
| 1.1 `logs-turn-products-into-sums`, The Order Book That Ran Out of Zeros, Logarithms turn products into sums | 1.1 `vectors`, Love the Margherita? Try the Loaded, Vectors: lists of numbers, and similarity as direction |
| 1.2 `floating-point-and-quantization`, The Scale That Rounded the Salt to Nothing, Floating point and quantization | 1.2 `matrices`, with its title and lesson from the file |

Rule for every step: a count or a piece of episode text is read from the course files through `realEpisode`, never typed. If a test fails for a reason this spec does not name, stop and report; do not weaken an assertion.

**Step 1. Server and course files.** Builder: Cursor `composer-2.5`; enough because each edit is a named constant, a file rename or a golden rewritten by a flag.

- Failing tests first, in `server/tests/api.rs`: remove the `essential-maths` course block from `real_catalogue_is_served_exactly`, and assert no course of the answer has that slug. In `server/tests/content.rs`, add `/api/courses/essential-maths/episodes/logs-turn-products-into-sums` to `an_unknown_course_or_episode_is_not_found`. Run both, see them fail because the course is still served.
- Change: drop `"essential-maths"` from `courses/campus.json`; `git mv courses/essential-maths/course.json courses/essential-maths/course.retired.json`.
- `server/tests/content.rs`: `EP_1_2` and `a_real_episode_is_served_whole_with_its_place_in_the_course` become MATH 101 `vectors` (episode number 1; if `needs` is not empty, stop and report); the two other not found addresses become `math-101/episodes/nope` and `sample/episodes/vectors`.
- `server/tests/roadmap.rs`: `the_real_course_shows_all_seven_seasons_and_every_stop` becomes a MATH 101 test (one season, six stops, `room` null, every stop with an episode); the golden test reads `/api/courses/math-101/roadmap` and `roadmap-math-101.golden.json`.
- `server/tests/practice_tests.rs`: `the_real_final_test_matches_its_golden_file` reads `/api/courses/math-101/test` and `test-math-101-final.golden.json`.
- Goldens: `git rm` the two `*-essential-maths*.golden.json` files in `server/tests/fixtures`, write the two new ones with `UPDATE_GOLDEN=1`, then read them and confirm they hold MATH 101.
- No change, they only quote the slug as sample text or read the docs that stay: `server/tests/concepts_seed.rs`, `concepts_index.rs`, `concepts_search.rs`, `server/src/concepts/bundle.rs`, `.github/scripts/campus-guard.test.sh`, the `concepts/**/*.md` episode links.
- Negative controls: put the slug back in `campus.json`, see the catalogue test fail, restore. Rename the file back while unlisted, see the load refused with "does not list course essential-maths", restore.
- Prove: `cargo test --test api --test content --test roadmap --test practice_tests --test concepts_seed`, then `pnpm -C packages/course-format validate ../../courses`.

**Step 2. Smoke and tooling.** Builder: Cursor `composer-2.5`; two shell files with their own test harness.

- Failing tests first, in `deploy/smoke.test.sh`: the stub's healthy catalogue lists `math-101` only; mode `no-essential` becomes `still-essential` (both slugs) and must fail with `FAIL catalogue: essential-maths is still listed`; `no-math-101` serves neither slug; a new mode serving `math-101` and `essential-maths-x` must pass. Run, see the new cases fail.
- Change `deploy/smoke.sh`: `want_courses=("math-101")`, a `gone_courses=("essential-maths")` list checked by exact slug inside the catalogue check (still five checks), and the header comment.
- Negative controls are the mutants: rewrite `math-101 listed` so it blanks the wanted list, and add `essential-maths gone`, which blanks the gone list against `still-essential`. Each must report that its case got through.
- `.claude/skills/ci-local/ci-scope.test.sh`: the sample path becomes `courses/math-101/course.json`.
- Prove: `bash deploy/smoke.test.sh` and `bash .claude/skills/ci-local/ci-scope.test.sh`.

**Step 3. Web unit tests.** Builder: Cursor `composer-2.5`; constant swaps by the table, checked by the suite.

- Failing test first, in `apps/web/src/episode/pages.test.tsx`: add `/course/mathematics/essential-maths/logs-turn-products-into-sums/lecture` to the "not on the menu" test. It passes only because step 1 landed; prove it by the control below.
- `apps/web/src/episode/fixture.test.ts`: import the two MATH 101 goldens; `realRoadmap('math-101')` and `realTest('math-101', null)`.
- `apps/web/src/episode/pages.test.tsx`, `apps/web/src/windows/EpisodeWindow.test.tsx`, `apps/web/src/windows/store.test.ts`: swap by the table; `sample-school/essential-maths/...` becomes `sample-school/math-101/vectors/lecture`; the Dexie progress key becomes `['math-101', 'vectors']`.
- Negative control: put the slug back in `campus.json` and rename the course file back, see the old link test fail, restore both.
- Prove: `pnpm -C apps/web test` and `pnpm -C apps/web typecheck`.

**Step 4. Browser tests.** Builder: Claude Sonnet 5.5 (Agent model `sonnet`, agent `lls-implementer`); it earns the tier because the card fixture needs a small design and browser failures need diagnosis. No learner facing code changes, so no `lls-ui-builder`.

- `apps/web/e2e/episodes.spec.ts`: swap `COURSE`, `EP`, `TITLE`, `LESSON`, `ROADMAP`, `DESK`, `sheet11`, `cards12` and every "Essential Maths and Stats" by the table.
- `apps/web/e2e/accessibility.spec.ts`: `COURSE` and `EPISODE` become `math-101` and `vectors`.
- `apps/web/e2e/cheat-sheet-print.spec.ts`: `toContain('essential-maths')` becomes `not.toContain('essential-maths')`.
- `apps/web/e2e/fixtures.ts`: the card needs two prerequisites that exist, and only MATH 101 is left. In `serveCardCourse`, the `edit` hook also adds a made up course `sample-two`, titled "Sample Course Two", a copy of the sample course entry listed in `sample-school`; `CARD.prerequisites` becomes `['sample-two', 'math-101']`, still named out of order. `titled` in `apps/web/e2e/course-card.spec.ts` must find `sample-two`; `REQUIRED[0]` stays the real MATH 101.
- New test in `episodes.spec.ts`: the campus lists MATH 101 and no Essential Maths, and the old lecture address shows "not on the menu".
- Negative control: restore `campus.json` and `course.json` once, see the new test fail, restore.
- Prove: `pnpm -C apps/web test:e2e`.

**Step 5. Docs.** Builder: Cursor `composer-2.5`; three sentences.

- `docs/specs/episode-pages.md`: the example address becomes `/course/mathematics/math-101/vectors/lecture`.
- `docs/architecture.md`, where it describes `courses/<slug>`: one sentence, a folder with no `course.json` is not a course, and a retired course keeps its folder with `course.retired.json` (decision-24).
- `docs/specs/knowledge-graph.md`: one sentence beside the `essential-maths` episode links, that the course is retired and the links name its outline. `docs/specs/classroom.md` and `docs/specs/figures.md` stay.
- Prove: `markdownlint-cli2` on the three files, not `Linting: 0 files`.

### 4. Done when

- Green: `cargo test`, `pnpm -C apps/web test`, typecheck, build, `pnpm -C apps/web test:e2e`, `bash deploy/smoke.test.sh`, `bash .github/scripts/campus-guard.test.sh`, and the ci-local skill for the changed paths (its campus group must report the guard skipped for this branch).
- `rg essential-maths apps deploy server/tests` shows only the lines this spec keeps or adds on purpose; list them in the PR.
- Exercised in the running app: the campus shows MATH 101 and no Essential Maths, a MATH 101 lecture opens, and the old link shows "not on the menu".
- Docs of step 5 updated; `docs/m1-plan.md` and the handover memory at close. CLAUDE.md needs no change.
- Review: deterministic checks first, then Fable 5.2 reviews the whole diff, with a cross family pass on Cursor `grok-4.7-medium` beside the first pass and the settled points list for each; repeat until no high or medium finding (decision-32). Then one PR; the founder merges.
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): parked, blocked on decision-35 (proposed).
<!-- SECTION:NOTES:END -->
