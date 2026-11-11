---
id: decision-7
title: What happens to progress marked while signed out
date: '2026-11-11 06:53'
status: accepted
---

## Context

Moved from board ticket LLS-21 on 2026-11-11, when the board became code tickets only.

From LLS-5.4 finding F3. With the device owner still set and the learner signed out (expired session, sign out in another tab, a failed clear), a mark is written under the old owner, and the next sign in by another account wipes it. docs/specs/synced-progress.md says such work is claimed by the next sign in, but the fix that does that also hands the earlier account unpushed rows to the new account. Choose: the next sign in claims signed out marks, or signed out marks are refused.

From the LLS-5.4 review, pass 1, pre-existing: a /api/me answer that arrives after a sign out timed out and the device was cleared can adoptUser the old account on the now empty device, so later signed out marks belong to A and are wiped if B signs in next. LLS-5.4 round 4 stops a hung last sync from doing this (alive check before adoptUser); any rule chosen here should cover the same path.

## Decision

Refuse it (founder, 2026-11-11). While the learner is signed out, the app
saves no progress mark and tells the learner to sign in to save progress.
Nothing marked while signed out is kept on the device for a later account,
so no account can receive another account's marks on a shared device. The
cost, accepted: answers given before the learner notices the prompt are not
saved. The rule covers the late /api/me path too: an answer that arrives
after a sign out must not make the device signed in again.

## Consequences

LLS-5.4 (web progress owner checks) cites this decision.
