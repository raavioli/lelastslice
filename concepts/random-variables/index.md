# Random variables

- [Bernoulli distribution](/random-variables/bernoulli-distribution.md)
  A single trial that gives 1 with probability `p` and 0 otherwise.
- [Categorical distribution](/random-variables/categorical-distribution.md)
  A single draw from `K` labelled outcomes with probabilities `p_1` to `p_K`
  that sum to 1.
- [Conditional distribution](/random-variables/conditional-distribution.md)
  The distribution of one variable given the value of another: the joint divided
  by the marginal of the variable given.
- [Correlation](/random-variables/correlation.md)
  For variables with finite, nonzero variances: covariance divided by the
  product of the two standard deviations, a number from -1 to 1 that measures
  linear association. Independent variables with finite, nonzero variances have
  zero correlation, but zero correlation does not imply independence: if `X` is
  \-1, 0 or 1 with equal chance and `Y = X^2`, they are uncorrelated yet `X`
  fixes `Y`.
- [Covariance](/random-variables/covariance.md)
  `Cov(X, Y) = E[(X - E[X]) * (Y - E[Y])]`: positive when the two tend to sit
  above their means together, negative when one tends to be above while the
  other is below; `Cov(X, X) = Var(X)`.
- [Covariance matrix](/random-variables/covariance-matrix.md)
  For a random vector, the matrix whose entry `(i, j)` is `Cov(X_i, X_j)`; it is
  symmetric, and its diagonal holds the variances.
- [Expectation](/random-variables/expectation.md)
  The probability weighted average of a random variable's values: a sum over
  values for a discrete variable, an integral against the density for a
  continuous one.
- [Gaussian distribution](/random-variables/gaussian-distribution.md)
  The normal distribution: a bell shaped density proportional to `exp(-(x -
  mu)^2 / (2 sigma^2))`, centred at `mu` with a width set by `sigma > 0`;
  episode 4.4 shows these are its mean and standard deviation.
- [Independent random variables](/random-variables/independent-random-variables.md)
  Random variables `X` and `Y` are independent when every event about `X` is
  independent of every event about `Y`; then knowing the value of one does not
  change the distribution of the other.
- [Joint distribution](/random-variables/joint-distribution.md)
  The probabilities, or density, of every combination of values that several
  random variables take together.
- [Linearity of expectation](/random-variables/linearity-of-expectation.md)
  `E[aX + bY] = a E[X] + b E[Y]` for any random variables with finite
  expectations, whether or not they are independent.
- [Marginal distribution](/random-variables/marginal-distribution.md)
  The distribution of one variable alone, got from a joint distribution by
  summing or integrating over the others.
- [Probability density function](/random-variables/probability-density-function.md)
  For a continuous random variable, a nonnegative function whose integral over
  an interval is the probability of landing in it; it integrates to 1, and its
  values are not probabilities and can exceed 1.
- [Probability mass function](/random-variables/probability-mass-function.md)
  For a random variable with countably many values, the probability of each
  value; these probabilities sum to 1.
- [Random variable](/random-variables/random-variable.md)
  A function that assigns a number to each outcome of a random experiment.
- [Standard deviation](/random-variables/standard-deviation.md)
  The square root of the variance, in the same units as the variable.
- [Variance](/random-variables/variance.md)
  `Var(X) = E[(X - E[X])^2]`, the expected squared distance from the mean.
- [Variance of a sum](/random-variables/variance-of-a-sum.md)
  `Var(X + Y) = Var(X) + Var(Y) + 2 Cov(X, Y)`; for uncorrelated terms,
  independent ones included, variances simply add, so `n` such terms of variance
  `s^2` sum to variance `n s^2` and standard deviation `s sqrt(n)`.
