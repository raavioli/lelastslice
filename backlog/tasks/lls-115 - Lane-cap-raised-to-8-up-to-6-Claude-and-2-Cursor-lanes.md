---
id: LLS-115
title: 'Lane cap raised to 8: up to 6 Claude and 2 Cursor lanes'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-14T08:44:50Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 126000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-12-14: the lelastslice lane cap goes from 6 to 8 linked worktrees for good, up to 6 Claude lanes and up to 2 Cursor lanes, because the curriculum session alone held all 4 Claude lanes and the platform session had none. The lane guard hook (LLS-112) and the docs that state the cap move with it.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The lane guard asks when git worktree add would make a ninth linked worktree and is silent at the eighth; a test holds each case and fails first
- [ ] #2 docs/specs/agent-tooling.md and docs/m1-plan.md state 8: up to 6 Claude and 2 Cursor lanes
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
