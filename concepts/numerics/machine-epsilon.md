---
type: Concept
title: Machine epsilon
description: "The gap between 1 and the next larger representable number in a format (`2^-23`, about `1.19e-7`, for fp32); it sets the scale of relative rounding error."
trust_tier: machine-confirmed
status: current
tags: [eps, ulp, float-info, precision]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /numerics/rounding-error.md }
  - { predicate: needed_by, object: /numerics/low-precision-format.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Machine epsilon

Machine epsilon, as Python defines `sys.float_info.epsilon`, is the
difference between 1.0 and the smallest value above 1.0 that the format
can represent [1]. With `p` significant bits, counting the hidden bit
(the leading 1 that IEEE formats do not store), that gap is
`2^-(p - 1)`. Goldberg uses the same name for half of it, written
`(beta/2) * beta^-p` for a base `beta`, which is `2^-p` in base 2: a
bound on the relative error that rounding to the nearest value can make
[2]. Either way it measures how finely a format resolves numbers
relative to their size, so check which convention a source uses.

| Format  | `p` | Gap above 1               | Half of it                |
| ------- | --- | ------------------------- | ------------------------- |
| fp32    | 24  | `2^-23`, about `1.19e-7`  | `2^-24`, about `5.96e-8`  |
| fp16    | 11  | `2^-10` = `0.0009765625`  | `2^-11` = `0.00048828125` |
| bf16    | 8   | `2^-7` = `0.0078125`      | `2^-8` = `0.00390625`     |
| fp64    | 53  | `2^-52`, about `2.22e-16` | `2^-53`, about `1.11e-16` |

The precisions come from Goldberg's Table D-1 for fp32 and fp64 [2],
the struct documentation for fp16 [3], and, for bf16, 7 stored
significand (mantissa) bits plus the hidden bit [4]. Each value was
computed in python3.

## A worked example

In python3, `sys.float_info.epsilon` is `2.220446049250313e-16`, equal
to `2**-52`. Starting from 1 and halving a candidate `e` until `1.0 + e/2`
no longer exceeds 1.0 finds the same number. `1.0 + 2**-52 > 1.0` is
`True`, while `1.0 + 2**-53 == 1.0` is also `True`: the halfway case
rounds back to the even neighbour, 1.0.

In fp16, packed with struct's `e` code [3], `1 + 2**-10` survives as
`1.0009765625` but `1 + 2**-11` comes back as `1.0`. In bf16, `1 + 0.001`
rounds to exactly 1, since 0.001 is under half the gap, `0.00390625`.

## Why it matters

Machine epsilon tells you how small a change a format can still see next
to a value. Mixed precision training notes that an fp16 update can vanish
when the weight is at least 2048 (`2^11`) times larger [5].

# Citations

[1] [Python sys module, sys.float_info](https://docs.python.org/3/library/sys.html#sys.float_info)
[2] [Goldberg 1991, Relative Error and Ulps; Precision, Table D-1](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)
[3] [Python struct module, Format Characters](https://docs.python.org/3/library/struct.html#format-characters)
[4] [Kalamkar et al. 2019, A Study of BFLOAT16, Table 1](https://arxiv.org/abs/1905.12322)
[5] [Micikevicius et al. 2017, Mixed Precision Training, section 3.1](https://arxiv.org/abs/1710.03740)
