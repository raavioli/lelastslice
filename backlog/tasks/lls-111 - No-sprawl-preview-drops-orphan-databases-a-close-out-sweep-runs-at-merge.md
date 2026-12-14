---
id: LLS-111
title: 'No sprawl: preview drops orphan databases; a close out sweep runs at merge'
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T08:56:18Z'
updated_date: '2026-12-14T07:24:05Z'
labels:
  - tooling
  - deploy
dependencies: []
priority: high
type: feature
ordinal: 122000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The founder ruled on 2026-12-12 that a session removes what it creates. The close out of session 8a612943 found 3 orphan lls_preview_* databases (no connections, no preview running) left by previews that were killed instead of stopped. A memory rule cannot make this happen; a check that runs can.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 deploy/preview.sh, at each start, drops lls_preview_* databases that have no connection and belong to no running preview, and says which; a database in use is never dropped (each case held by a test that fails first)
- [x] #2 .claude/bin/sweep.sh prints the close out table (lanes, branches, previews, listeners on preview ports, orphan test and preview databases, oversized memory files) and exits non zero when something is left; tested with a fixture for each row
- [x] #3 .claude/skills/lls-ticket/SKILL.md section 9 runs sweep.sh after removing the worktrees and branches, and a session does not report closed until it exits 0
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
PR #145 (merge 36b3e54, 2026-12-14): lelastslice-server db orphans lists idle lls_preview_ and lls_test_ databases, .claude/bin/sweep.sh prints the close out table, and lls-ticket section 9 runs it. Criterion 1 is NOT met and stays unticked: the automatic drop at preview start was removed after the Opus review found it could drop another session idle preview database (ownership seen only under its own TMPDIR). The drop moves to a follow up ticket that designs a sound ownership record first. Hosted CI 49226537476 attempt 2 green on head a5874e7, 7 of 7 jobs.
<!-- SECTION:FINAL_SUMMARY:END -->
