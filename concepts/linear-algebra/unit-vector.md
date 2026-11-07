---
type: Concept
title: Unit vector
description: "A vector of norm 1; dividing a nonzero vector by its norm gives the unit vector pointing the same way."
tags: [normalisation, direction, standard-basis]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needs, object: /linear-algebra/vector-norm.md }
  - { predicate: needed_by, object: /linear-algebra/orthogonal-matrix.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Unit vector

A unit vector is any vector whose Euclidean norm, its geometric length, equals 1
[1]. In the plane, the vectors with this property are exactly the points of the
circle of radius 1 around the origin `(0, 0)`, as drawn in [2]. A nonzero vector
`x` can be turned into a unit vector by dividing it by its own norm,
`x / ||x||`; this step is called normalising `x` [3]. Scaling by the positive
number `1 / ||x||` divides the norm by `||x||`, which leaves 1 [2], and it does
not change the angle to any other vector [4], so the result keeps the direction
of `x` and drops only its size. The zero vector is the one vector this cannot be
done to, since its norm is 0 [2].

A warning on names: Boyd and Vandenberghe use "unit vector" mainly for the
standard unit vectors `e1, ..., en`, each of which has a single entry equal to 1
and zeros everywhere else [5], and they call any vector of norm 1 normalised
[3]. The standard unit vectors do have norm 1, so they are unit vectors in the
general sense as well.

## A worked example

`w = (3, 4)` has norm 5, so its unit vector is `w / 5 = (0.6, 0.8)`, and
`0.6^2 + 0.8^2 = 0.36 + 0.64 = 1`.

`(1, 2, 2)` has norm 3, so it normalises to `(1/3, 2/3, 2/3)`, about
`(0.333, 0.667, 0.667)`, and `1/9 + 4/9 + 4/9 = 1`.

## Why it matters

The dot product `a . b`, the sum of the products of matching entries, equals
`||a|| * ||b|| * cos(theta)`, where `theta` is the angle between the two vectors
[1]. So the dot product of two unit vectors is simply the cosine of the angle
between them [1]. Cosine similarity, the dot product of two vectors divided by
both of their norms, therefore becomes a plain dot product once both vectors are
normalised. Two vectors are orthogonal when their dot product is 0, which for
nonzero vectors means they meet at a right angle [1]; a set of unit vectors that
are also pairwise orthogonal is called orthonormal [3] [6].

# Citations

[1] [Goodfellow et al., Deep Learning, sections 2.2, 2.5 and 2.6](https://www.deeplearningbook.org/contents/linear_algebra.html)
[2] [Deisenroth et al., Mathematics for Machine Learning, section 3.1](https://mml-book.github.io/book/mml-book.pdf)
[3] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 5.3](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[4] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[5] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.1](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[6] [Deisenroth et al., Mathematics for Machine Learning, section 3.4](https://mml-book.github.io/book/mml-book.pdf)
