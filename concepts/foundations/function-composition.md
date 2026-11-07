---
type: Concept
title: Function composition
description: "Feeding one function's output into another, `f(g(x))`; a deep network is a long composition of layers."
tags: [compose, layers, chain-rule]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /foundations/function.md }
  - { predicate: needed_by, object: /calculus/chain-rule.md }
  - { predicate: needed_by, object: /deep-learning/computational-graph.md }
  - { predicate: needed_by, object: /linear-algebra/matrix-multiplication.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Function composition

Composing two functions means running them one after the other, so that the
output of the first becomes the input of the second [4]. In `f(g(x))` the inner
function `g` acts on `x` first, and `f` is then applied to whatever `g`
returned. The combined function is written `f o g`, with a small circle between
the two names, and is defined by the rule `(f o g)(x) = f(g(x))` [4]; Deep
Learning uses the same symbol [1]. A function only accepts inputs from its
domain, the set of inputs it is defined on [3], so the composition makes sense
only when every output of `g` is an allowed input of `f` [4].

## A worked example

Let `g(x) = 2 * x` and `f(x) = x + 1`. Then `f(g(3)) = f(6) = 7`, while
`g(f(3)) = g(4) = 8`. Swapping the order changed the answer, so the order of a
composition matters: in general `f o g` and `g o f` are different functions.

## Why it matters

Deep Learning describes a feedforward network, the typical deep learning model,
as functions joined in a chain, for example `f(x) = f^(3)(f^(2)(f^(1)(x)))` [2];
the raised numbers are labels, not powers. The innermost `f^(1)` is called the
first layer, `f^(2)` the second layer, and so on; the length of the chain is the
depth of the model, which is where the name deep learning comes from [2]. The
derivative of a function gives its slope: how a small change in the input turns
into a change in the output [5]. The chain rule of calculus finds the derivative
of a composition from the derivatives of its pieces, and back propagation, the
method used to compute derivatives while such a network is trained, evaluates
the chain rule in a specific, highly efficient order [2].

# Citations

[1] [Goodfellow, Bengio and Courville, Deep Learning, Notation: Functions](https://www.deeplearningbook.org/contents/notation.html)
[2] [Goodfellow and others, Deep Learning, chapter 6 opening, 6.5 and 6.5.2](https://www.deeplearningbook.org/contents/mlp.html)
[3] [Blitzstein and Hwang, Introduction to Probability, A.2 Functions](https://law-and-algorithms.github.io/assets/files/Probability_Book_Excerpt_BlitzsteinHwang.pdf)
[4] [Lehman and others, Mathematics for Computer Science, 4.3.2](https://courses.csail.mit.edu/6.042/spring18/mcs.pdf)
[5] [Goodfellow and others, Deep Learning, section 4.3](https://www.deeplearningbook.org/contents/numerical.html)
