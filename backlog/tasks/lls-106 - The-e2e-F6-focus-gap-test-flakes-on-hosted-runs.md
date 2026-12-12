---
id: LLS-106
title: The e2e F6 focus gap test flakes on hosted runs
status: To Do
assignee: []
created_date: '2026-12-11T12:25:10Z'
updated_date: '2026-12-12T07:07:31Z'
labels:
  - web
  - ci
milestone: m-1
dependencies: []
priority: high
type: bug
ordinal: 117000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
apps/web/e2e/windows.spec.ts, the F6 focus gap test (line 271 on main 0536710), failed in 1 of 4 hosted runs on PR #140 (run 48721874450, ubuntu-24.04-arm) and passes locally (30 of 30 repeats on macOS). The other failed run on #140 was a different test, from before the LLS-96 fix. Corrected 2026-12-12: an earlier version of this ticket said 2 of 4.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The cause is named from the hosted run traces
- [ ] #2 After the fix, the spec repeated at least 10 times on a hosted run passes every time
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-12 diagnosis (session 8a612943): the hosted failure is at the precondition expect(await gap.held()).toBeGreaterThan(0), Received 0, before F6 is pressed; the F6 handler is not implicated. A first fix (every performance.now() in the gap reads 50 ms ahead, plus expect.poll) was withdrawn after review: Opus and Grok both traced that it behaves the same as the old latch inside the gap (scheduler 0.28.0 takes startTime before the commit). The cause is not known. Next: a hosted run with tracing on for this spec only (trace retain-on-failure for every test measured about 45% more CPU on windows.spec.ts locally, so not suite wide), repeated at least 10 times, to name the cause from the trace.
<!-- SECTION:NOTES:END -->
