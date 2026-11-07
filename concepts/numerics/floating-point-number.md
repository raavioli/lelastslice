---
type: Concept
title: Floating point number
description: "A number stored as a sign, a fixed count of significant binary digits and a power of two, so the gap between neighbouring representable values grows with their size."
trust_tier: machine-confirmed
status: current
tags: [mantissa, significand, exponent, ieee-754, hidden-bit]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needed_by, object: /numerics/low-precision-format.md }
  - { predicate: needed_by, object: /numerics/overflow-and-underflow.md }
  - { predicate: needed_by, object: /numerics/rounding-error.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Floating point number

A floating point number is written as a sign, a significand (the string
of significant digits) with a fixed number `p` of digits, and a whole
number exponent `e` on the base `beta`: `+/- d.dd...d * beta^e`, where `p`
is called the precision [1]. Almost all machines use binary floating point
[2], base 2, so the digits are bits and the exponent sets where the binary
point sits. The significand is kept normalized, its first digit not zero
[1]. In base 2 that first bit is therefore always 1, so the IEEE formats
do not store it; it is called the hidden bit [1]. IEEE single precision
(fp32) holds 1 sign bit, 8 exponent bits and 23 stored significand bits,
which with the hidden bit gives `p = 24` [1]. On almost all platforms a
Python float is IEEE binary64, the 64 bit double precision format, with 53
bits of precision [2].

With `p` fixed, the normalized values from `2^e` up to `2^(e+1)` are evenly
spaced `2^(e - p + 1)` apart. Each power of two doubles the gap, so large
numbers sit far apart and small ones close together, while the gap
relative to the number stays between `2^-p` and `2^(1 - p)`.

## A worked example

Python stores 0.1 as `3602879701896397 / 2**55`, the nearest binary64 value
to 1/10 [2]. In python3, `Decimal(0.1)` prints
`0.1000000000000000055511151231257827021181583404541015625`. Multiplying
the stored value by 16 gives a significand of about `1.6000000000000000888`,
so 0.1 is held as that significand times `2^-4`.

The gap grows with size. Just above 1.0 the binary64 gap is `2^-52`,
about `2.22e-16` (Python's `sys.float_info.epsilon` [3]). Just above
`2^53` it is 2, so `2.0**53 + 1 == 2.0**53` is `True`. In fp32, which
Python's struct module packs with the `f` code [4], 16777217 comes back
as `16777216.0`: from `2^24` up the fp32 gap is 2.

## Why it matters

Formats used to train and serve neural networks, such as fp16 and
bfloat16, are 16 bit floating point formats that split their bits
differently: fp16 has 5 exponent bits and 10 stored significand bits,
bfloat16 keeps fp32's 8 exponent bits and stores 7 [5]. The exponent
width sets the range and the significand width sets the precision.

# Citations

[1] [Goldberg 1991, Floating-point Formats; Base; Precision](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)
[2] [Python tutorial, section 15.1 Representation Error](https://docs.python.org/3/tutorial/floatingpoint.html#representation-error)
[3] [Python sys module, sys.float_info](https://docs.python.org/3/library/sys.html#sys.float_info)
[4] [Python struct module, Format Characters](https://docs.python.org/3/library/struct.html#format-characters)
[5] [Kalamkar et al. 2019, A Study of BFLOAT16, Table 1](https://arxiv.org/abs/1905.12322)
