---
id: LLS-95
title: CI runs on GitHub hosted ubuntu-24.04-arm runners
status: Done
assignee:
  - '@claude'
created_date: '2026-12-08T16:39:21Z'
updated_date: '2026-12-09T17:57:42Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 107000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-39 (founder 2026-12-08): move ci.yml from the self-hosted runner (none registered; repo public) to the free standard GitHub hosted ubuntu-24.04-arm runner, workflow_dispatch only. Trial runs 48103727465 and 48105942599 on branch tooling/ci-trial-hosted: whole run 9m32s and 7m49s wall time; server, web, board and images pass; tooling needed the backlog CLI; one e2e test fails on Linux (LLS-96).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 All six jobs in ci.yml run on ubuntu-24.04-arm and ci.yml stays workflow_dispatch only, with a test that fails if a pull_request or pull_request_target trigger is added
- [x] #2 The tooling job installs backlog.md@1.57.4 with markdownlint-cli2, and ci-local mirrors it (the drift test passes)
- [x] #3 deploy/ci-runner and the docs that describe the self-hosted runner say it is retired, or are removed, per the decision
- [x] #4 Demo: one dispatched run on GitHub with every job green except any job still blocked by LLS-96, with its run id and timings in the ticket notes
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #138 (7d5b050) on 2026-12-09: every ci.yml job runs on GitHub hosted ubuntu-24.04-arm, workflow_dispatch only, enforced by .claude/skills/ci-local/ci-hosted.test.sh (runner, Node pin with the shared setup-node, step order, no job container, lsof before cargo test) and ci-local.test.sh (triggers, map and plain string forms); tooling installs backlog.md@1.57.4 with markdownlint-cli2@0.24.0, mirrored in ci-local; deploy/ci-runner RETIRED, files kept (founder 2026-12-09; reuse needs the repo private or require_private changed). AC 4 runs: 48355994110 (9m43s) and 48364258633 (8m46s; server 8m39s, tooling 7m21s, e2e 7m10s, images 2m20s, web 1m26s, board 1m25s), 5 of 6 green, e2e 246 passed and 1 failed, the LLS-96 test. Run 48353604526 caught lsof naming Node 26 node-Main on Linux; fixed. Opus 2 rounds plus a narrow pass; Composer cross pass; ci-local 53 of 53.
<!-- SECTION:FINAL_SUMMARY:END -->
