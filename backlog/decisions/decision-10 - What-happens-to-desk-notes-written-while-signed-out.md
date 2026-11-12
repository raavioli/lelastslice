---
id: decision-10
title: What happens to desk notes written while signed out
date: '2026-11-12 07:56'
status: accepted
---
## Context

LLS-2 syncs desk notes, bookmarks and reminders to the server. Today all
three work while signed out and stay in the browser's localStorage
(`lls.notes.v2`). decision-7 refuses progress marks made while signed out;
copying that rule to notes would remove a feature learners have today.
LLS-2's second acceptance criterion says the sign out rules "match
synced-progress.md", which cannot hold for notes as written.

## Decision

Decided by the founder on 2026-11-12, by AskUserQuestion, in session
92616494: notes, bookmarks and reminders made while signed out keep
working on the device. At the first sign in on that device they upload to
the account that signs in. Signing out makes a last push, then wipes the
device copy, as progress does.

## Consequences

LLS-2's sign out criterion is read through this decision, not through
decision-7. The known cost: on a shared computer, notes a stranger wrote
while signed out can land in the next account that signs in. The spec
for LLS-2 (docs/specs/synced-notes.md) states this rule and its cost. This
decision supersedes nothing.
