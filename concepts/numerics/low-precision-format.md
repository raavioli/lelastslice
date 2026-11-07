---
type: Concept
title: Low precision format
description: "A format with fewer bits than fp32: fp16 and bf16 use 16 bits (bf16 keeps the exponent range of fp32 with fewer significant digits), and int8 holds whole numbers from -128 to 127."
trust_tier: machine-confirmed
status: current
tags: [fp16, bf16, bfloat16, int8, binary16]
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needs, object: /numerics/floating-point-number.md }
  - { predicate: needs, object: /numerics/machine-epsilon.md }
  - { predicate: needed_by, object: /numerics/quantization.md }
episodes:
  - { course: essential-maths, episode: "1.2", relation: teaches }
---

# Low precision format

A low precision format stores each number in fewer bits than fp32's 32
[1], giving up precision, range or both in exchange for less memory and
bandwidth [5]. IEEE half precision, fp16, has a sign bit, 5 exponent
bits and 10 stored significand bits (the significand holds the
significant digits), 11 bits of precision with the hidden bit, a leading
1 that is not stored [2]. bfloat16, bf16, splits its 16 bits as 1 sign,
8 exponent and 7 mantissa bits [3], mantissa being another name for the
stored significand: it keeps fp32's exponent width, and so about the
same range, but resolves numbers far more coarsely. int8 is not a
floating point format at all: it holds the whole numbers from -128 to
127 [4], and stands for real values only through a scale factor [7].

| Format | Sign, exponent, mantissa | Gap above 1 | Largest         |
| ------ | ------------------------ | ----------- | --------------- |
| fp32   | 1, 8, 23                 | `2^-23`     | about `3.40e38` |
| fp16   | 1, 5, 10                 | `2^-10`     | 65504           |
| bf16   | 1, 8, 7                  | `2^-7`      | about `3.39e38` |
| int8   | 8 bits, signed           | 1           | 127             |

The bit splits are from [1] to [4]. The rest was computed in
python3. With precision `p`, the stored significand bits plus the hidden
bit, and largest exponent `emax`, the largest finite value is
`(2 - 2^(1 - p)) * 2^emax`; `emax` is 127 for fp32 and bf16 and 15 for
fp16. The smallest normal values, below which precision starts to fall
away, are `2^-126`, about `1.18e-38`, for fp32 and bf16 and `2^-14`,
about `6.10e-5`, for fp16. Table 1 of [3] prints the bf16 figures as
`3.38e38` and `1.17e-38`.

## A worked example

Store `1 + 0.001` in each format, rounding to nearest even in python3. fp32
gives about `1.00100004673`, fp16 gives `1.0009765625`, and bf16 gives exactly
`1.0`, because 0.001 is less than `2^-8`, half its gap above 1. A billion
weights take 4,000,000,000 bytes in fp32, 2,000,000,000 in fp16 or bf16,
and 1,000,000,000 in int8 before counting any scale factors.

## Why it matters

Mixed precision training stores weights, activations and gradients in
fp16, halving memory and bandwidth, and keeps an fp32 master copy of the
weights plus loss scaling to protect accuracy [5]. bf16's wider range lets
small gradients survive without loss scaling [3]. For serving, LLM.int8()
runs most of the matrix products of transformer language models in
int8, cutting the memory needed for inference in half compared with 16
bit weights [6].

# Citations

[1] [Goldberg 1991, Base; Precision, Table D-1](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html)
[2] [Python struct module, Format Characters](https://docs.python.org/3/library/struct.html#format-characters)
[3] [Kalamkar et al. 2019, A Study of BFLOAT16, section 3 and Table 1](https://arxiv.org/abs/1905.12322)
[4] [NumPy scalars, numpy.byte (int8)](https://numpy.org/doc/stable/reference/arrays.scalars.html#numpy.byte)
[5] [Micikevicius et al. 2017, Mixed Precision Training, sections 3.1, 3.2](https://arxiv.org/abs/1710.03740)
[6] [Dettmers et al. 2022, LLM.int8(), abstract, section 3](https://arxiv.org/abs/2208.07339)
[7] [Jacob et al. 2017, section 2.1](https://arxiv.org/abs/1712.05877)
