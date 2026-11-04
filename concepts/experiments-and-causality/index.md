# Experiments and causality

- [A/A test](/experiments-and-causality/a-a-test.md)
  An experiment in which both groups get the same experience, run to check that
  the system reports a significant difference only about as often as `alpha`
  predicts.
- [Average treatment effect](/experiments-and-causality/average-treatment-effect.md)
  The expected outcome with the treatment minus the expected outcome without it,
  across the population studied.
- [Multiple comparisons](/experiments-and-causality/multiple-comparisons.md)
  Running many tests raises the chance of at least one false positive;
  corrections such as Bonferroni (test each at `alpha / m`) or the Benjamini and
  Hochberg procedure (control the false discovery rate) compensate.
- [Null hypothesis](/experiments-and-causality/null-hypothesis.md)
  The default claim a test looks for evidence against, such as "the two models
  have the same accuracy".
- [P value](/experiments-and-causality/p-value.md)
  Assuming the null hypothesis is true, the probability of a result at least as
  extreme as the one observed; it is not the probability that the null is true.
- [Paired comparison](/experiments-and-causality/paired-comparison.md)
  Comparing two systems on the same items through the per item differences; when
  their scores are positively correlated, as is typical, this gives a smaller
  standard error than comparing two separate averages.
- [Peeking](/experiments-and-causality/peeking.md)
  Checking a fixed sample test repeatedly and stopping at the first significant
  result, which raises the false positive rate above `alpha`.
- [Randomisation unit](/experiments-and-causality/randomisation-unit.md)
  The entity assigned to a variant, such as a user, a session or a request;
  observations within one unit are usually correlated, so standard errors must
  be computed at the level of the unit, not of the single event.
- [Randomised controlled experiment](/experiments-and-causality/randomised-controlled-experiment.md)
  An experiment that assigns units to treatment or control at random, so the
  groups differ only by chance and by the treatment, and the difference in
  outcomes estimates the treatment's causal effect.
- [Sample ratio mismatch](/experiments-and-causality/sample-ratio-mismatch.md)
  An observed split of units between groups that differs from the designed split
  by more than chance allows, which signals a bug in assignment or logging.
- [Sample size planning](/experiments-and-causality/sample-size-planning.md)
  Choosing in advance how many units to collect so the test has the wanted power
  for the smallest effect worth detecting at the chosen significance level.
- [Significance level](/experiments-and-causality/significance-level.md)
  The threshold `alpha`, often 0.05, fixed before the test; rejecting the null
  when the p value is at most `alpha` keeps the false positive rate at most
  `alpha` when the null is true.
- [Statistical power](/experiments-and-causality/statistical-power.md)
  The probability that a test rejects the null when a specific real effect
  exists, 1 minus the type II error rate; it grows with sample size and effect
  size.
- [Type I and type II errors](/experiments-and-causality/type-i-and-type-ii-errors.md)
  A type I error rejects a true null hypothesis (a false positive); a type II
  error fails to reject a false one (a false negative).
