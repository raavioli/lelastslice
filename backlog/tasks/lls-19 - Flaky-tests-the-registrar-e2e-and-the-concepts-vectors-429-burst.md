---
id: LLS-19
title: 'Flaky tests: the /registrar e2e and the concepts vectors 429 burst'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 18:15'
updated_date: '2026-11-11 08:47'
labels:
  - tooling
dependencies: []
priority: high
type: bug
ordinal: 26000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Two tests failed some runs with unchanged code. (1) apps/web/e2e/windows.spec.ts, "addresses > /registrar opens the campus with the Registration window up": main run 42865648086 (82257ab, self hosted runner) failed at expect(map(page)).toBeVisible(), element not found within 5000ms; PR #54 run 42852318869 passed with the same app code. Cause: the campus map first render is CPU bound (about 5,900 SVG nodes) on the slow React dev build, and the runner VM shares this Mac. (2) server/tests/concepts_vectors.rs the_endpoint_limits_each_client_and_says_when_to_retry, and the same pattern in concepts_search.rs: the twenty first request of a burst was admitted (left 200, right 429) when the burst took over one second and a token refilled; an earlier note that said a 429 arrived inside the burst had it backwards. A flaky suite makes a red merge train (LLS-18) hunt for a pull request that broke nothing, so this lands first.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Each flake reproduced on demand, by a repeat loop or a forced condition, with the cause named
- [ ] #2 Each fixed at its cause, not by a longer timeout or a retry, and the repeat loop then passes every time
- [x] #3 The repeat counts and pass totals are recorded in the final summary
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #66, merge commit c1ed6aa (2026-11-11). Flake A, the /registrar e2e: reproduced on demand by a 16x CPU throttle against the dev server (failed 3 of 3; with the fix 20 of 20 passed), cause the CPU bound first render of the campus map on the slow React dev build. Per the founder choice, e2e now serves the production build from a directory per run (about 2.2x headroom; ci-local e2e 222 s to 157 s); unit tests regained the dev checks with StrictMode and a console guard, each rule with a kept control; the throttle spec is opt in (E2E_SLOW=1). The registrar spec passed 40 of 40 in a loop. AC 2 is met for flake B only: flake A is mitigated, and its cause, the render cost, is LLS-23. Flake B, the rate limit tests: reproduced on the real database with a pause in the burst (left 200, right 429); Client::until_limited allows exactly the refill, applied to concepts_vectors.rs and both blocks in concepts_search.rs; each rate test passed 10 of 10 in a loop. Opus review, five passes. ci-local 20 of 20; both images build on the Colima testdb VM.
<!-- SECTION:FINAL_SUMMARY:END -->
