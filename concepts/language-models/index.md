# Language models

- [Autoregressive model](/language-models/autoregressive-model.md)
  A model of a sequence that gives a distribution for each element given the
  elements before it; by the chain rule of probability this defines a
  probability for the whole sequence.
- [Greedy decoding](/language-models/greedy-decoding.md)
  Generating by always choosing the single most probable next token.
- [Logit](/language-models/logit.md)
  In deep learning usage, the raw score a model gives each possible class or
  token before the scores are turned into probabilities.
- [Softmax](/language-models/softmax.md)
  Turns scores `z` into probabilities `exp(z_i) / sum_j exp(z_j)`: all positive,
  summing to 1, in the same order as the scores; adding one constant to every
  score changes nothing.
- [Softmax temperature](/language-models/softmax-temperature.md)
  Dividing the scores by `T` before softmax. Lowering `T` a little grows exactly
  the tokens whose scores are above the current probability weighted average
  score, so the favourite grows and the long tail shrinks; raising it flattens
  toward uniform; as `T` approaches 0 all the probability goes to the top
  scoring token, shared equally if several tie.
- [Top-k sampling](/language-models/top-k-sampling.md)
  Sampling the next token only from the `k` most probable tokens, after
  rescaling their probabilities to sum to 1.
- [Top-p sampling](/language-models/top-p-sampling.md)
  Nucleus sampling: sampling from the smallest set of most probable tokens whose
  probabilities add up to at least `p`, after rescaling them to sum to 1.
