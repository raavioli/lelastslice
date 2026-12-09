---
id: LLS-76
title: Pilot invite list
status: Done
assignee:
  - '@claude'
created_date: '2026-12-07T09:39:10Z'
updated_date: '2026-12-08T15:38:51Z'
labels:
  - server
dependencies: []
priority: high
type: feature
ordinal: 89000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 6c (docs/m1-plan.md). Only invited emails may sign up during the pilot.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 An allowlist of emails, set by configuration, is checked when a magic link is requested
- [ ] #2 An email not on the list gets no link and the response does not reveal whether an account exists, with tests and a negative control
- [ ] #3 Demo: on a local stack, an invited address signs in and another does not; the staging check is LLS-74 #6 (founder, 2026-12-08)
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Merged as PR #130 (6bb90f0) on 2026-12-08: INVITE_EMAILS gates magic link request and verify, Google, Apple and passkey sign in; same 202 for unlisted requests; existing sessions kept. Opus and Grok 2 rounds plus final lows; ci-local 35 of 35; browser demo with a list off control. Staging check is LLS-74 #6.
<!-- SECTION:FINAL_SUMMARY:END -->
