---
id: LLS-155
title: >-
  A session end hook refuses to close while work sits in temp or the handover
  names a missing file
status: To Do
assignee: []
created_date: '2026-12-19T17:19:23Z'
labels:
  - tooling
milestone: m-1
dependencies:
  - LLS-154
priority: medium
ordinal: 163000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder 2026-12-19, retro: work is lost at handover when it sits in a session scratchpad or /tmp, which reboots and new sessions never see; the founder has seen it several times. Curriculum session 36b40355 hit it: three figure drawers wrote their generator scripts to the scratchpad, and they were rescued by hand before the scratchpad was emptied. A script exists today, git ignored: `scratch/content-session/tools/closeout-check.sh SCRATCHPAD HANDOVER`. It exits 1 when the scratchpad is not empty, when the handover names an absolute path that does not exist, or when a file under /private/tmp (outside the harness's own claude-501 folder) changed in the last 24 hours mentions lelastslice work. Its three failure controls were run on 2026-12-19. This ticket makes it a project hook at session end, beside LLS-154's session start checklist, so no session can skip it, and moves the script into the repo.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 closeout-check.sh moves into the repo (a tooling path the platform session picks), with a test for each of its three checks and a negative control for each
- [ ] #2 A project SessionEnd (or Stop) hook in .claude/settings.json runs it for the session's own scratchpad and the handover file the session names, and warns the session on failure
- [ ] #3 The hook and LLS-154's session start checklist are documented together as the open and close routine of a session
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
