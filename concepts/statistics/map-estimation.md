---
type: Concept
title: MAP estimation
description: "Maximum a posteriori estimation: choosing the parameters that maximise the posterior, that is the log likelihood plus the log prior. If the prior makes the weights independent Gaussians with mean zero and one shared variance, the log prior is, up to a constant, a negative multiple of the sum of squared weights, so MAP is maximum likelihood with an L2 penalty. Other Gaussian priors give other penalties: a nonzero mean `mu` penalises the squared distance from `mu`, and unequal variances or correlations give a weighted quadratic penalty. As in ridge regression, the intercept is usually given no prior and left unpenalised; with `b` folded into `w` as in `linear-regression`, its weight is the one left out of the sum."
trust_tier: unverified
status: current
relations:
  - { predicate: needs, object: /statistics/prior-and-posterior.md }
  - { predicate: needs, object: /statistics/maximum-likelihood-estimation.md }
  - { predicate: needs, object: /random-variables/gaussian-distribution.md }
  - { predicate: needs, object: /machine-learning/regularisation.md }
episodes:
  - { course: essential-maths, episode: "6.6", relation: teaches }
---

# MAP estimation

Placeholder: this concept has no written explanation yet. The line below is
the one line definition from the course concept list, kept so the concept
can be found; it is not the finished text.

Maximum a posteriori estimation: choosing the parameters that maximise the
posterior, that is the log likelihood plus the log prior. If the prior makes the
weights independent Gaussians with mean zero and one shared variance, the log
prior is, up to a constant, a negative multiple of the sum of squared weights,
so MAP is maximum likelihood with an L2 penalty. Other Gaussian priors give
other penalties: a nonzero mean `mu` penalises the squared distance from `mu`,
and unequal variances or correlations give a weighted quadratic penalty. As in
ridge regression, the intercept is usually given no prior and left unpenalised;
with `b` folded into `w` as in `linear-regression`, its weight is the one left
out of the sum.
