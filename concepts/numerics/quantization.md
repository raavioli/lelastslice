---
type: Concept
title: Quantization
description: "Storing values as low precision integers plus a scale factor `s` and sometimes a zero point `z`, so a stored integer `q` stands for about `s * (q - z)`; a coarser grid means larger rounding error."
trust_tier: machine-confirmed
status: current
tags: [int8, uint8, zero-point, scale-factor, dequantization]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /numerics/rounding-error.md }
  - { predicate: needs, object: /numerics/low-precision-format.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Quantization

Quantization stores real values as small integers on an evenly spaced
grid. Jacob and colleagues map an integer `q` to a real value by
`r = S * (q - Z)`, where the scale `S` is a positive real number and the
zero point `Z` is the integer that stands for real 0, so that 0 is stored
exactly [1]. One `S` and one `Z` serve a whole array of weights or
activations, and for 8 bit quantization `q` is an 8 bit integer [1].
Some schemes have no zero point: absmax quantization multiplies by 127
divided by the largest absolute value in the array, then rounds into
`[-127, 127]` [2].

To choose the grid, clamp each value into a range `[a, b]`, replacing
anything below `a` by `a` and anything above `b` by `b`, and use
`S = (b - a) / (n - 1)` for `n` levels, `n = 256` for 8 bits; the stored
integer is `(r - a) / S` rounded to the nearest whole number [1]. Real 0
is then stored as `-a / S`, which is the zero point `Z`; Jacob and
colleagues nudge `a` and `b` so that it comes out a whole number [1].
Inside the range the value read back is off by at most `S / 2`, half a
step. Outside it, clamping can cost far more. Fewer bits mean fewer
levels, a larger `S` and a larger rounding error.

## A worked example

Take the range `[-1, 2]` with unsigned 8 bit integers, 0 to 255, the type
Jacob and colleagues use [1]. In python3 with exact fractions:
`S = 3 / 255 = 1/85`, about `0.0117647`, and `Z = 1 / S = 85`, already a
whole number.

| Value | Stored `q` | Read back, `S * (q - Z)` | Error     |
| ----- | ---------- | ------------------------ | --------- |
| 1.234 | 190        | about `1.2352941`        | `0.00129` |
| -0.42 | 49         | about `-0.4235294`       | `0.00353` |
| 0     | 85         | exactly 0                | 0         |
| 2.5   | 255        | 2 (clamped)              | 0.5       |

Inside the range, errors stay under half a step, about `0.00588`. With 4 bits,
`n = 16`, the step grows to `S = 0.2` and `Z = 5`: 1.234 is stored as 11
and read back as 1.2, an error of `0.034` against a bound of `0.1`.

## Why it matters

Going from 32 bit floats to 8 bit integers shrinks a model by a factor
of 4, and integer arithmetic runs efficiently on common hardware [1].
LLM.int8() applies 8 bit quantization to the matrix products of large
transformer language models, cutting the memory needed for inference in
half compared with 16 bit weights [2].

# Citations

[1] [Jacob et al. 2017, sections 2.1, 2.3, 3 and 5, and abstract](https://arxiv.org/abs/1712.05877)
[2] [Dettmers et al. 2022, LLM.int8(), abstract, sections 2.1, 3](https://arxiv.org/abs/2208.07339)
