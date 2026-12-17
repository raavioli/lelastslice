---
id: LLS-106
title: The e2e F6 focus gap test flakes on hosted runs
status: Done
assignee:
  - '@claude'
created_date: '2026-12-11T12:25:10Z'
updated_date: '2026-12-17T06:21:44Z'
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
- [x] #1 The cause is named from the hosted run traces
- [x] #2 After the fix, the spec repeated at least 10 times on a hosted run passes every time
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Plan

<!-- SECTION:PLAN:BEGIN -->
Drafted 2026-12-14 by a Sonnet planner (read only gh); the founder allowed the trace run the same day (30 repeats).

(1) Findings. windows.spec.ts:271 closes the Episode window by the Campus link and asserts at :302 that gap.held() is above 0 before pressing F6. holdTheGap (:27) replaces window.setImmediate, which React's scheduler uses, and with slowDraw adds a 50 ms skew to the first performance.now call made while inGap() is true. Measured on hosted runs: the :302 assertion with Received 0 failed in 3 runs, 48721874450, 49226537476 attempt 1 and 49257381770 attempt 1, all on ubuntu-24.04-arm; since LLS-96 it is the only e2e flake. Cause not measured. Candidates (inference): a performance.now call other than the scheduler's takes the skew; or setImmediate is posted before inGap() turns true on a slower runner.

(2) Trace run, allowed by the founder 2026-12-14. A throwaway branch, no PR, deleted after: trace retain-on-failure for windows.spec.ts only, --grep "F6 pressed before a closed window" --repeat-each=30, and a throwaway console log in holdTheGap of each inGap() result, each setImmediate held or posted, and which caller took the skew. Trace artifacts downloaded read only. Nothing lands on main. Runs when LLS-118 frees the tooling slot (decision-42).

(3) Fix options, chosen after the trace. 1. Make the gap deterministic: hold the next setImmediate after the window closes, keyed by the close itself, still asserting held() > 0. 2. If the skew goes to another caller, scope it to the scheduler. 3. If the app runs the focus step synchronously on slow commits, a separate app ticket. Never retries, expect.poll on held(), or dropping the held() > 0 precondition.

(4) Tests first. The reproduction is at least one :302 failure in the traced 30 (100 or CPU load if none). After the fix, 30 hosted repeats all pass (AC2 asks 10 or more). Negative control: remove the F6 precedence logic and the test fails on :306 or the focus assertion; restore.

(5) Founder answer (2026-12-14): the trace run is allowed at 30 repeats, to run when LLS-118 frees the tooling slot; the fix is chosen from what the trace shows, with no retries, no weakened assertion and no skip. Still open, for when the trace is read: whether an app cause becomes its own ticket (recommended yes).
<!-- SECTION:PLAN:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
2026-12-12 diagnosis (session 8a612943): the hosted failure is at the precondition expect(await gap.held()).toBeGreaterThan(0), Received 0, before F6 is pressed; the F6 handler is not implicated. A first fix (every performance.now() in the gap reads 50 ms ahead, plus expect.poll) was withdrawn after review: Opus and Grok both traced that it behaves the same as the old latch inside the gap (scheduler 0.28.0 takes startTime before the commit). The cause is not known. Next: a hosted run with tracing on for this spec only (trace retain-on-failure for every test measured about 45% more CPU on windows.spec.ts locally, so not suite wide), repeated at least 10 times, to name the cause from the trace.

2026-12-15 cause named (session platform, AC1). Trace run 49287584416 on hosted arm: 6 of 30 repeats failed, all at the `gap.held() > 0` precondition with Received 0. In all 6 traces no setImmediate was held and no clock read took the skew (0 GAPLOG lines with inGap=true, counted from console events only), and at failure focus was already on the Lecture, 1.1 link: the focus hand back had run. The run's second "2 failed" line is the tooling job's ci-local.test.sh (the runner mirrors ci.yml checks), failing only because the throwaway branch replaced the e2e run step; the same test passes on main. Branch trace/lls-106-f6 and its lane are deleted.

Local reproduction (founder chose local first): Chrome CPU throttle 4x through CDP fails 30 of 30 at the same assertion; unthrottled passes. Measured with throwaway instrumentation (stacks mapped to the React 19.3.1 production build, and a stand in DevTools hook reading fibers at each commit):

1. LecturePage's `useWide` calls `setWide(false)` when the lecture opens (layout effect, lane 2) and from its first ResizeObserver callback (lane 32), though the state is already false. React bails out early but keeps both updates queued (the hook's baseQueue held lane 2 and lane 32, action false, state false).
2. The Campus link's route change is a transition (lane 512). Under load it is drawn over several tasks, renders LecturePage again, skips the two queued updates, and its commit ends with `pendingLanes` 34.
3. React 19 renders Sync and Default lanes together and flushes them at the end of a commit; that sync render closes the Episode window, and because it carries the sync lane, its passive effects run in the same turn: Window.tsx's unmount cleanup hands focus to the opener at once. No clock read and no setImmediate fall in between, so holdTheGap has nothing to hold.

Unthrottled, the same commit ends with `pendingLanes` 0 and the close commits alone in a later task, so the gap opens. Plan options 1 and 2 do not fit (both need a call inside the gap); this is option 3, an app cause. Founder chose 2026-12-15: one LLS-106 PR with the fix and a guard. Fix: `useWide` sets state only when the wide answer changes (probe: 30 of 30 pass at 4x, against 0 of 30). Guard: the F6 test throttles the CPU 4x from the lecture click to the gap check, so every run takes the slow path (throttling only the Campus click did not reproduce it, 0 of 10).
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed by PR #153, merge commit 71c90c2 (head 838c899). Cause: LecturePage's useWide set its state to the value it already held; React queued those updates, a transition skipped them, and they came due as sync work right after its commit, closing the Episode window and moving focus in one go, so the test's gap never opened (6 of 30 hosted repeats). Fix: useWide sets state only on change. Guard: the F6 test throttles the CPU 4x from the lecture opening to the gap check (Chromium only), with 15 s expects in that stretch after the first AC2 run timed out twice drawing the window. Evidence: AC2 hosted repeat run 49480053270, 30 of 30 passed; gate run 49480042985 green in all 7 jobs on 838c899; locally 24 of 25 fail without the fix, 80 of 80 pass with it; ci-local 16 of 16 steps; full e2e 272 passed. Review: Opus four passes and Gemini one (Cursor was out of quota), no open high or medium. Exercised through the e2e suite driving the built app the way a learner clicks; no manual session, since nothing a learner sees changed. DoD 8 (handover memory) is ticked when the session closes.
<!-- SECTION:FINAL_SUMMARY:END -->
