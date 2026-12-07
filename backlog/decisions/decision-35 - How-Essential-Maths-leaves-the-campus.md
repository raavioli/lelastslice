---
id: decision-35
title: How Essential Maths leaves the campus
date: '2026-12-07T09:40:25Z'
status: proposed
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
decision-24: Essential Maths leaves courses/campus.json once MATH 101 publishes its first episode. decision-26: a content PR may only ADD its own course to campus.json, so the content PR that publishes the episode may not remove Essential Maths. The two rulings cannot both hold in one PR.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed, founder to decide. Recommendation: (b) a small platform PR, LLS-78, removes essential-maths right after the first MATH 101 episode merges; both courses show for that short gap.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
LLS-63 stays as written. Learner progress saved under essential-maths is not carried over (decision-24).
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
(a) Widen LLS-63 so a content PR may remove one course that its own course.json names as replaced (one PR, one new schema field, a wider rule).
<!-- SECTION:ALTERNATIVES:END -->
