---
type: Concept
title: Vector
description: "An ordered list of `n` numbers, read as a point or an arrow in `n` dimensional space."
tags: [array, coordinates, feature-vector]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needed_by, object: /calculus/gradient.md }
  - { predicate: needed_by, object: /language-models/logit.md }
  - { predicate: needed_by, object: /linear-algebra/dot-product.md }
  - { predicate: needed_by, object: /linear-algebra/linear-combination.md }
  - { predicate: needed_by, object: /linear-algebra/matrix.md }
  - { predicate: needed_by, object: /random-variables/covariance-matrix.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Vector

A vector is a finite list of numbers kept in a fixed order. Each number is
an entry (also called an element or component), and how many entries there
are is the size, or dimension, of the vector [1]. Order is part of the
identity: two vectors count as equal only when they have the same size and
match entry by entry, so `(2, -1, 5)` and `(5, -1, 2)` differ [1]. When all
`n` entries are real numbers (the ordinary numbers of the number line,
negatives and fractions included), the vector lives in the set written
`R^n` [1] [2].

Two pictures make small vectors concrete. A vector with two or three
entries can name a point, its entries being the coordinates along each axis,
or it can name a displacement, a move from one place to another, drawn as
an arrow [1] [2]. Beyond three entries the pictures run out, yet the rules
stay the same: vectors of one size add entry by entry, multiplying by a
number scales every entry, and either way the answer is another vector of
that size [3]. In practice the entries often record separate measurements
of a single object, and the list is then called a feature vector [1].

## A worked example

`x = (2, -1, 5)` has size 3, and its second entry is `x2 = -1`.

With `u = (1, 2)` and `v = (3, -1)`:

- `u + v = (1 + 3, 2 + (-1)) = (4, 1)`
- `2u = (2*1, 2*2) = (2, 4)`

## Why it matters

The Transformer, a network that Vaswani and colleagues built for
translating text, starts by turning each input token (a word or a piece of
a word) into a vector of one fixed size whose entries are learned in
training, called an embedding [4]. Mikolov and colleagues trained word
vectors in which plain vector arithmetic answers analogy questions: take
the vector for "biggest", subtract the one for "big" and add the one for
"small". With well trained vectors, the word vector pointing most nearly
the same way as the result (closest by cosine distance), leaving out the
three question words, can be the right answer, "smallest" [5].

# Citations

[1] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.1](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[2] [Goodfellow et al., Deep Learning, section 2.1](https://www.deeplearningbook.org/contents/linear_algebra.html)
[3] [Deisenroth et al., Mathematics for Machine Learning, chapter 2](https://mml-book.github.io/book/mml-book.pdf)
[4] [Vaswani et al., Attention Is All You Need, sections 3.4, 5.1 and 6.1](https://arxiv.org/abs/1706.03762)
[5] [Mikolov et al., Efficient Estimation of Word Representations, section 4](https://arxiv.org/abs/1301.3781)
