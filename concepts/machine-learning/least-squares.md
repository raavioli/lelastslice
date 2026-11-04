---
type: Concept
title: Least squares
description: "Choosing linear regression weights that minimise mean squared error. With the intercept `b` folded into `w` by giving the data matrix `X` a column of ones, setting the gradient to zero gives the normal equations `X^T X w = X^T y`, which have one solution when the columns of `X` are linearly independent."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /machine-learning/linear-regression.md }
  - { predicate: needs, object: /machine-learning/mean-squared-error.md }
  - { predicate: needs, object: /calculus/gradient.md }
  - { predicate: needs, object: /linear-algebra/matrix-multiplication.md }
  - { predicate: needs, object: /linear-algebra/transpose.md }
  - { predicate: needs, object: /linear-algebra/matrix-rank.md }
episodes:
  - { course: essential-maths, episode: "6.1", relation: teaches }
---

# Least squares

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Choosing linear regression weights that minimise mean squared error. With the
intercept `b` folded into `w` by giving the data matrix `X` a column of ones,
setting the gradient to zero gives the normal equations `X^T X w = X^T y`, which
have one solution when the columns of `X` are linearly independent.
