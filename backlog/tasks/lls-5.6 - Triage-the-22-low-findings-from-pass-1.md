---
id: LLS-5.6
title: Triage the 22 low findings from pass 1
status: In Progress
assignee:
  - '@claude'
created_date: '2026-11-10 05:11'
updated_date: '2026-11-10 18:28'
labels:
  - review
dependencies: []
parent_task_id: LLS-5
priority: low
type: chore
ordinal: 11000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Each line becomes its own subtask, is fixed in a sibling ticket, or is parked with a reason. Server: (s2) magic link token not tied to the requesting browser, login CSRF; (s3) Apple sign in never rotates out the old session under SameSite Lax; (s4) 5 links an hour per email lets anyone lock a user out of email sign in; (s5) migrations and catalogue reload unguarded when two instances boot together; (s6) a sync push without platform or label overwrites the device as web with no label; (s7) past 10k tracked users the limiter sweep runs inside every request; (s8) OIDC metadata refresh holds a mutex across discovery with no stale fallback; (s9) magic link spent outside the transaction that creates the session. Web: (w4) no Content Security Policy anywhere; (w8) perf arrays on window.__iso grow without bound in production; (w9) a camera flight is not cancelled on unmount and can navigate after leaving; (w10) the channel cache key ignores done, and the CampusPage comment about progress is stale; (w11) the pull loop trusts more and lastSeq unchecked; (w12) refresh() can land after a sign out and flip the header back. Packages, deploy, CI: (p6) the uri format accepts javascript: and data:; (p7) a prerequisite named by folder escapes the cycle checks; (p8) episode JSON files have no real path check, unlike figures; (p9) preview.sh lock takeover race; (p10) preview.sh curl into node pipe and a bare wait that returns 0; (p11) preview.sh breaks when CDPATH is exported; (p12) SVG drawing cost capped only through use; (p13) ci.yml has no permissions block and pins actions by tag.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Every one of the 22 lines has an outcome: subtask, sibling ticket, or parked with a reason
<!-- AC:END -->
