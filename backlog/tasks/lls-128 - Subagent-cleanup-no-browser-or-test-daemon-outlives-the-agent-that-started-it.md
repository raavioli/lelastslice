---
id: LLS-128
title: 'Subagent cleanup: no browser or test daemon outlives the agent that started it'
status: To Do
assignee: []
created_date: '2026-12-17T03:15:57Z'
labels:
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 137000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the learning log of session 29134422 (2026-12-17): an lls-ui-builder agent left a playwright-cli browser daemon running, which blocked delivery of its reports for three fix rounds. Prior art, to vet before building our own (as for cc-safety-net, LLS-123): cc-reaper (github.com/thequert/cc-reaper), a Stop hook plus a PGID reaper for orphaned subagents, MCP servers and stale browser automation. Known gaps: SubagentStop does not fire when a background subagent is killed by TaskStop (claudeissues issue 92716); open Claude Code bugs 43944 and 19045 on orphaned processes. Builder briefs already say to leave nothing running.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A subagent that leaves a browser or test daemon running has it stopped, measured with a test that starts one
- [ ] #2 The founder chooses cc-reaper, our own hook, or both after a vetting note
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
