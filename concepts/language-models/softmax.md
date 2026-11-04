---
type: Concept
title: Softmax
description: "Turns scores `z` into probabilities `exp(z_i) / sum_j exp(z_j)`: all positive, summing to 1, in the same order as the scores; adding one constant to every score changes nothing."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /foundations/exponential-function.md }
  - { predicate: needs, object: /language-models/logit.md }
  - { predicate: needs, object: /random-variables/categorical-distribution.md }
  - { predicate: needs, object: /foundations/summation-notation.md }
episodes:
  - { course: essential-maths, episode: "4.6", relation: teaches }
---

# Softmax

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Turns scores `z` into probabilities `exp(z_i) / sum_j exp(z_j)`: all positive,
summing to 1, in the same order as the scores; adding one constant to every
score changes nothing.
