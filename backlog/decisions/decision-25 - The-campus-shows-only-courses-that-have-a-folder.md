---
id: decision-25
title: The campus shows only courses that have a folder
date: '2026-11-30T13:24:20Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The catalogue holds 67 courses in eight schools (decision-18, courses/ai-engineering/docs/outline.md); courses/campus.json lists 2 schools. Planned courses (LLS-62) can show a course with no published episode, so the question is how much of the catalogue main shows. Asked by the platform session on 2026-11-30.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-11-30: a course appears on the campus only once its folder and course.json exist; it joins campus.json in the content PR that creates it. Step 1 of the product path shows MATH 101 only.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
The campus never promises a course nobody has started. Learners do not see the full map of 67 courses until each one is begun. Step 7 (the whole catalogue) is about room for the courses that exist, not stubs.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Show every catalogue course as Coming soon after step 7. Add platform made stub course.json files for the rest of the Mathematics school now.
<!-- SECTION:ALTERNATIVES:END -->
