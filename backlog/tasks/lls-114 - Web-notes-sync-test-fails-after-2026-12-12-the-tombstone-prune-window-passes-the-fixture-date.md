---
id: LLS-114
title: >-
  Web notes sync test fails after 2026-12-12: the tombstone prune window passes
  the fixture date
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-12T13:36:31Z'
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
- [ ] #1 The web test freezes the clock (Date only) inside the fixture window, and passes on any date
- [ ] #2 Removing the frozen clock makes it fail today (negative control); other web tests with literal fixture dates are checked for the same window
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
