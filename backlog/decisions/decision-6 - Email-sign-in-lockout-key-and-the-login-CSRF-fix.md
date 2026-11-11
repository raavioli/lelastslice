---
id: decision-6
title: Email sign in lockout key and the login CSRF fix
date: '2026-11-11 06:53'
status: proposed
---

## Context

Moved from board ticket LLS-20 on 2026-11-11, when the board became code tickets only.

For LLS-5 subtask A (triage of LLS-5.6, findings s2 and s4). (1) s4: the 5 links an hour cap is keyed by email alone, so one client sending about one request every 12 minutes keeps an address locked out. Choose the key shape, for example per email and client pair plus a higher global cap per email. (2) s2: a magic link signs in whichever browser posts it. Tying the token to the requesting browser breaks requesting on the laptop and opening on the phone; showing the link address on the confirm page before the button posts is the lighter fix. Choose one.

## Decision

Open. The founder chooses; the choice is written here and the status set to accepted.

## Consequences

LLS-5.8 (magic link lockout, login CSRF) waits on this decision.
