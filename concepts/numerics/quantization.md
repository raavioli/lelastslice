---
type: Concept
title: Quantization
description: "Storing values as low precision integers plus a scale factor `s` and sometimes a zero point `z`, so a stored integer `q` stands for about `s * (q - z)`; a coarser grid means larger rounding error."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /numerics/rounding-error.md }
  - { predicate: needs, object: /numerics/low-precision-format.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Quantization

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Storing values as low precision integers plus a scale factor `s` and sometimes a
zero point `z`, so a stored integer `q` stands for about `s * (q - z)`; a
coarser grid means larger rounding error.
