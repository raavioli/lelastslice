---
id: LLS-74
title: Pilot staging deploy
status: Parked
assignee: []
created_date: '2026-12-07T09:39:03Z'
updated_date: '2026-12-23T05:54:07Z'
labels:
  - deploy
milestone: m-1
dependencies: []
priority: high
type: feature
ordinal: 87000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
M1 piece 6a (docs/m1-plan.md). deploy/ has Dockerfiles and a local compose with Mailpit and Ollama; no production compose, TLS, host or image publish. Host and domain wait on the pilot hosting decision.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 CI publishes the server and web images
- [ ] #2 A production compose file runs Postgres, the server and the web front end, without Mailpit
- [ ] #3 The app answers over HTTPS on the chosen domain and a health check passes
- [ ] #4 A smoke script against the staging URL passes
- [ ] #5 Demo: the founder opens the staging URL on their phone and laptop
- [ ] #6 Demo: on staging, an invited email signs in and another does not (moved from LLS-76 by the founder, 2026-12-08)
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

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): parked, blocked on decision-34 (domain, budget, image publish); HTTPS for the demo is now the decision-48 Funnel.
<!-- SECTION:NOTES:END -->
