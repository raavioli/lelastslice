---
id: LLS-5.2
title: 'Compose: bind Mailpit and web to localhost'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 05:10'
updated_date: '2026-11-11 06:51'
labels:
  - deploy
  - review
dependencies: []
parent_task_id: LLS-5
priority: high
type: bug
ordinal: 7000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Pass 1 finding: deploy/compose.yaml publishes Mailpit 1025 and 8025 on every interface, so anyone on the same network can open port 8025, read sign in links and sign in as any local user. The server reaches Mailpit inside the compose network, so neither port needs to be public. Web on 8081 is also on every interface (low). The test container lelastslice-mail-1 was started on 2026-11-10 for the test run.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 Mailpit and web ports are bound to 127.0.0.1 in compose.yaml
- [x] #2 A test shows the published ports carry a 127.0.0.1 host address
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Landed as PR #61, merge commit 8ae3ed0 (2026-11-11). deploy/compose.yaml binds Mailpit 1025 and 8025 and web 8081 to 127.0.0.1. deploy/compose.test.sh (tooling job and ci-local) requires every published port to be loopback and refuses host networking in any form, macvlan and ipvlan, extends and include, after resolving anchors and merges; every rule has a negative control; needs yq 4.53.3 or later, enforced by a control (fails on 4.53.2). The ci-local start hint points at the Colima testdb VM with every -p on 127.0.0.1 (founder decision 2026-11-11). README test block binds 127.0.0.1. The live lls-testdb and lelastslice-mail-1 containers on colima-testdb are bound to 127.0.0.1. Opus review, seven passes; the last item verified by hand. ci-local 20 of 20 on f603f1a. Not applicable: DoD 4 and 6. DoD 8 closes with the session handover.
<!-- SECTION:FINAL_SUMMARY:END -->
