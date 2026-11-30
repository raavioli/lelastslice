---
id: decision-19
title: Notes window subtitle wording after notes sync (LLS-2)
date: '2026-11-30T12:09:42Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-2 slice 1 (PR #109, merge 3de7226) made desk notes sync to the account. The Notes window subtitle, apps/web/src/windows/NotesWindow.tsx, still reads "Kept on this device for now. They move to your account when the server side arrives.", which is now false. Learner wording is the founder's (plan section 6, doc-7 section 5 "Not built").
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Open: the founder decides.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Until decided the false text is live on main.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Founder supplies the new subtitle text; lls-ui-builder puts it in with its test.
<!-- SECTION:ALTERNATIVES:END -->
