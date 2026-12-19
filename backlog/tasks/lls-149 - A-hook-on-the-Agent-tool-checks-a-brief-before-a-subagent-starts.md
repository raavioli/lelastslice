---
id: LLS-149
title: A hook on the Agent tool checks a brief before a subagent starts
status: To Do
assignee: []
created_date: '2026-12-19T09:06:22Z'
labels:
  - tooling
milestone: m-1
dependencies: []
priority: medium
ordinal: 157000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder approved 2026-12-19 in curriculum session 36b40355, after a rules follow through audit of docs/learning-log (278 mistakes, 147 practices, 67 shards; the audit merged 264 mistakes into 20 classes, 18 of them recurring in the last 7 days, none fully enforced; figures from the audit, which ran read only). Founder ruled the fix lives in this repo's own hooks, like LLS-145, built test first by the platform session. Classes: briefs sent without verification (instructions not verified before they were given, the largest class, 28 entries before merging). The hook checks what can be checked mechanically.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A PreToolUse hook on the Agent tool in .claude/hooks refuses a prompt that names a write path that is not absolute
- [ ] #2 It refuses a prompt for lls-implementer or lls-ui-builder that names no final test run
- [ ] #3 It warns when a prompt about a library names no context7 lookup
- [ ] #4 A test file beside the hook covers each case with a negative control and runs in the tooling job of CI and in ci-local
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
