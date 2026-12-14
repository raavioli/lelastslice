---
id: LLS-114
title: >-
  Web notes sync test fails after 2026-12-12: the tombstone prune window passes
  the fixture date
status: Done
assignee:
  - '@claude'
created_date: '2026-12-12T13:36:31Z'
updated_date: '2026-12-14T07:24:04Z'
labels:
  - web
  - ci
dependencies: []
priority: high
type: bug
ordinal: 125000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
apps/web/src/notes-sync/sync.test.ts a_wire_fixture_round_trips_on_server_and_client fails on main since 2026-12-12T10:06Z: notesStore.ts prune keeps tombstones for TOMBSTONE_DAYS = 30, and the shared fixture server/tests/fixtures/notes-wire.json deletes n2 at 2026-11-12T10:06Z. Hosted CI passed earlier that day. The Rust test sharing the fixture has no age rule.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The web test freezes the clock (Date only) inside the fixture window, and passes on any date
- [x] #2 Removing the frozen clock makes it fail today (negative control); other web tests with literal fixture dates are checked for the same window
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
PR #145 (merge 36b3e54, 2026-12-14): the sync test fakes only Date inside the fixture window; the shared fixture is unchanged because the Rust test reads it. Negative control: without the frozen clock it fails. Hosted CI 49226537476 attempt 2 green on head a5874e7, 7 of 7 jobs; attempt 1 failed only on the LLS-106 flake.
<!-- SECTION:FINAL_SUMMARY:END -->
