# Information theory

- [Bits and nats](/information-theory/bits-and-nats.md)
  Information measured with base 2 logs is in bits and with natural logs in
  nats; one nat is about 1.443 bits.
- [Cross entropy](/information-theory/cross-entropy.md)
  `H(p, q) = -sum_i p_i log(q_i)`: the average surprisal when outcomes come from
  `p` but are scored with the model `q`; it is never less than `H(p)`.
- [Entropy](/information-theory/entropy.md)
  The expected surprisal of a distribution, `H(p) = -sum_i p_i log(p_i)`: zero
  when one outcome is certain, largest (`log K`) when all `K` outcomes are
  equally likely.
- [Forward and reverse KL](/information-theory/forward-and-reverse-kl.md)
  Minimising `KL(p, q)` over `q` pushes `q` to cover everywhere `p` has mass;
  minimising `KL(q, p)` pushes `q` away from where `p` has little mass, so it
  tends to lock onto one mode.
- [KL divergence](/information-theory/kl-divergence.md)
  `KL(p, q) = sum_i p_i log(p_i / q_i) = H(p, q) - H(p)`: the extra surprisal
  paid for using `q` when the truth is `p`; never negative, zero only when `p =
  q`, and not symmetric.
- [Perplexity](/information-theory/perplexity.md)
  The exponential of a language model's average per token cross entropy, in
  nats, on a text: the number of equally likely choices that would leave it as
  uncertain.
- [Surprisal](/information-theory/surprisal.md)
  The information in an outcome of probability `p`, `-log(p)`: a certain outcome
  carries none, rarer outcomes carry more.
