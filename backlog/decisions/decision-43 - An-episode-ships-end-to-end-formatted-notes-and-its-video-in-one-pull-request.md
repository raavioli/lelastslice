---
updated_date: '2026-12-18T09:18:12Z'
id: decision-43
title: 'An episode ships end to end: formatted notes and its video in one pull request'
date: '2026-12-18T09:17:54Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Episode 6 of MATH 101, Softmax (LLS-125), was ready to merge before its video existed. On reading the preview on 2026-12-17 the founder asked for its notes to be formatted, and ruled that an episode ships whole. The ruling was recorded in PR #159, LLS-125 and LLS-136 (the episode 6 video), and in the curriculum session's memory. This record puts it on the board, so it no longer depends on any one session's memory.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-17, for every course episode: an episode ships end to end on the front end. Its notes are formatted in the Vectors reference format (bold lead ins, term and kitchen marks, short paragraphs and bullets), and its video is built; both land in one pull request. A pull request with an episode in it waits for its video. The video gets its own ticket, filed together with the episode ticket, and is built in the episode's lane. First applied to PR #159, which held LLS-125 until LLS-136 was in it and merged as 9461f79.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Measured on main at 1c4e25f on 2026-12-18: 5 of the 6 MATH 101 episodes on main have a video. Episode 4, Logarithms, is live without one; its video ticket, LLS-120, has been Parked by the founder since 2026-12-14 while the episode is rethought. The episode 5 notes, Sequences, were formatted under LLS-134 in PR #166, merged as 5c15b57 later on 2026-12-18, so episode 4 is the only MATH 101 episode that breaks this rule.
<!-- SECTION:CONSEQUENCES:END -->
