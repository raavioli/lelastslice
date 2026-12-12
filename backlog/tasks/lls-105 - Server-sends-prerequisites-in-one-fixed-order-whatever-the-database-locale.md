---
id: LLS-105
title: Server sends prerequisites in one fixed order whatever the database locale
status: Done
assignee:
  - '@claude'
created_date: '2026-12-11T12:25:09Z'
updated_date: '2026-12-12T07:56:24Z'
labels:
  - server
milestone: m-1
dependencies:
  - LLS-68
priority: medium
type: bug
ordinal: 116000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The catalogue orders prerequisites with order_by_asc on prerequisite_slug, a text column with no collation of its own, so the order follows the cluster locale. Measured 2026-12-11 on postgres:18 (glibc 2.41, en_US.utf8): abb sorts before ab-c, while the C collation and the web fixture put ab-c first. Found in the LLS-68 review; the web shows the order the server sends.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 The catalogue orders prerequisites by code unit on every cluster (COLLATE "C" or an equivalent the plan names)
- [x] #2 A server test with a pair that differs at a hyphen, such as abb and ab-c, fails first and then passes
- [x] #3 The web fixture comments and docs/specs/course-card.md item 3 drop the locale caveat once the order is pinned
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [x] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [x] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [x] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [x] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [x] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [x] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [x] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [x] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
PR #143 (COLLATE "C" and its test, landed as dcdb173) and PR #144 (criterion 3, the web comments and spec, landed as 1927854), 2026-12-12.
<!-- SECTION:FINAL_SUMMARY:END -->
