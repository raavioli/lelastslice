---
id: decision-30
title: A course publishes its seasons in plan order
date: '2026-11-30T15:16:02Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
With planned seasons (LLS-62), a course could publish season 2 while season 1 was still all to come; the validator checked publishing order only within a season. The format README said episodes are published in the order of the plan, while the new classroom spec and server tests treated the other order as supported. Raised by the round 1 and round 2 Opus and Cursor reviews of LLS-62; asked by the platform session on 2026-11-30.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-11-30: refuse it. A season may have published episodes only when every earlier season does, so the published seasons are always a prefix of the plan. The course-format validator refuses any other shape with season-out-of-order (rule seasons-published-in-order). Built in LLS-62.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
No advanced season can be published early, for example while season 1 is redrafted. The web fallback for a planned first season is no longer needed. The server does not check the rule; only the validator does.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Allow it and correct the README instead.
<!-- SECTION:ALTERNATIVES:END -->
