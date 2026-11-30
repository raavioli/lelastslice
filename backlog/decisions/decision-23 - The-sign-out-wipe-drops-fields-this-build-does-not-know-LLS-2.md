---
id: decision-23
title: The sign out wipe drops fields this build does not know (LLS-2)
date: '2026-11-30T12:09:54Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Every normal save carries top level and course level fields a newer build added; the sign out wipe (notesStore.ts clear()) keeps only the fields this build knows (doc-7 section 5, doc-11 Claude's call).
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Open: the founder decides.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Only matters once a newer build writes fields this build does not know.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
1. Drop unknown fields at the wipe (privacy, as built). 2. Carry them through the wipe (forward compatibility).
<!-- SECTION:ALTERNATIVES:END -->
