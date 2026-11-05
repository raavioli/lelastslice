# Numerics

- [Floating point number](/numerics/floating-point-number.md)
  A number stored as a sign, a fixed count of significant binary digits and a
  power of two, so the gap between neighbouring representable values grows with
  their size.
- [Log sum exp](/numerics/log-sum-exp.md)
  `LSE(z) = log(sum_j exp(z_j))`, computed as `m + log(sum_j exp(z_j - m))` with
  `m` the largest score so no exponential overflows; the log softmax of score
  `i` is `z_i - LSE(z)`, which is how cross entropy is computed stably from
  logits.
- [Low precision format](/numerics/low-precision-format.md)
  A format with fewer bits than fp32: fp16 and bf16 use 16 bits (bf16 keeps the
  exponent range of fp32 with fewer significant digits), and int8 holds whole
  numbers from -128 to 127.
- [Machine epsilon](/numerics/machine-epsilon.md)
  The gap between 1 and the next larger representable number in a format
  (`2^-23`, about `1.19e-7`, for fp32); it sets the scale of relative rounding
  error.
- [Overflow and underflow](/numerics/overflow-and-underflow.md)
  Overflow: a result too large in magnitude for the format, which becomes
  infinity by default. Underflow: a result so close to zero that it rounds to
  exactly zero; just above that, below the smallest normal number, results keep
  fewer significant bits.
- [Quantization](/numerics/quantization.md)
  Storing values as low precision integers plus a scale factor `s` and sometimes
  a zero point `z`, so a stored integer `q` stands for about `s * (q - z)`; a
  coarser grid means larger rounding error.
- [Rounding error](/numerics/rounding-error.md)
  The difference between a real number and the representable value it is stored
  as.
