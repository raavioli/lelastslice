---
id: decision-12
title: 'Commit approval is given per change, never standing'
date: '2026-11-16 14:47'
status: accepted
---
## Context

Founder call 0 in session 83b9897b, 2026-11-13. An overnight multi lane run would build several changes while the founder slept; the question was whether one "approved" could stand for all of them in advance.

## Decision

Decided by the founder on 2026-11-13: no standing commit approval. Each change waits uncommitted for the founder's "approved"; a merge waits for "merge and push" or "land it" in the founder's own message for that pull request.

## Consequences

Lanes end uncommitted and wait at the founder gate; nothing is committed or merged while the founder is away.
