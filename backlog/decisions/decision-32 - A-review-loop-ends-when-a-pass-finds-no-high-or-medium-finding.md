---
id: decision-32
title: A review loop ends when a pass finds no high or medium finding
date: '2026-12-01T05:12:47Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Measured in content session 494eea34 (2026-11-30 to 2026-12-01) on one docs change, the curriculum rulings: 24 Opus review passes returned 9, 9, 9, 3, 5, 6, 7, 4, 5, 3, 1, 3, 3, 1, 6, 2, 3, 3, 3, 2, 4, 4, 4, 3 findings, 102 in all. The last medium finding was pass 18 and the last false technical claim pass 11; passes 19 to 24 were low only. Each pass cost 70k to 125k tokens and 3 to 10 minutes. A fresh reviewer always finds more wording nits, so the rule "repeat until a pass finds nothing new" had no fixed point. Each pass started blank and re-raised settled points; two passes reversed each other on one legend row. About two thirds of the findings in passes 7 to 24 were word clashes a script could find. A Cursor pass on another model family (Grok 4.7 High), run only after the Opus loop, found two medium accuracy issues the 24 Opus passes had not.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder ruling 2026-12-01, for reviews of code and content alike:

1. A review loop ends when a pass finds no high or medium finding. The remaining low findings are fixed once, each fix verified by a labelled check, and are not sent through another pass.
2. A cross model accuracy pass (Cursor, on a model family other than the drafter and the Opus reviewer) runs alongside the first Opus pass, not after the loop.
3. Each change keeps a settled points list (findings accepted or ruled out, and why), and every later pass is given it.
4. Deterministic checks (lint, ASCII, copied text identical, and the legend clash check once it exists) run before any reviewer sees the change.
5. A fix that states a mechanism is a new claim: the next pass checks it as one, whatever the severity of the finding it closed. This overrides item 1 for that fix alone: a low fix that states a mechanism gets one more pass, on that fix only.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
Follow up edits, each in its own change: the global ~/.claude/CLAUDE.md rule then titled "Review three times, independently", now "Review until the mediums stop" (edited 2026-12-01 on the founder's approval); the Definition of Done item 5 in backlog/config.yml; courses/essential-maths/docs/pipeline.md section 4 and visual-spec.md review step, plus .claude/skills/lls-ticket/SKILL.md sections 6 and 9; two lines in courses/ai-engineering/docs/curriculum-design.md section 6. A low finding can still hide a real error; this session's record (no medium after pass 18) says that is rare once the mediums stop. A legend clash checker becomes a tooling ticket. The platform session points its own review stop question here.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Keep "repeat until a pass finds nothing new": the strictest rule, open ended in Opus time. Script the legend clash check first: removes most word clash findings but not the loop. Content only CI (LLS-22): speeds every content PR but does not touch the review loop.
<!-- SECTION:ALTERNATIVES:END -->
