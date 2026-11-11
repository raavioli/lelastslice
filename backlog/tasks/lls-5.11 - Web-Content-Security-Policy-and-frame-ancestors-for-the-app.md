---
id: LLS-5.11
title: 'Web: Content Security Policy and frame ancestors for the app'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
updated_date: '2026-11-11 06:54'
labels:
  - security
  - web
dependencies: []
parent_task_id: LLS-5
priority: low
type: bug
ordinal: 35000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage w4. deploy/nginx.conf has no security headers; the only CSP is on the figure route. Every HTML response from the web image carries a CSP with default-src self and frame-ancestors none, as defence in depth behind React escaping and KaTeX with trust off. KaTeX inline styles may need style-src unsafe-inline.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 A test against the built web image sees the CSP header on / and on a deep link
- [ ] #2 The Playwright suite passes under the CSP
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
