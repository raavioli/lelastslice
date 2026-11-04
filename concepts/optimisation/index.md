# Optimisation

- [Adam](/optimisation/adam.md)
  An optimiser that keeps moving averages of each parameter's gradient and
  squared gradient, corrects their bias toward zero early in training, and steps
  by the first divided by the square root of the second, giving each parameter
  its own step size.
- [Convex function](/optimisation/convex-function.md)
  A function whose graph lies on or below the straight segment joining any two
  of its points; every local minimum of a convex function is a global minimum.
- [Empirical risk](/optimisation/empirical-risk.md)
  The average loss over the training examples, used in place of the unknown
  expected loss over all the data the model will meet.
- [Exponential moving average](/optimisation/exponential-moving-average.md)
  A running average updated as `m <- beta * m + (1 - beta) * x`, so older values
  fade by a factor `beta` each step.
- [Gradient descent](/optimisation/gradient-descent.md)
  Repeatedly moving the parameters a small step against the gradient of the
  loss: `w <- w - eta * grad L(w)`.
- [Learning rate](/optimisation/learning-rate.md)
  The step size `eta` in gradient descent; too small makes progress slow, too
  large can overshoot and diverge.
- [Learning rate schedule](/optimisation/learning-rate-schedule.md)
  A plan for changing the learning rate during training, such as a short warmup
  from a small value followed by a gradual decay.
- [Local minimum](/optimisation/local-minimum.md)
  A point whose value is no higher than at any nearby point; it need not be the
  lowest value overall.
- [Loss function](/optimisation/loss-function.md)
  A function that scores how wrong a prediction is for one example; training
  minimises its average over the data.
- [Minibatch](/optimisation/minibatch.md)
  A small random subset of the training examples used to compute one update.
- [Momentum](/optimisation/momentum.md)
  Updating parameters with an exponential moving average of past gradients, so
  steps in a consistent direction build up and back and forth oscillations
  partly cancel.
- [Stochastic gradient descent](/optimisation/stochastic-gradient-descent.md)
  Gradient descent on the gradient of a minibatch's loss; with examples drawn
  uniformly this is an unbiased but noisy estimate of the full gradient, and the
  noise shrinks as the batch grows.
