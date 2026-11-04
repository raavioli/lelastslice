---
type: Concept
title: Rotary position embedding
description: "RoPE: rotate each pair of coordinates of a query or key by an angle proportional to the token's position, with a different frequency per pair, so their dot product depends on their contents and on the offset between positions, not on the absolute positions."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /linear-algebra/rotation-matrix.md }
  - { predicate: needs, object: /linear-algebra/dot-product.md }
episodes:
  - { course: essential-maths, episode: "2.3", relation: teaches }
---

# Rotary position embedding

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

RoPE: rotate each pair of coordinates of a query or key by an angle proportional
to the token's position, with a different frequency per pair, so their dot
product depends on their contents and on the offset between positions, not on
the absolute positions.
