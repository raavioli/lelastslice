---
id: LLS-162
title: >-
  The product page in the Pizza Center: what Le Last Slice is, what is live and
  where it is going
status: In Progress
assignee:
  - '@claude'
created_date: '2026-12-22T08:16:26Z'
updated_date: '2026-12-22T09:01:06Z'
labels:
  - web
dependencies: []
priority: high
ordinal: 170000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Founder request 2026-12-22: a product page inside the app to present Le Last Slice to the pilot group and friends, then gather feedback. Plan (platform session 28554402): scratch/platform-session/product-page/plan.md, to be turned into a Fable spec on this ticket (decision-46). Sections: what Le Last Slice is (brand header, avatar); what a learner gets (the six episode pages and the practice test, real screenshots, links into MATH 101); what is live (counted from the catalogue at run time); where it is going (milestones M1 to M6, no dates); a feedback link (the feedback half of LLS-77, pulled forward). Founder questions first: the place (Pizza Center recommended), the demo audience, the feedback route, how much roadmap to show.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The page lives in the campus place the founder picks, and a first time visitor is pointed to it
- [ ] #2 Its five sections show what Le Last Slice is, what a learner gets, what is live, where it is going, and how to give feedback; counts come from the catalogue and no date appears
- [ ] #3 Playwright opens it at 390 and 1280 px; the axe scan is clean; shots are taken for the founder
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
