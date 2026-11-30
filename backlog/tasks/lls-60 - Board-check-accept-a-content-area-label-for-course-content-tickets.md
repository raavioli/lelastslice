---
id: LLS-60
title: 'Board check: accept a content area label for course content tickets'
status: Done
assignee: []
created_date: '2026-11-27T15:03:21Z'
updated_date: '2026-11-30T12:10:05Z'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 73000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-11-25: content tickets go on the one board with a content area label, so the content session can file its course tickets here. Today doc-1 says the board holds code tickets only and .github/scripts/board-check.mjs accepts five area labels (web, server, deploy, packages, tooling), so a ticket labelled content alone fails with "has no area label". This ticket adds content as a sixth area label in board-check.mjs, a case in board-check.test.sh that pins the label, and the matching rule text in doc-1.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A To Do feature labelled content and nothing else passes board-check, shown by a case in board-check.test.sh that fails before the change
- [x] #2 Negative control: with content removed from AREAS in board-check.mjs, that case fails; restored, it passes
- [x] #3 doc-1 states the content label, what it is for, and cites the founder ruling of 2026-11-25
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Measured 2026-11-27 with Backlog.md 1.57.4. AC1: the pinned case "an open content ticket labelled content alone passes" failed before the change with "LLS-9001 has no area label, one of: web, server, deploy, packages, tooling" (1 failed), and passes after. AC2: with content removed from AREAS the same case fails (exit 1); restored it passes (exit 0); the suite --controls pass reports it not built for each skipped edit. AC3: doc-1 "What this board is" names the content label and cites this ruling. Also: the founder, decision and review message now reads "which marks work that is not a ticket (doc-1)", test first (9 cases red, then green). CLI behaviour cited in doc-1 and the board-check.mjs header, measured on scratch boards: task create refuses an unknown status, a missing dependency and a missing parent; task edit refuses an unknown status and a missing dependency; task demote of a parent leaves the child parent_task_id pointing at a draft; a hand edited status, dependency or parent passes task list and doctor (exit 0); no CLI command checks labels; doctor exits 1 on a self dependency. Six review passes (Opus), the sixth found nothing new.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #107, merge commit 6e0b087 (head 3dbe249), on the founder merge and push 2026-11-30. content is the sixth area label in board-check.mjs with a pinned test; doc-1 states it and the full list of what the board check enforces. DoD 6 (course content) does not apply. Worktree and branch removed 2026-11-30.
<!-- SECTION:FINAL_SUMMARY:END -->
