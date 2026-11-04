# Statistics

- [Bootstrap](/statistics/bootstrap.md)
  Estimating a statistic's sampling distribution by recomputing the statistic on
  many resamples with replacement of the data.
- [Bootstrap percentile interval](/statistics/bootstrap-percentile-interval.md)
  A confidence interval whose ends are the `alpha/2` and `1 - alpha/2`
  percentiles of the bootstrap statistics, such as the 2.5th and 97.5th for 95
  percent; it can be unreliable for the maximum and for extreme quantiles such
  as p95 or p99 from a small sample.
- [Central limit theorem](/statistics/central-limit-theorem.md)
  For iid draws with finite nonzero variance, the sample mean, standardised by
  subtracting the expectation and dividing by the standard error, has a
  distribution that approaches the standard normal as `n` grows.
- [Confidence interval](/statistics/confidence-interval.md)
  A range computed from data by a procedure that, over repeated samples,
  contains the true value a stated fraction of the time, such as 95 percent.
- [Empirical distribution](/statistics/empirical-distribution.md)
  The distribution that puts probability `1/n` on each of the `n` observed data
  points.
- [IID sample](/statistics/iid-sample.md)
  Observations that are independent of each other and all drawn from the same
  distribution.
- [Interval for a difference](/statistics/interval-for-a-difference.md)
  For two independent estimates the standard error of their difference is
  `sqrt(SE_1^2 + SE_2^2)`; a gap is judged by the confidence interval on the
  difference, not by whether one estimate falls inside the other's interval.
- [Law of large numbers](/statistics/law-of-large-numbers.md)
  The sample mean of an iid sample with a finite expectation converges to that
  expectation as the sample size grows.
- [Likelihood](/statistics/likelihood.md)
  The probability, or density, of the observed data under a model, read as a
  function of the model's parameters.
- [MAP estimation](/statistics/map-estimation.md)
  Maximum a posteriori estimation: choosing the parameters that maximise the
  posterior, that is the log likelihood plus the log prior. If the prior makes
  the weights independent Gaussians with mean zero and one shared variance, the
  log prior is, up to a constant, a negative multiple of the sum of squared
  weights, so MAP is maximum likelihood with an L2 penalty. Other Gaussian
  priors give other penalties: a nonzero mean `mu` penalises the squared
  distance from `mu`, and unequal variances or correlations give a weighted
  quadratic penalty. As in ridge regression, the intercept is usually given no
  prior and left unpenalised; with `b` folded into `w` as in
  `linear-regression`, its weight is the one left out of the sum.
- [Maximum likelihood estimation](/statistics/maximum-likelihood-estimation.md)
  Choosing the parameters that make the observed data most probable; for
  independent examples this means maximising the sum of their log probabilities.
- [Median](/statistics/median.md)
  The middle value of the sorted data (the mean of the two middle values when
  the count is even); a few extreme values barely move it.
- [Negative log likelihood](/statistics/negative-log-likelihood.md)
  Minus the log likelihood; minimising it is maximum likelihood, and averaged
  over examples it is the cross entropy between the observed labels and the
  model's predicted distribution.
- [Normal approximation interval](/statistics/normal-approximation-interval.md)
  The estimate plus or minus `z` standard errors (`z` about 1.96 for 95
  percent), justified by the central limit theorem; for a proportion this Wald
  interval covers poorly when `n` is small or the proportion is near 0 or 1.
- [Percentile](/statistics/percentile.md)
  The `p`th percentile is a value with about `p` percent of the observations at
  or below it; the 50th percentile is the median. Tools differ in how they
  interpolate between observations.
- [Point estimate](/statistics/point-estimate.md)
  A single number computed from data to estimate an unknown quantity, such as
  accuracy on an eval set as an estimate of accuracy on all similar questions.
- [Prior and posterior](/statistics/prior-and-posterior.md)
  A prior is a distribution over a model's parameters stating what is believed
  before seeing data; by Bayes' rule the posterior, the belief after the data,
  is proportional to likelihood times prior.
- [Resampling with replacement](/statistics/resampling-with-replacement.md)
  Drawing `n` items from the `n` observed items, where every draw can pick any
  item, including ones already picked.
- [Sample mean](/statistics/sample-mean.md)
  The sum of the observations divided by how many there are.
- [Sample variance](/statistics/sample-variance.md)
  The sum of squared deviations from the sample mean divided by `n - 1`
  (sometimes by `n`); its square root is the sample standard deviation.
- [Sampling distribution](/statistics/sampling-distribution.md)
  The distribution a statistic, such as a sample mean, would have across many
  repeated samples of the same size.
- [Standard error](/statistics/standard-error.md)
  The standard deviation of a statistic's sampling distribution; for the mean of
  `n` iid draws with standard deviation `sigma` it is `sigma / sqrt(n)`.
- [Tail latency](/statistics/tail-latency.md)
  The slow end of a response time distribution, reported as high percentiles
  such as p95 or p99 rather than as the mean.
- [Wilson interval](/statistics/wilson-interval.md)
  An interval for a proportion that uses the standard error at each candidate
  value rather than at the estimate; it stays within 0 to 1, and its coverage
  stays closer to the stated level than the Wald interval's.
