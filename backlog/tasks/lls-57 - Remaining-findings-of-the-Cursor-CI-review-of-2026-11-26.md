---
id: LLS-57
title: Remaining findings of the Cursor CI review of 2026-11-26
status: Parked
assignee: []
created_date: '2026-11-27T14:39:13Z'
updated_date: '2026-12-23T05:54:06Z'
labels:
  - tooling
dependencies: []
priority: medium
type: chore
ordinal: 70000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A read-only Cursor review of the CI (2026-11-26) raised findings the founder has not yet ruled on; LLS-54, LLS-55 and LLS-56 closed the approved ones, and the founder ruled that backlog changes do not join the browser test scope. Open: (1) nothing runs the full suite after a merge, and the lls-ticket merge rule accepts a scoped ci-local pass (see LLS-18.2, the merge train); (2) test:e2e:stack, the only server plus web suite with real mail, runs in no CI job; (3) a job can alter the self-hosted runner image every later job uses; (4) Node and environment differ between the CI jobs and ci-local; (5) the test service ports listen on all interfaces; (6) the checkout token stays readable during a job.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder rules on each of the six findings: fix, accept or later
- [ ] #2 Each fix starts with a failing check and has a negative control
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
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): parked, blocked on the founder: AC1, the founder rules on each of the six findings.
<!-- SECTION:NOTES:END -->
