---
id: LLS-113
title: >-
  Cursor model check: the week s working non Claude models, checked before a
  Cursor run
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T08:56:21Z'
updated_date: '2026-12-14T07:55:11Z'
labels:
  - tooling
dependencies: []
priority: medium
type: feature
ordinal: 124000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder rule 2026-12-12: "Cursor" means non Claude models through cursor-agent, smoke tested each week. On 2026-12-12 Codex 5.3 was refused by the plan only when a review was already launched. A script that lists and smoke tests the models, and a check at the point of use, make the rule fire.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 .claude/bin/cursor-models.sh lists the models, drops every claude-* one, smoke tests each with a one word prompt in ask mode, and caches the passing list with its date; with --cached it prints the list when it is under 7 days old
- [x] #2 .claude/bin/run-agent.sh --runtime cursor refuses, with the passing list, a model that is claude-* or not on this week s list; tested with a fake cursor-agent so no real model is called
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #146 (merge 58861eb, 2026-12-14). Hosted CI 49237682116 green on head 261f0f2, 7 of 7 jobs, after a fix for a bash 5 syntax error in cursor-models.sh (a line opening with a pipe) that macOS bash 3.2 accepted. cursor-models.sh caches the week s passing non Claude models; run-agent.sh --runtime cursor refuses claude, auto and unlisted models.
<!-- SECTION:FINAL_SUMMARY:END -->
