---
type: Concept
title: Vector norm
description: "The length of a vector; the usual (Euclidean) norm is `sqrt(v . v)`."
tags: [magnitude, euclidean-norm, l2-norm]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needs, object: /linear-algebra/dot-product.md }
  - { predicate: needed_by, object: /calculus/gradient.md }
  - { predicate: needed_by, object: /linear-algebra/cosine-similarity.md }
  - { predicate: needed_by, object: /linear-algebra/unit-vector.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Vector norm

A norm gives the size of a vector as one nonnegative number [1]. The standard
choice is the Euclidean norm, `||x|| = sqrt(x1^2 + x2^2 + ... + xn^2)`, which is
the same as the square root of the dot product `x . x`, and equals the straight
line distance from the origin (the point whose coordinates are all zero) to the
point `x` [1] [2]. It is also called the L2 norm and written `||x||_2` [1] [2].
Some books call it the length or magnitude of a vector; "length" can be
confusing, because it is also used for the number of entries [3].

Whatever the formula, a norm must obey three rules: it is zero only for the zero
vector; it satisfies the triangle inequality `||x + y|| <= ||x|| + ||y||`, so
the norm of a sum is never more than the sum of the norms; and scaling a vector
by `c` scales its norm by `|c|`, the absolute value of `c` (its size without its
sign) [1] [2]. A whole family of norms, the Lp norms, follows the pattern
`(|x1|^p + ... + |xn|^p)^(1/p)` for any `p` at least 1 [1]. With `p = 2` it is
the Euclidean norm, and with `p = 1` it is the sum of the absolute values of the
entries [1]. In NumPy, a library for arrays of numbers,
`numpy.linalg.norm` returns the 2 norm (the Euclidean norm) of a vector unless
its `ord` argument asks for another [4].

## A worked example

For `w = (3, 4)` the squares are 9 and 16, which add to 25, so
`||w|| = sqrt(25) = 5`.

- `||(1, 2, 2)|| = sqrt(1 + 4 + 4) = 3`.
- The L1 norm of `w` is `|3| + |4| = 7`.
- `-2w = (-6, -8)` has norm 10, which is `|-2| * 5`.

## Why it matters

The distance between two vectors is the norm of their difference, `||a - b||`
[5]. In machine learning the squared Euclidean norm, which is just `x . x`, is
often more convenient to work with; for example, its derivative with respect to
each entry (how fast it changes as that one entry changes) depends only on that
entry [1]. Dividing a nonzero vector by its norm normalises it, giving a vector
of norm 1 [6], and the cosine of the angle between two nonzero vectors is their
dot product divided by both of their norms [7].

# Citations

[1] [Goodfellow et al., Deep Learning, section 2.5](https://www.deeplearningbook.org/contents/linear_algebra.html)
[2] [Deisenroth et al., Mathematics for Machine Learning, section 3.1](https://mml-book.github.io/book/mml-book.pdf)
[3] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.1](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[4] [NumPy documentation, numpy.linalg.norm](https://numpy.org/doc/stable/reference/generated/numpy.linalg.norm.html)
[5] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.2](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[6] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 5.3](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[7] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
