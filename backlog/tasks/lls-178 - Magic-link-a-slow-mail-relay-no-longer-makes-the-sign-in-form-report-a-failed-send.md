---
id: LLS-178
title: >-
  Magic link: a slow mail relay no longer makes the sign in form report a failed
  send
status: To Do
assignee: []
created_date: '2026-12-24T17:13:47Z'
labels:
  - server
  - web
dependencies: []
priority: medium
ordinal: 185000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found 2026-12-24 by the LLS-38 review (overnight run b4a01711). LLS-38 bounds requestMagicLink at REQUEST_TIMEOUT_MS (5 s), but the server holds that POST open while it sends the mail over SMTP, bounded only by the lettre default of 60 s. A slow but working relay therefore makes the web app say "We could not send the email, try again." for a mail that is on its way, and the learner may press again. Mechanism traced on both sides by review; no relay latency measured. Fix on the server: send the mail off the request path (answer the POST once the mail is queued), or bound the SMTP send under the web timeout.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 The magic link POST answers within the web timeout whatever the mail relay latency, shown by a server test with a stalled relay and its negative control
- [ ] #2 docs/specs/synced-progress.md states the new behaviour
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
