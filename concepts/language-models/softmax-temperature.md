---
type: Concept
title: Softmax temperature
description: "Dividing the scores by `T` before softmax. Lowering `T` a little grows exactly the tokens whose scores are above the current probability weighted average score, so the favourite grows and the long tail shrinks; raising it flattens toward uniform; as `T` approaches 0 all the probability goes to the top scoring token, shared equally if several tie."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /language-models/softmax.md }
episodes:
  - { course: essential-maths, episode: "4.6", relation: teaches }
---

# Softmax temperature

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Dividing the scores by `T` before softmax. Lowering `T` a little grows exactly
the tokens whose scores are above the current probability weighted average
score, so the favourite grows and the long tail shrinks; raising it flattens
toward uniform; as `T` approaches 0 all the probability goes to the top scoring
token, shared equally if several tie.
