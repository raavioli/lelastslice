---
id: LLS-22
title: 'ci-local: one shared Rust build cache, and only the suites a change can affect'
status: To Do
assignee: []
created_date: '2026-11-11 06:51'
updated_date: '2026-11-11 14:54'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 40000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder choice 2026-11-11, after measuring ci-local. One run is 19 or 20 serial steps, about 548 s on the LLS-18.1 run: e2e 222 s (41%), cargo test 145 s (26%), web unit 71 s (13%), board-check.test.sh 41 s. No CARGO_TARGET_DIR is set, so each worktree compiles Rust from cold and keeps its own target folder: 4.8 to 8.6 GB each, about 30 GB across 5 folders; clippy took 52 s in a fresh worktree against 1 s warm. (1) One shared Rust build cache across worktrees, a shared target dir or sccache. (2) Scope the steps to what a diff can affect, reusing ci-changes.sh from the parked LLS-16 worktree (.claude/worktrees/lls-16-ci-minutes); the merge train full run (LLS-18.2) stays the backstop. Also: .vitest/ is not gitignored, so a stray vitest json reporter file trips the clean tree preflight.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A second worktree runs clippy and cargo test without a cold compile, measured against the 52 s cold baseline
- [x] #2 ci-local on a docs or board only change skips the cargo and e2e steps, and a scope map test with controls proves each mapping
- [ ] #3 Disk used by Rust build folders across worktrees measured before and after
- [x] #4 .vitest/ is gitignored
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Shared cargo target: CARGO_TARGET_DIR under the clone git dir (.git/ci-local-target), set by ci-local only. Measured: cold clippy into the empty shared dir 45.2 s; warm clippy 0.33 s; second path (git archive copy) clippy 0.75 s and cargo test --no-run 0.49 s with no recompile; same copy with every .rs touched: clippy 16.2 s, test build 36.0 s. Disk: main target 8.6G before (the only target folder of the 5 checkouts); shared dir 6.7G after; main target left in place. Scope map: .claude/skills/ci-local/ci-scope.sh with ci-scope.test.sh; ci-local --full or CI_LOCAL_FULL=1 forces the full run. A backlog only diff runs board steps plus the Markdown lint.

Reopened 2026-11-11 in the tooling stack. The shared CARGO_TARGET_DIR (AC#1) was removed: the full ci-local run showed cargo reusing test binaries built in another copy of the repo, whose compiled in paths (CARGO_MANIFEST_DIR) then read that copy files, so 2 api tests failed reading /private/tmp/lls-copy/courses. A shared cache needs a tool that caches compiler output without sharing the binaries, for example sccache; that is the remaining work for AC#1 and AC#3. AC#2 (scope map) and AC#4 (.vitest/ ignored) are met and landed.
<!-- SECTION:NOTES:END -->
