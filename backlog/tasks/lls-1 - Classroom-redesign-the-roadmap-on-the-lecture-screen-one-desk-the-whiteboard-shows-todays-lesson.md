---
id: LLS-1
title: >-
  Classroom redesign: the roadmap on the lecture screen, one desk, the
  whiteboard shows today's lesson
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 05:10'
updated_date: '2026-11-10 08:45'
labels:
  - web
dependencies: []
references:
  - 'https://github.com/raavioli/lelastslice/pull/44'
priority: high
type: feature
ordinal: 1000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Built to the founder brief of 2026-11-07. Was TASK-289 on the isogridz wiki board, removed there by founder ruling (wiki commit 808cbe0e) because that board is for wiki work only. PR #44 on branch feat/classroom-redesign, worktree .claude/worktrees/classroom-redesign. Saves locally only; server sync is LLS-2.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The lecture screen opens a Roadmap window with all 7 seasons and their episodes as stops; each stop opens its lecture, cheat sheet and flash cards
- [ ] #2 One personal desk holds notes, reminders and bookmarks; a bookmarked cheat sheet or deck sits on the desk as a folder
- [ ] #3 The whiteboard shows today's lesson: the first published stop not done, in course order, with a button that opens it
- [x] #4 PR #44 merged on the founder's merge and push
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #44, landed as 1d7d3b2 on 2026-11-10 on the founder merge and push. CI green on the PR (server, web, e2e, images). Acceptance criteria 1 to 3 were built and tested in session 0554bf24 (Playwright 149 of 149 then); this closing session did not re-verify them by hand. Not run: the e2e-stack suite against a compose stack rebuilt from the branch. Notes, bookmarks and reminders are local only; server sync is LLS-2.
<!-- SECTION:FINAL_SUMMARY:END -->
