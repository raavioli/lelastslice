---
type: Concept
title: Log sum exp
description: "`LSE(z) = log(sum_j exp(z_j))`, computed as `m + log(sum_j exp(z_j - m))` with `m` the largest score so no exponential overflows; the log softmax of score `i` is `z_i - LSE(z)`, which is how cross entropy is computed stably from logits."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /foundations/logarithm.md }
  - { predicate: needs, object: /foundations/exponential-function.md }
  - { predicate: needs, object: /language-models/softmax.md }
  - { predicate: needs, object: /numerics/overflow-and-underflow.md }
episodes:
  - { course: essential-maths, episode: "4.6", relation: teaches }
---

# Log sum exp

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

`LSE(z) = log(sum_j exp(z_j))`, computed as `m + log(sum_j exp(z_j - m))` with
`m` the largest score so no exponential overflows; the log softmax of score `i`
is `z_i - LSE(z)`, which is how cross entropy is computed stably from logits.
