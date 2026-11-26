---
id: decision-14
title: Session artifacts live in the gitignored scratch folder
date: '2026-11-16 14:47'
status: accepted
---
## Context

Founder call 3 in session 83b9897b, 2026-11-13. Plans, run arguments, snapshots and screenshots must survive a reboot and a new session, but must not be committed. /tmp is lost on reboot.

## Decision

Decided by the founder on 2026-11-13: the durable home is the repo's scratch/ folder, which .gitignore ignores (its line `scratch/`).

## Consequences

Lane plans (`scratch/<ticket>/plan.md`), snapshots (`scratch/snapshots`) and workflow run arguments stay out of git and out of /tmp.
