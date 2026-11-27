---
id: LLS-55
title: Pin Rust in one rust-toolchain.toml and check CI and the Dockerfile agree
status: Done
assignee: []
created_date: '2026-11-27T03:41:00Z'
updated_date: '2026-11-27T14:38:25Z'
labels:
  - tooling
dependencies: []
type: chore
ordinal: 68000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A root rust-toolchain.toml pins the Rust version; ci.yml's toolchain step and deploy/server.Dockerfile use the same version, and a script fails when the three disagree. Founder approval 2026-11-26.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 rust-toolchain.toml, the dtolnay toolchain input in ci.yml and the rust image tag in deploy/server.Dockerfile name one version, checked by .github/scripts/rust-pin-check.sh in the tooling job and ci-local
- [ ] #2 Negative control: a copy where one of the three differs fails the check, naming the file; the agreeing copy passes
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
