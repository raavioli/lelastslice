---
type: Concept
title: Rounding error
description: "The difference between a real number and the representable value it is stored as."
trust_tier: machine-confirmed
status: current
tags: [ulp, round-to-even, round-to-nearest, precision]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /numerics/floating-point-number.md }
  - { predicate: needed_by, object: /numerics/machine-epsilon.md }
  - { predicate: needed_by, object: /numerics/quantization.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Rounding error

A finite count of bits cannot hold every real number, so most results
must be rounded to a value the format can represent; the gap between the
true value and the stored one is the rounding error [1]. It is measured
in two ways: in ulps, units in the last place of the significand (the
stored significant digits), or as a relative error, the difference
divided by the true value [1]. The IEEE standard requires addition,
subtraction, multiplication and division to be computed as if exactly
and then rounded; the default rounding goes to the nearest representable
value, with a halfway case sent to the neighbour whose last bit is even
[1]. Rounding to the nearest value is off by at most half an ulp [1].
With `p` significant bits that bounds the relative error by `2^-p` for
normalized numbers, those whose significand starts with a 1 [1]: `2^-53`
for a Python float.

## A worked example

Python stores 0.1 as `3602879701896397 / 2**55` [2]. In python3 with
exact fractions, that is too large by `1/180143985094819840`, about
`5.55e-18`, a relative error of about `5.55e-17`, under the bound
`2^-53`, about `1.11e-16`.

Errors carry into later steps: `0.1 + 0.1 + 0.1 == 0.3` is `False` [2],
since the sum is `0.30000000000000004`, and adding 0.1 ten times gives
`0.9999999999999999`.

A shorter significand rounds harder. In fp16, with 11 bits of precision
[3], 0.1 is stored as `0.0999755859375`, a relative error of exactly
`2^-12`, about `2.44e-4`, under its bound `2^-11`.

A tie: `1.0 + 2**-53` sits halfway between 1 and the next float, and
rounding to even gives back exactly `1.0`.

## Why it matters

Rounding errors can pile up over many operations and break algorithms
that are correct on paper [4]. In fp16 training, a small weight update
added to a much larger weight can round away to nothing, one reason
mixed precision training keeps an fp32 master copy of the weights [5].

# Citations

[1] [Goldberg 1991, Rounding Error; Operations; Rounding Modes](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)
[2] [Python tutorial, chapter 15 and section 15.1](https://docs.python.org/3/tutorial/floatingpoint.html)
[3] [Python struct module, Format Characters](https://docs.python.org/3/library/struct.html#format-characters)
[4] [Goodfellow, Bengio and Courville, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[5] [Micikevicius et al. 2017, Mixed Precision Training, section 3.1](https://arxiv.org/abs/1710.03740)
