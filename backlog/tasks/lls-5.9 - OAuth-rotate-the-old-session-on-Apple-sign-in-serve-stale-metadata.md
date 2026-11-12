---
id: LLS-5.9
title: 'OAuth: rotate the old session on Apple sign in, serve stale metadata'
status: Done
assignee:
  - '@claude'
created_date: '2026-11-11 05:00'
updated_date: '2026-11-12 05:44'
labels:
  - security
  - server
dependencies:
  - LLS-5.3
parent_task_id: LLS-5
priority: low
type: bug
ordinal: 33000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Triage s3, s8. Files server/src/auth/oauth.rs, server/src/auth/session.rs. An Apple sign in replaces the previous session as Google already does, likely through a 303 to a same site GET that receives lls_session; a failing or slow discovery no longer stops sign in while cached metadata exists. Waits on LLS-5.3, which also edits oauth.rs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 A test with an existing session completes an Apple callback and finds the old session row deleted
- [x] #2 With discovery failing after the TTL, start still redirects from stale metadata and concurrent callers do not queue behind one discovery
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
Landed in PR #87 (2026-11-12). Apple callback hands over to GET /api/auth/oauth/apple/finish (a top level navigation that carries the Lax session cookie); discovery cached per provider, served stale with one background refresh, 60 s back off, 24 h maximum (founder choice); five Opus security reviews. Not yet exercised with a real Apple sign in: needs Apple settings. Follow up: LLS-42.
<!-- SECTION:NOTES:END -->
