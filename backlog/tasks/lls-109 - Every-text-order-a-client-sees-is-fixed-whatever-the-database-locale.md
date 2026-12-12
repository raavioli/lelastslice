---
id: LLS-109
title: Every text order a client sees is fixed whatever the database locale
status: To Do
assignee: []
created_date: '2026-12-11T13:19:25Z'
labels:
  - server
dependencies:
  - LLS-105
priority: medium
type: bug
ordinal: 120000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
The LLS-105 review swept every ORDER BY on a text column in server/src. Besides the catalogue prerequisites, four orders that reach an API response still follow the cluster locale: the lexical candidates in concepts/retrieve.rs (c.id after ts_rank_cd, which feeds rank fusion and the LIMIT 50 cut), episodes per concept in concepts/search.rs (course_slug, episode_slug), admin products by name in payments/http.rs, and entitlements by course_slug in payments/access.rs; the link walk in concepts/retrieve.rs decides a tie by predicate order. Measured 2026-12-11 on postgres:18, en_US.utf8: stats/pa sorts before stats/p-value, and apple course before Banana course, both reversed under C. Dev, CI and compose agree today; a cluster built with another locale would not.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each listed order sorts by code unit (COLLATE "C" or an equivalent the plan names) or is shown not to reach a client
- [ ] #2 Each fixed order has a test with a pair the two collations order differently, seen failing first
- [ ] #3 A check or a documented rule stops a new text ORDER BY from leaning on the cluster locale
<!-- AC:END -->

## Definition of Done
<!-- DOD:BEGIN -->
- [ ] #1 TDD: a failing test, run and seen to fail for the right reason, preceded the code; a bug fix started with a test that reproduces the bug
- [ ] #2 Every new rule has a negative control: broken, its test seen failing, restored, seen passing
- [ ] #3 Run the ci-local skill: it runs only the step groups that .claude/skills/ci-local/ci-scope.sh maps the changed paths to (LLS-22), and every step it runs must pass; nothing runs the full CI unless the map calls for it (founder 2026-12-01)
- [ ] #4 Exercised in the running app the way a learner would use it; docs only changes exempt
- [ ] #5 Review by decision-32 in full: deterministic checks first, a Cursor pass on a model family other than the drafter's and the reviewer's beside the first pass, a settled points list for every pass, repeat until a pass finds no high or medium finding, fix the lows once each verified by a labelled check, and give a low fix that states a mechanism one more pass on that fix only; then a PR; the founder merges on merge and push, except a PR that changes only backlog/ files, which Claude merges when the board check passes (doc-1 rule 3)
- [ ] #6 Course content: Fable drafted the story, Opus drafted and reviewed the maths and facts; not applicable to code
- [ ] #7 Docs that assert the changed behaviour are updated: docs/architecture.md, docs/specs, CLAUDE.md (founder approves CLAUDE.md edits)
- [ ] #8 Session ends clean: worktree removed and branch deleted after merge, handover memory reflects the new state
<!-- DOD:END -->
