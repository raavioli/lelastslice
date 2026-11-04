---
type: Concept
title: Backpropagation
description: "Reverse mode automatic differentiation: a forward pass computes and keeps the intermediate values, then a backward pass applies the chain rule from the output back to every input, giving the whole gradient of a scalar loss at a small constant multiple of the forward cost."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /calculus/chain-rule.md }
  - { predicate: needs, object: /calculus/jacobian.md }
  - { predicate: needs, object: /deep-learning/computational-graph.md }
  - { predicate: needs, object: /calculus/gradient.md }
episodes:
  - { course: essential-maths, episode: "3.3", relation: teaches }
---

# Backpropagation

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Reverse mode automatic differentiation: a forward pass computes and keeps the
intermediate values, then a backward pass applies the chain rule from the output
back to every input, giving the whole gradient of a scalar loss at a small
constant multiple of the forward cost.
