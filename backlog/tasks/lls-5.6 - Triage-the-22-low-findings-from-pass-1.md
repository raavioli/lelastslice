---
id: LLS-5.6
title: Triage the 22 low findings from pass 1
status: Done
assignee:
  - '@claude'
created_date: '2026-11-10 05:11'
updated_date: '2026-11-11 05:01'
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

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
Opus triage on origin/main 89b0cfe of the 22 low findings: 18 CONFIRMED, 3 PLAUSIBLE, 1 NOT REPRODUCIBLE. New subtasks: LLS-5.8 magic link (s2, s4, s9; s4 raised to medium; decisions in LLS-20), LLS-5.9 OAuth (s3, s8), LLS-5.10 sync (s6, s7), LLS-5.11 web CSP (w4), LLS-5.12 campus flight (w8, w9), LLS-5.13 course files (p6, p8), LLS-5.14 preview.sh (p9, p10, p11), LLS-5.15 CI pinning (p13, raised to medium). Folded into LLS-5.4: w11, w12. Parked: s5, migrations and catalogue reload unguarded when two instances boot together, one instance today, reopen with the Kubernetes slice or any second replica, fix is a pg advisory lock; w10, fixed by 21fa853, not reproducible; p7, a cycle through a folder name prerequisite cannot validate clean or load; p12, the SVG filter budget, figures are written in the repo and reviewed by PR, reopen if figures arrive without human review.
<!-- SECTION:FINAL_SUMMARY:END -->
