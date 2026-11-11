---
id: LLS-31
title: 'Web: apply the signed out marks rule from decision-7'
status: Done
assignee: []
created_date: '2026-11-11 08:47'
updated_date: '2026-11-11 16:42'
labels:
  - web
dependencies: []
priority: medium
type: feature
ordinal: 46000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Held from LLS-5.4 (finding F3): what happens to a mark made while signed out, with the device owner still set. decision-7 in backlog/decisions holds the founder choice; this ticket implements it once decided. Today a signed out mark carries no account and is written under the old owner, and the next sign in by another account wipes it. Also covers the pre existing path noted from the LLS-5.4 review: a late /api/me answer after a timed out sign out can adopt the old account on the cleared device.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The rule chosen in decision-7 is implemented test first, with a control, and docs/specs/synced-progress.md states it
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
