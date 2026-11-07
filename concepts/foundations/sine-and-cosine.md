---
type: Concept
title: Sine and cosine
description: "For an angle `t`, `(cos t, sin t)` is the point on the circle of radius 1 reached by turning `t` from the positive x axis."
tags: [sin, cos, unit-circle, radians, trigonometry]
trust_tier: machine-confirmed
status: current
generated: { by: "agent/claude-opus-5-5", at: "2026-11-06" }
verified: { by: "agent/claude-opus-5-5 review", at: "2026-11-06" }
relations:
  - { predicate: needed_by, object: /linear-algebra/cosine-similarity.md }
  - { predicate: needed_by, object: /linear-algebra/rotation-matrix.md }
episodes:
  - { course: essential-maths, episode: "2.1", relation: teaches }
---
# Sine and cosine

Take the circle of radius 1 centred at the origin. Start on the positive x axis
and move counterclockwise around the circle through an angle `t`. The point you
reach has x coordinate `cos t` and y coordinate `sin t` [1]. Angles are measured
in radians: on this circle the angle equals the length of arc travelled, so a
full turn is the whole circumference, `2 * pi` radians, the same as 360 degrees,
and a clockwise turn counts as negative [1]. Here `pi`, about 3.14159, is the
ratio of a circle's circumference to its diameter [1] [3].

Three facts follow from the picture. The point stays on the circle, so
`cos(t)^2 + sin(t)^2 = 1`. This is Pythagoras' law for the right triangle with
sides `cos t`, `sin t` and 1: the squares of the two shorter sides add up to the
square of the longest [1]. Adding `2 * pi` brings you back to the same point, so
both functions repeat with period `2 * pi` [1]. Turning the other way flips only
the y coordinate, so `cos(-t) = cos(t)` and `sin(-t) = -sin(t)` [1]. DLMF also
defines both functions for complex inputs, numbers `x + i*y` built from two real
numbers `x` and `y` and the imaginary unit `i`, whose square is -1 [5]. The
definition goes through the exponential, for example
`cos z = (e^(iz) + e^(-iz)) / 2` [2].

## A worked example

At `t = 2 * pi / 3`, a third of a full turn, the exact values are `cos t = -1/2`
and `sin t = sqrt(3)/2`, half the square root of 3 [1]. In python3,
`math.cos(2 * math.pi / 3)` returns `-0.49999999999999983` and
`math.sin(2 * math.pi / 3)` returns `0.8660254037844387`, while
`math.sqrt(3) / 2` returns `0.8660254037844386`. The tiny gaps come from
rounding, since the computer holds numbers only to limited precision; for one
thing, `math.pi` holds pi only to the available precision [3]. The sum of the
two squares still prints `1.0`. Note that `math.sin` and `math.cos` take their
angle in radians [3].

## Why it matters

The Transformer, a network design by Vaswani and others, contains no recurrence
and no convolution. To let it use the order of the tokens, the pieces of its
input sequence, its authors add sine and cosine waves of different frequencies
to the inputs, setting `PE(pos, 2i) = sin(pos / 10000^(2i / d_model))` and using
cosine for the odd dimensions `2i + 1` [4]. Here `pos` is the position, `i`
counts the dimensions, and `d_model` is how many numbers make up the embedding,
the learned list of numbers that stands for each token [4]. At position 1,
taking `i = 0`, the first two entries are `sin(1) = 0.8414709848078965` and
`cos(1) = 0.5403023058681398`.

# Citations

[1] [Strang, Calculus, MIT OpenCourseWare RES.18-001, sections 1.4 and 1.5](https://ocw.mit.edu/courses/res-18-001-calculus-fall-2023/mitres_18_001_f17_ch01.pdf)
[2] [NIST DLMF, section 4.14 Definitions and Periodicity, equation 4.14.2](https://dlmf.nist.gov/4.14)
[3] [Python documentation, math module: sin, cos, pi and tau](https://docs.python.org/3/library/math.html)
[4] [Vaswani and others, Attention Is All You Need, sections 3.4 and 3.5](https://arxiv.org/abs/1706.03762)
[5] [NIST DLMF, section 1.9(i) Complex Numbers, equation 1.9.1](https://dlmf.nist.gov/1.9)
