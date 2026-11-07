---
type: Concept
title: Overflow and underflow
description: "Overflow: a result too large in magnitude for the format, which becomes infinity by default. Underflow: a result so close to zero that it rounds to exactly zero; just above that, below the smallest normal number, results keep fewer significant bits."
trust_tier: machine-confirmed
status: current
tags: [infinity, nan, subnormal, denormal]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /numerics/floating-point-number.md }
  - { predicate: needed_by, object: /numerics/log-sum-exp.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Overflow and underflow

A format's exponent has a largest and a smallest value, so its numbers
have a range [2]. Overflow is a result too large in magnitude for that
range, and underflow is a number near zero rounded to zero [1]. By
default, IEEE arithmetic delivers infinity for an overflow, not the
largest finite number, and carries on [2]; further arithmetic usually
turns infinities into NaN, not a number [1]. A normal number is one
whose significand (its significant digits) starts with a 1 [2]. Below
the smallest normal number, IEEE formats use denormalized (subnormal)
numbers, which drop the leading 1 and keep fewer significant bits as
they shrink, so values fade to zero gradually; Goldberg calls this
gradual underflow [2].

## A worked example

For a Python float, in python3: `sys.float_info.max` is
`1.7976931348623157e+308` [3], and doubling it gives `inf`; `inf - inf`
gives `nan`. `sys.float_info.min`, the smallest positive normal float, is
`2.2250738585072014e-308` [3]. Halving it gives
`1.1125369292536007e-308`, a subnormal, not zero. The smallest
subnormal, `math.ulp(0.0)` [3], is `5e-324`, and half of that rounds to
`0.0`.

fp16 runs out much sooner. Its largest finite value is 65504 [4].
Computed with exact fractions, round to nearest sends anything from
65520 up to infinity: 65520 is halfway between 65504 and `2^16`, and the
tie goes to the even neighbour `2^16`, past the largest value. Python's
struct module refuses such values: `struct.pack('e', 70000.0)`
raises `OverflowError: float too large to pack with e format`. The
smallest normal fp16 value is `2^-14`, about `6.10e-5`, and its smallest
subnormal `2^-24`, about `5.96e-8` [5]. So `1e-6` is stored as
`17 * 2^-24`, with 5 significant bits and a relative error of about 1.3
percent, and `1e-8` becomes `0.0`. bf16, with fp32's 8 exponent bits
[5], stores `1e-8` as about `1.0012e-8`.

## Why it matters

Softmax must be written so that its exponentials neither underflow nor
overflow [1]. In fp16 training, small gradients underflow to zero, so
mixed precision training scales the loss up, and overflowed gradients
turn into infinities and NaNs [4]. bfloat16 keeps fp32's range, so it can
represent small gradients without loss scaling [5].

# Citations

[1] [Goodfellow, Bengio and Courville, Deep Learning, section 4.1](https://www.deeplearningbook.org/contents/numerical.html)
[2] [Goldberg 1991, Formats; Infinity; Denormalized Numbers; Exceptions](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)
[3] [Python sys module, sys.float_info](https://docs.python.org/3/library/sys.html#sys.float_info)
[4] [Micikevicius et al. 2017, Mixed Precision Training, section 3.2](https://arxiv.org/abs/1710.03740)
[5] [Kalamkar et al. 2019, A Study of BFLOAT16, section 3 and Table 1](https://arxiv.org/abs/1905.12322)
