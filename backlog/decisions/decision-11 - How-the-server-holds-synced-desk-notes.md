---
id: decision-11
title: How the server holds synced desk notes
date: '2026-11-12 07:57'
status: accepted
---
## Context

LLS-2 syncs desk notes, which are free text a learner may fill with
private things, so syncing means storing that text on our server.

## Decision

Decided by the founder on 2026-11-12, by AskUserQuestion, in session
92616494: notes are stored as progress is, in plain columns, deleted with
the account by cascade (docs/erd.md promises erasure within 30 days), and
the privacy page says that notes are stored. No encryption at rest in
LLS-2.

## Consequences

The note text sits in plain text in the database, readable by anyone
with database access; encryption at rest stays possible as a later
ticket. The LLS-2 spec and the privacy page state both points.
