---
id: LLS-17
title: 'Self hosted CI runner on this Mac: the real ci.yml, no GitHub hosted minutes'
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-10 14:03'
labels:
  - tooling
dependencies: []
priority: high
type: feature
ordinal: 24000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder rulings 2026-11-10: GitHub hosted CI is switched off (gh workflow disable ci.yml, done by the LLS-16 session; LLS-16 parked, its worktree kept); the exact same process must run on our own machine; the founder chose a self hosted GitHub Actions runner over act and over the ci-local copy. Research (two sonnet passes, sources cited in session): act re-implements services and its image builds are reported broken on Apple silicon; the official runner implements services and buildx but needs Linux with Docker, so it runs in a Colima VM. Self hosted minutes are free per GitHub billing docs (a per minute charge was announced and postponed, secondary sources). Slice 1: brew install colima docker docker-buildx; a Colima VM profile ci (about 4 CPU, 8 GB) beside the shared isogridz podman machine; the official actions runner inside it, ephemeral, labels self-hosted, linux, arm64, registered to this private repo only; ci.yml runs-on set to those labels; workflow re-enabled. Later slices: an iOS runner on macOS under its own user once the Tauri shell (slice 6) exists; the useful LLS-16 pieces. Interim rule (doc-1 rule 3): board only PRs merge on a green local board check.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A start and stop script for the runner, test first, refuses to register against a public repository
- [ ] #2 One pull request runs all six ci.yml jobs green on the self hosted runner, and 0 GitHub hosted minutes, measured
- [ ] #3 ci-local.test.sh still passes with the new runs-on
- [ ] #4 doc-1 rule 3 returns to green CI once the runner works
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
