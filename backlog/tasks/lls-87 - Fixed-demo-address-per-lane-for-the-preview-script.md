---
id: LLS-87
title: Fixed demo address per lane for the preview script
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T13:01:18Z'
updated_date: '2026-12-08T15:38:50Z'
labels:
  - tooling
dependencies: []
priority: medium
type: feature
ordinal: 95000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-12-07: demo previews use one fixed address per lane instead of a spare port each time, so links stop changing (deploy/preview.sh picks spare ports today). Gives up: if the port is taken, the preview fails to start instead of moving.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 deploy/preview.sh takes a lane port (for example 60100, 60200) and serves the campus there, with a test
- [ ] #2 A taken port makes the preview stop with a message naming the port and what holds it, with a test
- [ ] #3 docs/specs/episode-pages.md "Previewing a draft" states the fixed ports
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
Merged as PR #127 (e3e7cc6) on 2026-12-08: preview.sh --port N, server on N+1, taken port (any of 127.0.0.1, ::1, 0.0.0.0, ::, or an lsof listener) refused naming the holder, links only after both logs say ready. Opus 3 rounds plus a final pass; ci-local 34 of 34; demo on 60400.
<!-- SECTION:FINAL_SUMMARY:END -->
