---
id: LLS-123
title: >-
  Harness agnostic guards: a git hook refuses deleting an unlanded branch,
  cc-safety-net in every harness, a GitHub ruleset on main
status: To Do
assignee: []
created_date: '2026-12-14T13:20:35Z'
updated_date: '2026-12-19T17:19:13Z'
labels:
  - tooling
dependencies: []
priority: high
ordinal: 132000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
From the 2026-12-14 mistake analysis (the learning log groups 201 entries into 7 families; acting beyond what was asked is 34, checks that cannot fail 50) and a spike the founder asked for. Spike results, measured in a temp repo and through cc-safety-net 2.9.6 checkCommand (MIT), nothing installed: (1) a reference-transaction hook that, in the prepared state, reads the current tip of any refs/heads ref being deleted and refuses when it is not an ancestor of origin/main, refused git branch -D and git update-ref -d of an unlanded branch, allowed deleting a landed one, and left commits and pushes working; git passes a zero old value on branch -D, so the hook must read the ref itself (the first version failed for that reason). Its gap: git -c core.hooksPath=/dev/null switches it off. (2) cc-safety-net denied git branch -D in every form, including with core.hooksPath and inside the compound command that lost a commit on 2026-12-14, plus push --force, reset --hard, clean -fdx and worktree remove --force; it allowed update-ref -d, commit and push with --no-verify, and rm -rf of a lane folder. Together they close branch loss from any harness; --no-verify is left to the hosted CI gate and a GitHub ruleset (available on free public repos per GitHub docs).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A reference-transaction hook in .githooks refuses deleting a local branch whose tip is not in origin/main, armed by .githooks/arm.sh, with tests for branch -D, update-ref -d, a landed branch allowed, and normal commits and pushes unaffected; each fails first
- [ ] #2 cc-safety-net runs in Claude Code, Cursor and Antigravity for this repo, and a test shows git branch -D and the core.hooksPath bypass denied in each; whether it installs user wide or per repo is decided by the founder first
- [ ] #3 A GitHub ruleset on main blocks force pushes and deletion, verified by a refused attempt
- [ ] #4 The learning log entries this closes are marked Closed by with the hook and ruleset paths
- [ ] #5 Folded from LLS-147: git branch -D on a branch already in origin/main is refused, with a message to use git branch -d (LLS-147 criterion 2 is superseded by criterion 1 here, which refuses deleting an unlanded branch)
- [ ] #6 Folded from LLS-147: a land script asserts that origin/main equals the pushed commit before it removes the worktree or the branch, and exits non zero otherwise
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder 2026-12-19, retro consolidation: LLS-147 is folded into this ticket (one branch delete guard); its learning log evidence: force delete with -D logged 9 times, 8 after destructive-git.mjs answered ask.
<!-- SECTION:NOTES:END -->
