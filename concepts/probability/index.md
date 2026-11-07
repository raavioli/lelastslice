# Probability

- [Base rate](/probability/base-rate.md)
  The probability of a condition before any evidence is seen (the prior); when
  it is small, most alarms from even an accurate detector can be false.
- [Bayes rule](/probability/bayes-rule.md)
  `P(B given A) = P(A given B) * P(B) / P(A)`: it turns how likely the evidence
  is under a cause into how likely the cause is given the evidence.
- [Chain rule of probability](/probability/chain-rule-of-probability.md)
  A joint probability is the product of each variable's probability given all
  the earlier ones: `P(x_1, ..., x_n) = prod_i P(x_i given x_1, ..., x_(i-1))`.
- [Complement rule](/probability/complement-rule.md)
  The probability that an event does not happen is 1 minus the probability that
  it does.
- [Conditional probability](/probability/conditional-probability.md)
  `P(A given B) = P(A and B) / P(B)` for `P(B) > 0`: the probability of `A` once
  `B` is known to have happened.
- [Independence](/probability/independence.md)
  Events `A` and `B` are independent when `P(A and B) = P(A) * P(B)`; when
  `P(B) > 0` this means learning `B` does not change the probability of `A`.
- [Law of total probability](/probability/law-of-total-probability.md)
  If events `B_1` to `B_k` split the sample space into parts that do not
  overlap, `P(A)` is the sum over `i` of `P(A given B_i) * P(B_i)`.
- [Probability](/probability/probability.md)
  A rule giving each event a number from 0 to 1, with the whole sample space at
  1, and events that cannot happen together adding up.
- [Sample space and event](/probability/sample-space-and-event.md)
  The sample space is the set of all possible outcomes of a random experiment;
  an event is a set of outcomes.
