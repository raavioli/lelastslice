---
type: Concept
title: Function
description: "A rule that gives exactly one output for each allowed input."
tags: [domain, range, mapping]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needed_by, object: /calculus/integral.md }
  - { predicate: needed_by, object: /calculus/limit.md }
  - { predicate: needed_by, object: /foundations/exponential-function.md }
  - { predicate: needed_by, object: /foundations/function-composition.md }
  - { predicate: needed_by, object: /linear-algebra/linear-map.md }
  - { predicate: needed_by, object: /optimisation/convex-function.md }
  - { predicate: needed_by, object: /optimisation/local-minimum.md }
  - { predicate: needed_by, object: /optimisation/loss-function.md }
  - { predicate: needed_by, object: /probability/probability.md }
  - { predicate: needed_by, object: /random-variables/random-variable.md }
  - { predicate: needed_by, object: /statistics/likelihood.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Function

A set is a collection of things. A function from a set `A` to a set `B` is a
fixed rule: give it any element (member) of `A` and it hands back one element of
`B` [1]. The set `A` is called the domain and `B` the target, and the outputs
that actually occur make up the range [1]. Two different inputs are allowed to
land on the same output, but one input never produces two outputs [1].

It helps to keep the rule apart from its values. The letter `f` names the rule,
while `f(x)` is the single value the rule gives at the input `x`; the letter
chosen for the input makes no difference to the rule [1]. Inputs do not have to
be numbers, and the rule does not need a formula, as long as it is
unambiguous [1].

## A worked example

Take `f(x) = x^2` on all real numbers [1]. Then `f(3) = 9`, `f(-3) = 9` and
`f(0.5) = 0.25`. The inputs 3 and -3 share the output 9, which a function
permits. Running the rule backwards is another matter: sending 9 to "the number
whose square is 9" names two numbers, 3 and -3, so it is not a function.
Restricting the domain to the numbers at or above 0 removes the clash, and the
rule run backwards, called the inverse, is then the square root [1].

## Why it matters

Deep Learning writes `f(x; theta)` for a function of the input `x` that is
parametrized by `theta` (the Greek letter theta) [2]: `theta` stands for the
parameters, values that are learned and that set which function `f` is [3]. A
feedforward network, the typical deep learning model, is presented as such a
mapping, `y = f(x; theta)`, whose parameters are learned so that it approximates
a target function `f*` [3]. The book's notation also lists familiar functions,
such as the logistic sigmoid `sigma(x) = 1 / (1 + exp(-x))` [2], where `exp(-x)`
is `e`, about 2.718, raised to the power `-x` [4]. It gives `sigma(0) = 0.5` and
`sigma(2) = 0.8807970779778823`.

# Citations

[1] [Blitzstein and Hwang, Introduction to Probability, A.2 and A.2.1](https://law-and-algorithms.github.io/assets/files/Probability_Book_Excerpt_BlitzsteinHwang.pdf)
[2] [Goodfellow, Bengio and Courville, Deep Learning, Notation: Functions](https://www.deeplearningbook.org/contents/notation.html)
[3] [Goodfellow, Bengio and Courville, Deep Learning, chapter 6 introduction](https://www.deeplearningbook.org/contents/mlp.html)
[4] [Python documentation, math module: exp](https://docs.python.org/3/library/math.html#math.exp)
