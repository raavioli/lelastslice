---
type: Concept
title: Log of product
description: "`log(a * b) = log(a) + log(b)`, so the log of a long product of small numbers is a sum of moderate negative numbers."
tags: [log-likelihood, underflow, sum-of-logs]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /foundations/logarithm.md }
  - { predicate: needs, object: /foundations/product-notation.md }
  - { predicate: needs, object: /foundations/summation-notation.md }
  - { predicate: needed_by, object: /statistics/maximum-likelihood-estimation.md }
episodes:
  - { course: essential-maths, episode: "1.1", relation: teaches }
---
# Log of product

For positive numbers `a` and `b`, the log of their product is the sum of their
logs: `ln(a * b) = ln(a) + ln(b)` [1] [2]. The same rule holds in any base [1].
Used again and again, it turns the log of a product of many positive factors
into a sum of their logs, `ln(prod_{i=1..n} f(i)) = sum_{i=1..n} ln(f(i))` [3].
Here `prod_{i=1..n} f(i)` multiplies the values `f(1)` up to `f(n)`, and the
`sum_{i=1..n}` adds the logs `ln(f(1))` up to `ln(f(n))` [3]. Because
`ln(1) = 0` and the log grows with its input, a factor between 0 and 1 has a
negative log, so a long product of small numbers becomes a sum of negative terms
of everyday size, as the example below shows.

## A worked example

With `a = 2` and `b = 3`, python3 gives `math.log(2)` as `0.6931471805599453`
and `math.log(3)` as `1.0986122886681098`. Their sum prints `1.791759469228055`,
exactly what `math.log(6)` prints.

Now multiply 400 copies of 0.1. The true product is `10^-400`, yet
`math.prod([0.1] * 400)` returns `0.0`. This is underflow: a number close to
zero has been rounded to zero [4]. The sum of the 400 logs,
`sum(math.log(0.1) for _ in range(400))`, is an ordinary number: Python 3.12 and
3.13 return `-921.0340371976182`. Python 3.9 returns `-921.0340371976151`,
because the built in `sum` only began adding such numbers with higher accuracy
in 3.12 [6]. Dividing `-921.0340371976182` by `math.log(10)`, which turns a
natural log into a base 10 log, gives `-399.99999999999994`, so the sum still
remembers that the product was about `10^-400`.

## Why it matters

Maximum likelihood estimation picks the parameters that make the observed
examples most probable, and to do so it multiplies the probabilities that a
model gives to many independently drawn examples [5]. Deep Learning points out
that this product is prone to underflow and replaces it with a sum of log
probabilities, which is largest at the same parameters [5]. The same move,
taking a log to turn a product of positive factors into a sum and applying `exp`
at the end to undo the log, is a general way to handle products [3].

# Citations

[1] [Blitzstein and Hwang, Introduction to Probability, appendix A.2.5](https://law-and-algorithms.github.io/assets/files/Probability_Book_Excerpt_BlitzsteinHwang.pdf)
[2] [NIST DLMF, section 4.8 Identities, equation 4.8.2](https://dlmf.nist.gov/4.8)
[3] [Lehman and others, Mathematics for Computer Science, 14.5 Products](https://courses.csail.mit.edu/6.042/spring18/mcs.pdf)
[4] [Goodfellow, Bengio and Courville, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[5] [Goodfellow, Bengio and Courville, Deep Learning, section 5.5](https://www.deeplearningbook.org/contents/ml.html)
[6] [Python documentation, built in functions: sum](https://docs.python.org/3/library/functions.html#sum)
