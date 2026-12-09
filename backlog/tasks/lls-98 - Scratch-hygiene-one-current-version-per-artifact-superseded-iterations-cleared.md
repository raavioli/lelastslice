---
id: LLS-98
title: >-
  Scratch hygiene: one current version per artifact, superseded iterations
  cleared
status: To Do
assignee: []
created_date: '2026-12-09T09:06:02Z'
updated_date: '2026-12-09T09:06:27Z'
labels:
  - hygiene
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 109000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-09: iterations leave outdated files behind. Measured that day: scratch/ holds 2.5 GB in 7038 files (content-session 2.0 GB), all git ignored, so nothing records what is current and a delete cannot be undone. Set a rule for iteration artifacts (snapshots, old renders, review drafts, check frames) and apply it once, with the founder approving every deletion list.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A written rule in docs/ says where iteration artifacts go, what counts as superseded, and when they are cleared (for example when the lane's PR lands)
- [ ] #2 A script lists scratch/ folders and files by lane, size and last change, and marks those whose ticket is Done; it deletes nothing
- [ ] #3 The founder approves the deletion list before anything is removed; the size before and after is measured and reported
- [ ] #4 Anything a lane still reads (a video builder, a review brief in use) is kept, checked against the open tickets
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
