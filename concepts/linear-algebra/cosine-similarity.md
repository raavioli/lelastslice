---
type: Concept
title: Cosine similarity
description: "The dot product of two nonzero vectors divided by the product of their norms: the cosine of the angle between them, from -1 (opposite) through 0 (at right angles) to 1 (same direction)."
tags: [angle, embedding, vector-search]
trust_tier: machine-confirmed
status: current
relations:
  - { predicate: needs, object: /linear-algebra/dot-product.md }
  - { predicate: needs, object: /linear-algebra/vector-norm.md }
  - { predicate: needs, object: /foundations/sine-and-cosine.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
---

# Cosine similarity

For two nonzero vectors `a` and `b` of the same size, the cosine similarity is
`(a . b) / (||a|| * ||b||)`, where `a . b` is their dot product (the sum of the
products of matching entries) [6] and `||a||` is the Euclidean norm, the
geometric length, of `a` [1] [2] [4]. The Cauchy Schwarz inequality,
`|a . b| <= ||a|| * ||b||`, keeps this ratio between -1 and 1, and the ratio is
the cosine of the angle `theta` between the vectors, with `theta` taken between
0 and 180 degrees [1] [2]. A value of 1 means the vectors point the same way, 0
means they are orthogonal (at right angles), and -1 means they point in opposite
directions [1].

What makes it useful is what it ignores. Multiplying either vector by a positive
number leaves the angle, and so the cosine, unchanged [1]: it compares
orientation, not size [2]. Boyd and Vandenberghe use the angle between the word
count vectors of two documents, which count how often each word appears, as a
measure of how different the documents are [1].

## A worked example

Let `a = (2, 1, 0)`, so `||a||^2 = 5`.

- `b = (4, 2, 0)` is `2a`: `a . b = 10` and
  `||a|| * ||b|| = sqrt(5) * sqrt(20) = 10`, so the cosine is 1.
- `c = (1, 3, 2)`: `a . c = 5` and `||c||^2 = 14`, so the cosine is
  `5 / sqrt(70)`, about 0.5976, an angle of about 53.30 degrees.
- `3a = (6, 3, 0)` against `c` gives `15 / sqrt(45 * 14)`, again about
  0.5976: scaling `a` changed nothing.
- `(1, -2, 0)` gives `a . (1, -2, 0) = 0`, a cosine of 0.
- `-a = (-2, -1, 0)` gives `-5 / 5 = -1`.

## Why it matters

Mikolov and colleagues answered word analogy questions by building a target
vector from word vectors and picking the word whose vector was closest to it by
cosine distance, that is, the one pointing most nearly the same way [3]. In the
Python library PyTorch, the function `torch.nn.functional.cosine_similarity`
computes `(x1 . x2) / (max(||x1||, eps) * max(||x2||, eps))`, where the small
`eps`, `1e-8` by default, guards against dividing by zero [4]. Attention in the
Transformer network of Vaswani and colleagues, by contrast, scores a query
vector against a key vector with their dot product divided by the square root of
the key size, not by their norms [5].

# Citations

[1] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 3.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
[2] [Deisenroth et al., Mathematics for Machine Learning, section 3.4](https://mml-book.github.io/book/mml-book.pdf)
[3] [Mikolov et al., Efficient Estimation of Word Representations, section 4](https://arxiv.org/abs/1301.3781)
[4] [PyTorch documentation, torch.nn.functional.cosine_similarity](https://docs.pytorch.org/docs/stable/generated/torch.nn.functional.cosine_similarity.html)
[5] [Vaswani et al., Attention Is All You Need, section 3.2.1](https://arxiv.org/abs/1706.03762)
[6] [Boyd and Vandenberghe, Intro to Applied Linear Algebra, section 1.4](https://web.stanford.edu/~boyd/vmls/vmls.pdf)
