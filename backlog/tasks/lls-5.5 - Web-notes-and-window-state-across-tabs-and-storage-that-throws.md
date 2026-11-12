---
id: LLS-5.5
title: 'Web: notes and window state across tabs, and storage that throws'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 05:10'
updated_date: '2026-11-12 05:44'
labels:
  - web
dependencies: []
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 10000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pass 1 findings. (1) apps/web/src/windows/NotesWindow.tsx reads localStorage once at mount and writes the whole object back on each change with no storage listener, so two tabs erase each other's notes (CONFIRMED). (2) WindowsProvider.tsx and NotesWindow.tsx read the global localStorage outside the helpers' try blocks, so a browser that throws on window.localStorage (all cookies blocked) crashes the campus to the error page (code CONFIRMED, browser behaviour PLAUSIBLE). (3) WindowHost.tsx: Escape closes the front window even from a focused text input, losing a half typed note.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A failing test reproduces each finding before its fix
- [x] #2 A note added in one tab survives an add in another tab
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Every step of .github/workflows/ci.yml passes locally, plus markdownlint-cli2 from the repo root
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Adversarial review repeated until a pass finds nothing new, then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges on green CI (doc-1)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Landed in PR #88 (2026-11-12). Notes, bookmarks and reminders in format v2 under lls.notes.v2 with one pure merge (founder: built for LLS-2); safeLocalStorage; Escape leaves a field first (founder choice), acts on the window holding focus; six Opus reviews. Follow ups: LLS-43 (a covered window can hold focus), LLS-41.
<!-- SECTION:NOTES:END -->
