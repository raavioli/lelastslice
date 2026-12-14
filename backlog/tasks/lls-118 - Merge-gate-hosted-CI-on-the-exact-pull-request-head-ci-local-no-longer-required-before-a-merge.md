---
id: LLS-118
title: >-
  Merge gate: hosted CI on the exact pull request head, ci-local no longer
  required before a merge
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T09:46:34Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 128000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
decision-41 (founder 2026-12-14). lls-ticket section 9 still requires a ci-local exit 0 at the pinned head before a merge, and the default Definition of Done item 3 requires ci-local; both move to the hosted run on the exact head as the gate, with ci-local kept for costly to fail runs before a push.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 lls-ticket section 9 step 1 makes a green hosted run on the exact pull request head the merge gate, pinned with --match-head-commit, says what to do with a failed job, and no longer requires ci-local before a merge
- [ ] #2 backlog/config.yml Definition of Done item 3 states the hosted run on the exact head and keeps ci-local only for costly runs before a push
- [ ] #3 Every other statement of the old gate in skills, agents, workflows and docs is changed, found by a search shown in the PR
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
