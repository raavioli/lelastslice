---
id: LLS-20
title: 'Founder decision: email sign in lockout key and the login CSRF fix'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
labels:
  - decision
dependencies: []
priority: medium
type: task
ordinal: 30000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
For LLS-5 subtask A (triage of LLS-5.6, findings s2 and s4). (1) s4: the 5 links an hour cap is keyed by email alone, so one client sending about one request every 12 minutes keeps an address locked out. Choose the key shape, for example per email and client pair plus a higher global cap per email. (2) s2: a magic link signs in whichever browser posts it. Tying the token to the requesting browser breaks requesting on the laptop and opening on the phone; showing the link address on the confirm page before the button posts is the lighter fix. Choose one.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The founder chose the lockout key shape and the s2 approach, recorded here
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
