# Deep learning

- [Backpropagation](/deep-learning/backpropagation.md)
  Reverse mode automatic differentiation: a forward pass computes and keeps the
  intermediate values, then a backward pass applies the chain rule from the
  output back to every input, giving the whole gradient of a scalar loss at a
  small constant multiple of the forward cost.
- [Computational graph](/deep-learning/computational-graph.md)
  A directed graph without cycles whose nodes are elementary operations and
  whose edges carry intermediate values from the inputs to the output.
- [Rotary position embedding](/deep-learning/rotary-position-embedding.md)
  RoPE: rotate each pair of coordinates of a query or key by an angle
  proportional to the token's position, with a different frequency per pair, so
  their dot product depends on their contents and on the offset between
  positions, not on the absolute positions.
- [Vanishing and exploding gradients](/deep-learning/vanishing-and-exploding-gradients.md)
  Because backpropagation multiplies one local derivative per layer, a gradient
  through many layers can shrink toward zero or grow very large when those
  factors are mostly smaller or larger than 1 in size.
