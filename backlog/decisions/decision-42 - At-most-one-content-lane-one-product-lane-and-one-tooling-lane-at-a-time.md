---
id: decision-42
title: At most one content lane, one product lane and one tooling lane at a time
date: '2026-12-14T10:02:55Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
A resource sweep on 2026-12-14 measured the Claude session transcripts from 2026-12-07 to 2026-12-14 (91.6 lane hours over 44.5 clock hours): content 31%, tooling and CI 25%, board, docs and learning log 15%, video 14%, the learner facing product 9%, unattributed 6%. 19 of the 51 tickets created since 2026-12-01 are process, tooling or guard work. M1 is done when a learner can take MATH 101 from start to finish on the web, so the product share is the one that has to grow.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-14, for every session: at most one content lane, one product lane and one tooling lane hold work at a time. Amended by the founder the same day: up to two content lanes, because content is the M1 critical path (first used for the episode 4 video and episode 5). A tooling lane opens only for work that blocks an M1 row or breaks the merge gate. A board or docs worktree that lands the same day does not count. The lane cap (LLS-115) still applies on top of this.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Tooling work that is neither an M1 blocker nor a gate fix waits in the board order until the tooling lane is free. Mistakes that would have become a new guard ticket are logged and wait their turn. The product share is measured again at the next stand up with the same method.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
A review budget for content (one review pass, one recheck, then the founder); moving routine reads and commands off Opus; all three at once. Not chosen first; they stay open.
<!-- SECTION:ALTERNATIVES:END -->
