---
id: LLS-7
title: 'Guard main, and check that a board PR touches only backlog/'
status: Done
assignee: []
created_date: '2026-11-10 05:11'
updated_date: '2026-11-11 14:38'
labels:
  - tooling
dependencies: []
priority: high
type: chore
ordinal: 14000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Nothing guards main in this repo: no git hooks are installed, and GitHub refuses branch protection on this private repo on the free plan (HTTP 403, 2026-11-10). doc-1 rule 3 lets Claude merge a PR that changes only backlog/ files, so that condition needs a mechanism, not only prose.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A local hook refuses a commit on main and a push to main, with a test and a negative control
- [x] #2 A CI check fails a board/ branch PR that changes any path outside backlog/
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
2026-11-10: the main guard half is done by LLS-15 (PR #49): .githooks/reference-transaction and pre-push, armed with .githooks/arm.sh. What remains here is the CI check that a board/ pull request touches only backlog/.

2026-11-11: AC#1 was met by LLS-15 (PR #49): .githooks/reference-transaction and pre-push, tested by .githooks/hooks.test.sh (refused 'commit on main', 'push a branch to main', and the allowed fast forward cases), run again on this branch: all passed. AC#2: .github/scripts/board-scope.sh with board-scope.test.sh, run in the ci.yml board job and mirrored in ci-local.sh. The branch comes from GITHUB_REF_NAME, which the runner sets to the ref a person picks for the manual run; a local run uses the checked out branch.
<!-- SECTION:NOTES:END -->
