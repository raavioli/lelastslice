---
id: LLS-4
title: Repo restructure on a clean main
status: To Do
assignee: []
created_date: '2026-11-10 05:10'
updated_date: '2026-11-11 06:53'
labels:
  - server
  - web
  - tooling
dependencies:
  - LLS-1
  - LLS-5.10
priority: medium
type: epic
ordinal: 4000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder ruling 2026-11-07: after the classroom PR lands, reorganize the structure as its own lane. Counts are from the 2026-11-07 handover and are re-measured when picked up: server/tests has 29 flat files; server/src/main.rs is 892 lines; content, sync, mail and database are loose modules; apps/web/src root holds 24 mixed files; apps/web/src/iso holds 44 files with four test suffixes, and world.ts is over 1100 lines. The pass 1 review adds: server/src/concepts/bundle.rs (2186 lines) and retrieve.rs (1135 lines), a four step app constructor chain in lib.rs, the limiter sweep loop written three times, two slug validators that disagree.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 server/tests grouped into one test binary per domain
- [ ] #2 server/src/main.rs split into a cli and a serve module
- [ ] #3 apps/web/src and apps/web/src/iso grouped by feature with one test suffix
- [ ] #4 No behaviour change: every CI step passes before and after with the same test counts
- [ ] #5 CLAUDE.md Layout matches the tree on main and marks planned parts (apps/shell, yrs sync, packages/studio) as planned; the founder approves the CLAUDE.md edit (folded in from LLS-6)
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
