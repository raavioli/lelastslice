---
id: LLS-138
title: >-
  Every cheat sheet prints on one page, and a print test covers every real
  episode
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-17T18:16:44Z'
updated_date: '2026-12-18T09:45:03Z'
labels:
  - web
  - content
milestone: m-1
dependencies:
  - LLS-134
priority: medium
ordinal: 146000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-17 during LLS-134 by a throwaway print spec that counts PDF pages exactly as apps/web/e2e/episodes.spec.ts does. On main e08b9c7 the MATH 101 cheat sheets of vectors, matrices, rounding and logarithms print on 2 pages on A4 and US Letter; a control at cc5212f (before the LLS-134 reformats) shows matrices, rounding and logarithms already printed on 2 pages, so this predates LLS-134. docs/specs/episode-pages.md and docs/architecture.md say a cheat sheet prints to one page, but only Essential Maths 1.1 and 1.2 are tested. Founder 2026-12-17: ticket it, build right after LLS-134.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A print test covers every real episode cheat sheet on A4 and US Letter, and fails today on the MATH 101 sheets that overflow
- [ ] #2 Every real cheat sheet prints on one page on both formats, print CSS first and content second, with no word changed without the founder
- [ ] #3 docs/specs/episode-pages.md states the coverage
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Hosted CI is green in every job on the pull request's exact head, the merge gate of decision-41; a pull request branch that carries code, .claude/ or backlog/docs/ (course text alone is exempt) ran the ci-local skill once, passing, before its first push
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
