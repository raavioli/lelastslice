---
id: decision-6
title: Email sign in lockout key and the login CSRF fix
date: '2026-11-11 06:53'
status: accepted
---

## Context

Moved from board ticket LLS-20 on 2026-11-11, when the board became code tickets only.

For LLS-5 subtask A (triage of LLS-5.6, findings s2 and s4). (1) s4: the 5 links an hour cap is keyed by email alone, so one client sending about one request every 12 minutes keeps an address locked out. Choose the key shape, for example per email and client pair plus a higher global cap per email. (2) s2: a magic link signs in whichever browser posts it. Tying the token to the requesting browser breaks requesting on the laptop and opening on the phone; showing the link address on the confirm page before the button posts is the lighter fix. Choose one.

## Decision

Founder, 2026-11-11.

1. Lockout key (s4): the magic link limit counts per email and client
   network pair, 5 an hour, keyed like the other limits (socket peer or
   trusted proxy hop, IPv6 by /64), plus a higher cap per email across all
   networks (about 20 an hour) so one inbox cannot be flooded. A stranger on
   another network can no longer keep a learner locked out.
2. Login CSRF (s2): show and confirm. The link opens a confirm page that
   shows which email is signing in, and the learner presses a button to sign
   in. Requesting on one device and opening on another keeps working; the
   cost is one extra click.

## Consequences

LLS-5.8 (magic link lockout, login CSRF) waits on this decision.
