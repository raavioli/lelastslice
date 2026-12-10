---
id: LLS-29
title: 'CI runner: stop mounting the host docker socket'
status: To Do
assignee: []
created_date: '2026-11-11T06:55:00Z'
updated_date: '2026-12-10T09:19:51Z'
labels:
  - tooling
  - security
dependencies: []
priority: medium
type: enhancement
ordinal: 44000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
deploy/ci-runner/runner.sh mounts /var/run/docker.sock into the runner container, which gives any job root on the Colima VM. The repo is private and the runner ephemeral, so the exposure is collaborators and Claude. Found by the gha-security-review check on 2026-11-11. The plan step chooses the replacement, for example a rootless BuildKit sidecar, or records the accepted risk as a decision.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The runner builds the images without the host docker socket, or a backlog decision record accepts the risk with its reason
- [ ] #2 runner.test.sh asserts the chosen setup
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
Dropped 2026-12-10, founder ruling: CI runs only on GitHub hosted runners (decision-39, LLS-95); the self hosted runner whose docker socket mount this ticket was about is retired. Archived, not done.
<!-- SECTION:NOTES:END -->
