---
id: LLS-58
title: >-
  A school name too long for every place never shows in the Mathematics and
  Sample School slots
status: Parked
assignee: []
created_date: '2026-11-27T14:39:16Z'
updated_date: '2026-12-23T05:54:06Z'
labels:
  - web
dependencies: []
priority: low
type: bug
ordinal: 71000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found by Opus review pass 9 of LLS-45 (design call 5). A school name is placed once at 3.5 pixels per iso unit; when all 46 places cross a road or roof there, the name keeps a blocked place and is dropped from every view, though 2 to 13 places are clear at the scales a learner uses (probe: School of Computational Linguistics and Cognitive Science, 0 of 121 camera views). No real school title is that long today. Options for the founder: record it as a known gap and correct three spec sentences in doc-5, let the per view placement try every place at the size drawn, or cap school title length in the course schema.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder rules on the option in the LLS-45 design calls session
- [ ] #2 The chosen fix starts with the failing probe as a test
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
Board triage 2026-12-23, founder approved (curriculum session lelastslice-da; evidence in scratch/content-session/board-triage/triage-2026-12-23.md): parked, blocked on a founder ruling (AC1, the LLS-45 design calls option).
<!-- SECTION:NOTES:END -->
