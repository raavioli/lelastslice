---
updated_date: '2026-12-21T09:07:05Z'
title: >-
  The right model for each job: Fable specs and reviews, cheaper models build
  from its instructions
id: decision-46
date: '2026-12-21T08:55:37Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
Founder, 2026-12-21: depending on the job, use the right model; do not burn tokens for nothing. Work as a software team does, with engineers at different levels: the frontier model writes the specs in advance and reviews everything; straightforward work with clear instructions goes to cheaper models, which do it well. The rule before this put every learner facing change on Fable as the builder.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder rulings 2026-12-21: use the right model for each job, directed down a hierarchy as a software team works; higher models direct, lower models follow clear instructions; prompts kept by a provider are not a concern.

Tier 1, principal, Fable 5.2 high: writes each ticket spec in advance on the board as concise build instructions (files, the failing tests to write first, the negative controls, what done looks like) and reviews all the work before the founder reads it.
Tier 2, lead, Opus 5.5: turns a spec into briefs, dispatches each step, verifies every result, holds the merge gate, and drafts and reviews the maths.
Tier 3, senior, Sonnet 5.5 high: steps that need judgement, such as learner facing UI and layout; the first tier to escalate to.
Tier 4, engineer, Cursor composer-2.5 or grok-4.7 medium: code against tests already written (schemas, parsers, stores, hooks); grok-4.7 medium also gives the cross family review.
Tier 5, junior, Haiku 5.5 or an OpenCode model (deepseek-v4.1-flash, mimo-v2.6-flash): mechanical work such as renames, fixture updates, reference sweeps, test runs and log reading.

Each step starts at the lowest tier that can follow its instructions and moves up one tier only after it fails on the same brief. Every run is recorded in a ledger (step, model, result, minutes, escalation), so the routing is measured on real work.

Founder note, 2026-12-24 (platform session 9ec9d6de; written at 17:47 IST): "Not necessarily we need to go for cheapest. I said right model for the right job." Each step goes to the tier whose strengths fit it (judgement, depth, or mechanical work), not to the lowest tier that might cope; it still moves up one tier after it fails on the same brief. The cross family review runs on grok-4.7 at its highest reasoning level (grok-4.7-xhigh), not medium, because a review needs depth. CLAUDE.md says the same since main 0a22f87.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
CLAUDE.md, Quality first: the line that made Fable the UI builder is replaced by this rule. The lls-ui-builder agent no longer pins Fable; the caller names the model for each spawn (its frontmatter changes in the first UI ticket pull request). The six M1 plans written on 2026-12-21 (scratch, one plan.md per ticket folder) become Fable specs on their tickets before any build. Fable keeps leading the story (decision-44).
<!-- SECTION:CONSEQUENCES:END -->
