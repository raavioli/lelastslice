---
id: LLS-26
title: 'CI: dependency audit with cargo-deny and pnpm audit'
status: To Do
assignee: []
created_date: '2026-11-11 06:55'
labels:
  - tooling
  - security
dependencies: []
priority: medium
type: feature
ordinal: 41000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Nothing checks the dependency trees today. Add a CI step that runs cargo-deny (advisories, licences, bans, sources) against Cargo.lock and pnpm audit against pnpm-lock.yaml, with deterministic exit codes. Found in the 2026-11-11 skill review: the supply-chain-risk-auditor skill reads neither lockfile, so plain tools fit better.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A ci.yml step runs cargo-deny check and pnpm audit and fails on a known advisory
- [ ] #2 The runner image has cargo-deny installed at a pinned version
- [ ] #3 Negative control: a planted vulnerable dependency version makes the step fail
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
