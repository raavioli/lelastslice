---
id: decision-31
title: A builder shows its own context7 query; brief answers are not evidence for the gate
date: '2026-11-30T20:18:55Z'
status: accepted
---
## Context

<!-- SECTION:CONTEXT:BEGIN -->
LLS-65 gates a builder's hand back (and StructuredOutput) once when it edited library code without context7 evidence. The agent files let a builder take library facts from "the brief's context7 answers", so the gate also counted a context7 id cited in the brief as evidence. Four review rounds (2026-11-30) kept reopening that rule: a placeholder id passed, the agent files' own example id passed, and once evidence was tied per package, real ids failed to name their packages (`@playwright/test` comes from `/microsoft/playwright`; `/websites/rs_sea-orm` names no package). Measured the same night: of 14 flagged real builder runs, one brief cited any id, and it named no package. Proposed by the platform session while the founder was away.
<!-- SECTION:CONTEXT:END -->

## Decision

<!-- SECTION:DECISION:BEGIN -->
Founder, 2026-12-01: evidence for the gate is the builder's own successful context7 query-docs call, or its read of installed library source (any package's: one read counts for every edited package, as library-facts.mjs counts it). A query-docs call counts only once its result is back and is not an error; a Read counts only once its result is back, is not an error and shows content (a blank result or the "Warning: the file exists but" notice, bare or inside a system-reminder, does not count); a Grep never counts (reading its output text was a class of edge cases, so the gate fails closed); a node_modules path counts only inside a checkout of the repo. A context7 id cited in the brief is not evidence. The agent files say a builder queries context7 itself for the library facts it relies on, and may use the brief's answers as a starting point only. Built in LLS-65.
<!-- SECTION:DECISION:END -->

## Consequences

<!-- SECTION:CONSEQUENCES:BEGIN -->
A well briefed builder that skips its own query is refused once and makes the query, which costs a turn. The whole class of brief matching rules, and their tests, goes away.
<!-- SECTION:CONSEQUENCES:END -->

## Alternatives

<!-- SECTION:ALTERNATIVES:BEGIN -->
Keep brief evidence, counting any cited id that is not a known placeholder for every package (looser, forgeable). Keep per package matching with an explicit package to id map in the brief (more ceremony for every brief).
<!-- SECTION:ALTERNATIVES:END -->
