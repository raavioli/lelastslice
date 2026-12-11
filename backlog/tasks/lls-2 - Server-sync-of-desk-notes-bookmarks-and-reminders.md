---
id: LLS-2
title: Server sync of desk notes, bookmarks and reminders
status: To Do
assignee:
  - '@claude'
created_date: '2026-11-10T05:10:00Z'
updated_date: '2026-12-10T09:11:25Z'
labels:
  - web
  - server
dependencies:
  - LLS-1
priority: medium
type: feature
ordinal: 2000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The slice after the classroom redesign. Notes, bookmarks and reminders are local only after LLS-1; they should follow the learner across devices the way progress marks do, per docs/specs/synced-progress.md.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A note, bookmark or reminder made on one device appears on another after sign in
- [ ] #2 Sign out and account switch rules match docs/specs/synced-progress.md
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
Slice 1 (desk notes) landed 2026-11-30 as PR #109, merge commit 3de7226 (head 8c7ad5f), on the founder merge and push. Spec doc-7, release note doc-11. Reviews: lane-continue run wf_63a07ca8-b0f (8 Opus passes), then fix and UI rounds, 10 Cursor passes; the first Cursor pass found a back/forward cache data loss bug the Opus passes missed. Founder rulings 2026-11-30: an unowned device is ready, including while the session check loads. Open founder calls filed as decision-19 to decision-23 (subtitle wording, gated notice, clock limit, decision-10 switch cost, wipe dropping unknown fields). Not run in CI: test:e2e:stack (LLS-57 item 2). Next: slice 2 bookmarks, slice 3 reminders.

2026-12-10 board cleanup: back to To Do. Slice 1 (desk notes) landed in PR #109; bookmarks and reminders remain and no lane holds them.
<!-- SECTION:NOTES:END -->
