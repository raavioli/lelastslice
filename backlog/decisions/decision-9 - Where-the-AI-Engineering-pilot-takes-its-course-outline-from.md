---
id: decision-9
title: Where the AI Engineering pilot takes its course outline from
date: '2026-11-12 05:44'
status: accepted
---
## Context

The founder chose the AI Engineering pilot (docs/architecture.md, "Slices",
slice 7: three episodes for the founder to judge) as one of four lanes for
the next session, on 2026-11-12.

The course has no episodes and no `course.json` in this repo.
courses/ai-engineering/docs/product.md, "The course", says its 20 seasons
and 185 episodes are built from an ai-engineering-course README by
`course/parse-course.mjs`; neither that README nor that script is in this
repo. courses/ai-engineering/docs/show-guide.md holds the cast, the five
Parts and the factual fixes. So the pilot cannot start until its outline
is here.

Choose: (a) bring the ai-engineering-course README and `parse-course.mjs`
into courses/ai-engineering and generate `course.json` from them; (b) the
founder names the three pilot episodes and the outline is written by hand
for those three only; (c) another source the founder names. Also: which
three episodes the pilot covers.

## Decision

Decided by the founder on 2026-11-12, by AskUserQuestion, in the session
that asked it.

1. Source: option (b). The outline is written by hand for the three pilot
   episodes only, from courses/ai-engineering/docs/show-guide.md and
   primary sources. Neither the ai-engineering-course README nor
   `parse-course.mjs` was found anywhere under the founder's ~/dev on
   2026-11-12, so option (a) was not available that day.
2. Episodes: one each from Module 0 (The Grand Opening, the six golden
   words), Module 2 (The Salt Shaker Crisis, gradient descent and
   backpropagation) and Module 3 (Slicing the Dough, tokenization and
   attention).

## Consequences

The pilot lane can start. It tests the format across vocabulary, maths and
architecture, at the cost of a continuous story: the three episodes do not
run in sequence. The full 20 season, 185 episode outline stays missing; if
the README arrives later, the hand outline is reconciled against it.
