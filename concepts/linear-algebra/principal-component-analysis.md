---
type: Concept
title: Principal component analysis
description: "PCA: with one example per row, subtract each feature's average from the data (centring), then take the top right singular vectors of the centred data matrix (with one example per column they would be the left singular vectors); they are the directions along which the data vary most, and projecting onto the top `r` gives a best approximation of rank at most `r` of the centred data in squared error."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /linear-algebra/singular-value-decomposition.md }
  - { predicate: needs, object: /linear-algebra/truncated-svd.md }
episodes:
  - { course: essential-maths, episode: "2.5", relation: teaches }
---

# Principal component analysis

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

PCA: with one example per row, subtract each feature's average from the data
(centring), then take the top right singular vectors of the centred data matrix
(with one example per column they would be the left singular vectors); they are
the directions along which the data vary most, and projecting onto the top `r`
gives a best approximation of rank at most `r` of the centred data in squared
error.
