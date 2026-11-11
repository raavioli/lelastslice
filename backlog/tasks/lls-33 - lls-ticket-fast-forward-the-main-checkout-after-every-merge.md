---
id: LLS-33
title: 'lls-ticket: fast forward the main checkout after every merge'
status: Done
assignee: []
created_date: '2026-11-11 11:14'
updated_date: '2026-11-11 14:39'
labels:
  - tooling
dependencies: []
priority: high
type: chore
ordinal: 48000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Measured 2026-11-11: the main checkout sat 28 commits behind origin/main (a44be5c against d10cf13), because no step updates it after a merge. Sessions load CLAUDE.md and the project skills from the main checkout, and the CI runner supervisor runs runner.sh from it, so every session that day worked from stale rules and skills (for example without the PR #60 merge rules). The main guard hook allows exactly a fast forward to the remote main. Add the step to lls-ticket section 9 and to the board merge steps: in the main checkout, git fetch origin, then git merge --ff-only origin/main, refusing if the main checkout is dirty.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 lls-ticket section 9 and the board merge steps end with the fast forward of the main checkout, refused when it is dirty
- [x] #2 A test with a control shows the step brings a lagging main checkout to origin/main and leaves a dirty one untouched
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
