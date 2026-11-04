---
type: Concept
title: Vanishing and exploding gradients
description: "Because backpropagation multiplies one local derivative per layer, a gradient through many layers can shrink toward zero or grow very large when those factors are mostly smaller or larger than 1 in size."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /deep-learning/backpropagation.md }
episodes:
  - { course: essential-maths, episode: "3.3", relation: teaches }
---

# Vanishing and exploding gradients

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Because backpropagation multiplies one local derivative per layer, a gradient
through many layers can shrink toward zero or grow very large when those factors
are mostly smaller or larger than 1 in size.
