---
id: LLS-5.8
title: 'Magic link: email lockout, login CSRF, spend in one transaction'
status: To Do
assignee: []
created_date: '2026-11-11 05:00'
updated_date: '2026-11-11 11:38'
labels:
  - security
  - server
dependencies: []
references:
  - server/src/auth/email.rs
  - server/src/auth/mod.rs
  - apps/web/src/ConfirmPage.tsx
  - server/tests/auth_guard.rs
documentation:
  - >-
    backlog/decisions/decision-6 -
    Email-sign-in-lockout-key-and-the-login-CSRF-fix.md
  - docs/specs/synced-progress.md
parent_task_id: LLS-5
priority: medium
type: bug
ordinal: 32000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Three findings from the whole repo review, pass 1 (parent LLS-5), confirmed against the code by the opus triage in LLS-5.6 on 2026-11-11 and re-checked on main 988feb6. All three sit on the magic link sign in path: request in server/src/auth/email.rs (fn request, line 58), verify (fn verify, line 123), and the confirm page apps/web/src/ConfirmPage.tsx.

s4, email lockout (raised from low to medium). The limit of 5 links an hour is keyed by email alone (MAGIC_LINKS_PER_EMAIL_PER_HOUR, server/src/auth/mod.rs:59, checked at email.rs:74). A refused request uses nothing up, so anyone who knows an address can keep it locked out of email sign in with about one request every 12 minutes, well inside the 30 an hour per IP quota (mod.rs:61), and the victim gets 5 emails an hour. The designed limit has a test, server/tests/auth_guard.rs magic_links_are_limited_to_five_an_hour_per_email (line 122), which must stay green.

s2, login CSRF (cross site request forgery). verify spends any valid token for whichever browser posts it (email.rs:123 to 156), and ConfirmPage.tsx never says which account the link signs into before the Confirm sign in button posts. An attacker can send their own link to a victim; if the victim taps Confirm, the victim is signed into the attacker's account. Framing does not work, because the CSRF cookie is SameSite Lax (mod.rs:323). Rises to medium once LLS-2 syncs notes: the victim's local progress and notes would be pushed into the attacker's account.

s9, a link burned on a database error. verify spends the token, then runs find_or_create_by_email (email.rs:145), link_identity (:150) and session::start (:153) as separate statements. All take impl ConnectionTrait, so they can share one transaction. A database error after the spend burns the link and uses up one of the 5 an hour.

Before code: decision-6 in backlog/decisions holds two founder choices, the lockout key shape (for example per email and client pair plus a higher global cap per email) and the s2 approach (tie the token to the requesting browser, which breaks requesting on a laptop and opening on a phone, or show the link address on the confirm page, the lighter fix). Ordering: LLS-5.3 (rate limit passkey and OAuth starts) touches the same limiter module.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Tests: 5 requests for an address from one client leave a request from another client served
- [ ] #2 Tests: a verify whose session insert fails leaves the token unspent
- [ ] #3 Tests: the confirm page shows the link address before the button posts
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
Waits on backlog decision-6 (was LLS-20), the email lockout key and the login CSRF approach.
<!-- SECTION:NOTES:END -->
