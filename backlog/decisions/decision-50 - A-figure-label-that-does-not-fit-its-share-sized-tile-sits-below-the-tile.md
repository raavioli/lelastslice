---
updated_date: '2026-12-23T05:43:27Z'
id: decision-50
title: A figure label that does not fit its share sized tile sits below the tile
date: '2026-12-22T14:42:48Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-161 raised 24 older MATH 101 figures to the 10 px text rule of docs/specs/figures.md. In the episode 5 figures a tile's width is its share, so a wider label cannot widen its tile. The first build widened tiles to fit labels; the first review (Fable) rated that MEDIUM twice: the kiosk row lost its exact 0.8 scale and brownie looked as large as cola. Preview: <http://localhost:8301> (lane lls-161-figure-text-size, uncommitted).
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Proposed by the curriculum session: share sized tiles keep their exact widths; a label that does not fit inside with 4 units of air each side sits just below its tile, centred, at the full text size. Labels stay inside wherever they fit.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Every share stays exact and readable by width; a few labels (brownie, garlic bread, pepperoni) sit under small tiles. If accepted, docs/specs/figures.md gains this as a rule beside Text size.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
The reviewer's option: widen small tiles a little and keep labels inside, so the order of widths holds but the exact ratios do not.
<!-- SECTION:ALTERNATIVES:END -->
