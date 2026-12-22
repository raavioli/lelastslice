---
id: LLS-163
title: UI and visual polish before the first demo
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T08:16:29Z'
updated_date: '2026-12-22T09:47:18Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 171000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22: graphic upgrades so the product looks finished and stands apart, using what is readily available, keeping the hand drawn sketch identity. Plan: scratch/platform-session/product-page/plan.md, section Visual upgrade. Start with a visual audit (shots of every page at 390 and 1280 px), a short visual brief from the frontend-design skill, then the chosen upgrades through the design tokens. Known items: the Formulas page opens on a beat name and on a phone its code sits below the fold; a plain note that friends cannot sign in yet (LLS-75); the founder walk through list. End to end tests kept running throughout.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A visual audit of every page at 390 and 1280 px is written, each rough edge named with its page and width
- [ ] #2 The upgrades chosen from the audit are built through the design tokens, with axe and the 6 cm print rules still green
- [ ] #3 Before and after shots are shown to the founder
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
