---
id: LLS-152
title: >-
  Learning log lands only after a repeats and automation review, built into the
  skill
status: To Do
assignee: []
created_date: '2026-12-19T17:01:51Z'
labels:
  - tooling
  - learning-log
dependencies: []
priority: high
ordinal: 160000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder rule 2026-12-19: before a learning log lands, check its mistakes for repeat offenders and its practices for repeats, then name what could be automated (skill, hook, script, vendor neutral or harness, project or global) and bring it to the founder. Build it into .claude/skills/lls-learning-log: a Before landing step in SKILL.md and a repeats.sh that, for a new shard, prints each mistake class with its total and the earlier shards that hit it, and each practice title with earlier shards on the same theme. Global mirror: the claude-config learning-log skill, ticketed on the global side.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 repeats.sh given a shard prints, per mistake class, the total and the other shards (wrapped class lines included), and per practice the earlier shards with a matching title, tested with fixtures
- [ ] #2 SKILL.md has a Before landing step: run repeats.sh, list repeat offenders, repeated practices and automation candidates (project or global), and ask the founder before landing
- [ ] #3 A negative control: a fixture class split across two lines is still counted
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
