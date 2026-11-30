---
id: decision-21
title: Notes pushes from a device whose clock is more than a day fast (LLS-2)
date: '2026-11-30T12:09:48Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The server refuses a note change dated more than a day ahead. A device more than a day fast with more than 25 such changes stops its push at the 26th refusal and lands none until its clock is right (doc-7 section 2 and 5). Fixing it needs the server clock on the client (a Date header) or a server that names every invalid index in one answer.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Open: the founder decides.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Kept as a documented limit until decided.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
1. Keep as a known limit (as built). 2. Read the server clock from a Date header. 3. Change the server to name every invalid index.
<!-- SECTION:ALTERNATIVES:END -->
