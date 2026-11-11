---
id: LLS-21
title: 'Founder decision: what happens to progress marked while signed out'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
updated_date: '2026-11-11 06:51'
labels:
  - decision
dependencies: []
priority: medium
type: task
ordinal: 31000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From LLS-5.4 finding F3. With the device owner still set and the learner signed out (expired session, sign out in another tab, a failed clear), a mark is written under the old owner, and the next sign in by another account wipes it. docs/specs/synced-progress.md says such work is claimed by the next sign in, but the fix that does that also hands the earlier account unpushed rows to the new account. Choose: the next sign in claims signed out marks, or signed out marks are refused.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder chose one rule; LLS-5.4 or a follow up implements it and the spec says it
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
From the LLS-5.4 review, pass 1, pre-existing: a /api/me answer that arrives after a sign out timed out and the device was cleared can adoptUser the old account on the now empty device, so later signed out marks belong to A and are wiped if B signs in next. LLS-5.4 round 4 stops a hung last sync from doing this (alive check before adoptUser); any rule chosen here should cover the same path.
<!-- SECTION:NOTES:END -->
