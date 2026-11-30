---
id: decision-24
title: >-
  MATH 101 gets its own folder; Essential Maths leaves the campus when MATH 101
  episode 1 is published
date: '2026-11-30T13:24:17Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
decision-18 item 7 puts MATH 101 in the Mathematics school, required by every program, and has MATH 201 to MATH 303 take the place of Essential Maths. It left open where MATH 101 lives and what happens to the live Essential Maths course, which has 2 published episodes (floating point, logs) that overlap MATH 101 episodes 1 and 2 (courses/ai-engineering/docs/math-101.md). Asked by the platform session on 2026-11-30.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-11-30: MATH 101 is a new folder, courses/math-101. Essential Maths stays on the campus until MATH 101 episode 1 is published, then leaves courses/campus.json. Its folder stays as source material.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
For a while the campus shows two maths courses that overlap. The content PR that publishes MATH 101 episode 1 is the one that takes essential-maths out of campus.json, which needs a platform PR under decision-26 unless that rule is widened. Progress saved under essential-maths is not migrated.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Retire Essential Maths at once (its 2 live episodes vanish until MATH 101 publishes). Rename courses/essential-maths to courses/math-101 (keeps its docs, likely loses progress saved under the old slug, and the 2 episodes would need redrafting).
<!-- SECTION:ALTERNATIVES:END -->
