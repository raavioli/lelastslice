---
id: LLS-145
title: A Bash hook refuses git rev-parse --short given more than one ref
status: To Do
assignee: []
created_date: '2026-12-18T12:31:14Z'
labels:
  - tooling
milestone: m-1
dependencies: []
priority: low
ordinal: 153000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-18. `git rev-parse --short` takes one ref; given two it fails with "Needed a single revision" and stops the command chain it sits in. Platform sessions made this slip in two sessions running: 1ebfa0a9 (2026-12-17, logged twice that day) and 1ebd1cc1 (2026-12-18), both in docs/learning-log/mistakes, so the logged prevention did not change behaviour. Add a PreToolUse Bash guard beside .claude/hooks/pre-tool-use/bash/docker-guard.sh and lane-guard.sh, wired in .claude/settings.json the same way, that refuses a command running `git rev-parse` with `--short` (or `--short=N`) and two or more revision arguments, and names the fix in its message: `git rev-parse a b | cut -c1-7`. Project scope only (lelastslice settings stay in lelastslice).
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The hook refuses `git rev-parse --short A B` and `--short=8` with two refs, also inside a chain (&&, ;, a pipe) and under `git -C <path>`, with a message naming the fix
- [ ] #2 It allows `git rev-parse --short HEAD`, `git rev-parse A B` without --short, `--show-toplevel`, `--git-dir` and `--path-format=absolute --git-common-dir`, and text that only mentions rev-parse (an echo or a commit message)
- [ ] #3 A test file beside the hook covers every case above with a negative control, runs in the tooling job of CI and in ci-local, and ci-local.test.sh still passes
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
