---
id: decision-17
title: 'A window that gets focus comes forward, and the address is replaced'
date: '2026-11-16 14:47'
status: accepted
---
## Context

LLS-43, call 16, session cfc2534c. A window behind another could hold keyboard focus, so Escape could close a window the learner could not see. Choices: raise the focused window and replace the address; raise but skip a duplicate history entry; do not raise and only make Escape act on the front window (a focused window could then stay hidden, against WCAG 2.4.11).

## Decision

Decided by the founder on 2026-11-16, by AskUserQuestion: keep raise by replace, as built and tested. Landed in PR #95.

## Consequences

The address and the front window always agree, so reload and Back stay truthful. After a raise by Tab, the next Back changes nothing; marking a part done while the Episode window is covered brings it to the front.
