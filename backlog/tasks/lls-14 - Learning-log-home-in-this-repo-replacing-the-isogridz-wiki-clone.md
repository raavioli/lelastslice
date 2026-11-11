---
id: LLS-14
title: 'Learning log home in this repo, replacing the isogridz wiki clone'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 05:39'
updated_date: '2026-11-11 11:14'
labels:
  - tooling
  - founder
dependencies: []
priority: high
type: chore
ordinal: 21000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-11-10: Le Last Slice carries no isogridz wiki; its learning log entries live in this repo own knowledge base. The clone at .claude/isogridz-wiki was removed on 2026-11-10 after checking it held nothing unique (0 commits missing from origin on both log branches, no stash, clean tree, no worktree), and its .git/info/exclude line was dropped. Still pointing at the clone: ~/.claude/skills/learning-log/SKILL.md and its where-to-write.test.sh (global config, the founder approves the edit), and the handover memory. Owed entries from session 2026-11-10: (1) break: a draft board doc claimed a guard on main exists in this repo, unmeasured; caught by checking hooks and branch protection. (2) break: a path filter treated quoted git status paths as outside backlog/, so a check looked clean when it had not run. Proposed home: docs/learning-log/, unless the founder names another place. KEOPS, under development, is the later candidate.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The founder approves the folder and the entry format
- [x] #2 The learning-log skill writes Le Last Slice entries to that folder, with a test that fails on the old clone path
- [x] #3 The two owed entries from 2026-11-10 are written there
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Founder approved docs/learning-log/ and the entry format on 2026-11-10, from the LLS-16 session (session 16985f6e). The folder holds README.md (layout and fields), mistakes/ and practices/, one shard per session per half, named YYYY-MM-DD-<session id first 8>.md. The two owed entries are in docs/learning-log/mistakes/2026-11-10-lls-14-owed.md, holding only what this ticket recorded; their missing fields say so. Session 16985f6e wrote its own two shards.

Still open: criterion 2, pointing ~/.claude/skills/learning-log/SKILL.md and its where-to-write.test.sh at docs/learning-log/ for Le Last Slice, with a test that fails on the old clone path. That is global config, so the founder approves the edit first. No script derives counts yet.
Criterion 2 met with a project skill, lls-learning-log, instead of editing the global learning-log skill (founder approved 2026-11-11); the global skill is untouched and the repo CLAUDE.md points sessions at the project skill.
<!-- SECTION:NOTES:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #69, merge commit 74a059c (2026-11-11); this session's shards as PR #70 (3d8567b). .claude/skills/lls-learning-log: SKILL.md, lane.sh (a session's own worktree on a docs/learning-log branch per session id, never resetting a branch; refuses a lane that would be the main checkout, a run from the old isogridz wiki clone, a path owned by another repo, a branch live elsewhere), counts.sh (derived counts, mawk safe), with lane.test.sh and counts.test.sh in the tooling job and ci-local, a control per rule. CLAUDE.md Learning log section; log README updated. The subagent rule is prose only: measured, a subagent shell has the same CLAUDE_* variables as its parent, so no env guard can tell them apart. Opus review, four passes. Tests pass on macOS and under the runner mawk 1.3.4. ci-local 22 of 22.
<!-- SECTION:FINAL_SUMMARY:END -->
