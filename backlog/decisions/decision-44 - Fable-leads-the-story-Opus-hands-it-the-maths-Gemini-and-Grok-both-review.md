---
id: decision-44
title: Fable leads the story, Opus hands it the maths, Gemini and Grok both review
date: '2026-12-19T07:20:04Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
The founder ruled on 2026-12-19, in the curriculum session for MATH 101 episode 7 (Surprise, LLS-140), and asked that the rule for episode stories be set in stone: Fable takes the lead, then frontier models review the story through Antigravity and Cursor. In the same session the founder accepted, one by one, all six proposals for faster episodes from the 2026-12-18 curriculum handover. Proposal 1 (an Opus maths skeleton before Fable writes) could be read as taking the lead from Fable, so the founder settled how the two fit: Fable leads, and the skeleton carries only numbers. Until now these rules lived in the session's memory and in the episode's git ignored notes (settled.md items 13 and 14); this record puts them on the board.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder rulings 2026-12-19, for every course episode from episode 7's story on.

Story. Fable leads the story and owns every story choice: the beats, the scenes, the analogies and the wording. Opus first hands Fable each beat's maths skeleton, which is the checked number, its tape and its unit, and nothing else. Frontier models outside Claude then review the story: Gemini through Antigravity and Grok through Cursor, both of them, every round.

Faster episodes, all six accepted:

1. Opus writes each beat's maths skeleton before Fable writes, from the story stage on (for episode 7, from stage 3; pitch v4 was written without one).
2. A deterministic check that every number names its unit runs before any review; for episode 7 it is the notes folder's stage2/check-pitch.py, which also checks length, ASCII, hyphen joins and that every decimal is in the sources.
3. At most 2 review rounds a stage. Both providers review the facts, the story and the final text; one provider is enough on the other stages.
4. Figures and the video reuse episode 6's kit pieces (about 12) where they fit; new scenes are still drawn.
5. Stages that do not depend on each other run in parallel.
6. One pitch round per episode, from episode 8: Fable writes the candidate pitches once, the founder picks one, and it goes straight to the fix and review loop.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Fable no longer picks a story's numbers: Opus fixes them in the skeleton, so a maths error is caught before the prose rather than in review. A third review round on a stage needs the founder's word. The middle stages (outline, figures, storyboard) lose a second opinion. The 2026-12-18 handover estimated 9 to 16 active hours an episode with proposals 1 to 4, against 15 to 30 without; that is an inference, to be measured on episode 7 and episode 8. decision-43 is unchanged: the episode still ships with its video in one pull request.
<!-- SECTION:CONSEQUENCES:END -->
