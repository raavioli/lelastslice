---
type: Concept
title: Adam
description: "An optimiser that keeps moving averages of each parameter's gradient and squared gradient, corrects their bias toward zero early in training, and steps by the first divided by the square root of the second, giving each parameter its own step size."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /optimisation/momentum.md }
  - { predicate: needs, object: /optimisation/exponential-moving-average.md }
  - { predicate: needs, object: /optimisation/learning-rate.md }
episodes:
  - { course: essential-maths, episode: "6.5", relation: teaches }
---

# Adam

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

An optimiser that keeps moving averages of each parameter's gradient and squared
gradient, corrects their bias toward zero early in training, and steps by the
first divided by the square root of the second, giving each parameter its own
step size.
