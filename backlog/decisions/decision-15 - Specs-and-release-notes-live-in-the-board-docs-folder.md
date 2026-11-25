---
id: decision-15
title: Specs and release notes live in the board docs folder
date: '2026-11-16 14:47'
status: accepted
---
## Context

Founder ruling of 2026-11-13, about 13:40 IST, in session 83b9897b. Specs lived in docs/specs/ and release notes nowhere.

## Decision

Decided by the founder: specs live in backlog/docs/specs/, titled with the ticket id; every ticket gets a release note in backlog/docs/release-notes/; all seven files in docs/specs/ move there, so there is one source. Subfolders as needed (`backlog doc create -p <sub> -t specification`).

## Consequences

Doc ids were allocated ahead for parallel lanes (doc-5 to doc-11). Moving the seven older specs is a code change on its own ticket, LLS-49, because about 25 source files cite docs/specs. The CLAUDE.md layout line changes only with founder approval.
