---
id: decision-26
title: A content PR may add only its own course to courses/campus.json
date: '2026-11-30T13:24:23Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
courses/campus.json is platform owned (scratch/platform-session/kickoff.md). decision-25 has a content PR add its own course to it. Asked by the platform session on 2026-11-30.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-11-30: a content PR may change courses/campus.json only by adding its own new course slug to the courses list of an existing school. A CI check refuses any other change (a new school, a slot, an order change, a removal); those come in platform PRs. Built in LLS-63.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
A new course lands in one content PR. A new CI rule must be built and kept. Removing essential-maths from the campus (decision-24) is a platform PR.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
The platform session adds every course in a follow up PR (two PRs per course). Content PRs edit campus.json freely and the platform session reviews them.
<!-- SECTION:ALTERNATIVES:END -->
