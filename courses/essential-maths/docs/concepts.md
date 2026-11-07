# Essential Maths and Stats: concepts

Every concept the Math Kitchen teaches, one row each, to seed the knowledge
graph. The companion plan is [outline.md](outline.md).

- **id:** stable, kebab case; never renamed once an episode cites it.
- **Episode:** the episode that teaches it, numbered as in the outline.
- **Definition:** one line, in our own words.
- **Needs:** the concept ids it builds on; a dash means none.

Formulas are plain ASCII: `sum_i` is a sum over `i`, `prod_i` a product,
`x_i` the `i`th entry, `P(A given B)` a conditional probability, and
`KL(p, q) = sum_i p_i log(p_i / q_i)`, an average taken under `p`, read as
the cost of using `q` when outcomes come from `p`.

## Acyclicity check

Checked on 2026-11-04, after the review fixes, with a short Python script
run over the tables below (not stored in the repo). It parsed 158 rows, the
same count as the table rows in the file, and found 286 prerequisite links.
It then checked:

1. every id is unique, and every prerequisite is an id in this file;
2. no prerequisite belongs to a later episode than the concept needing it,
   so the course order is a valid learning order;
3. no cycles, by Kahn's algorithm: repeatedly remove concepts with no
   remaining prerequisites; every one of the 158 was removed, so none sits
   on a cycle.

All three passed. Negative controls, run on altered copies held in memory:
making `function` need `log-of-product` (a real cycle across seasons) left
121 concepts stuck; making `dot-product` also need `vector-norm` (a cycle
inside one episode, which check 2 cannot see) left 29 stuck; and an unknown
id was reported as unknown. A second script confirmed that every episode's
concept and prerequisite lists in outline.md match this file, and it flagged
a concept deliberately dropped from episode 4.5.

On 2026-11-07 `precision` (7.7) gained two prerequisites from season 4,
`conditional-probability` and `base-rate`, which makes 288 links. Both sit
in earlier episodes, and the seed test's cycle check still passes.

## Season 1: The Pantry Scales

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `function` | 1.1 | A rule that gives exactly one output for each allowed input. | - |
| `function-composition` | 1.1 | Feeding one function's output into another, `f(g(x))`; a deep network is a long composition of layers. | `function` |
| `summation-notation` | 1.1 | `sum_{i=1..n} a_i` is shorthand for `a_1 + a_2 + ... + a_n`. | - |
| `product-notation` | 1.1 | `prod_{i=1..n} a_i` is shorthand for `a_1 * a_2 * ... * a_n`. | - |
| `exponential-function` | 1.1 | `exp(x) = e^x` with `e` about 2.718; it is positive for every real `x`, and `exp(a + b) = exp(a) * exp(b)`. | `function` |
| `logarithm` | 1.1 | The inverse of the exponential: `ln(y)` is the `x` with `e^x = y`, defined only for `y > 0`; logs in other bases differ by a constant factor. | `exponential-function` |
| `log-of-product` | 1.1 | `log(a * b) = log(a) + log(b)`, so the log of a long product of small numbers is a sum of moderate negative numbers. | `logarithm`, `product-notation`, `summation-notation` |
| `floating-point-number` | 1.2 | A number stored as a sign, a fixed count of significant binary digits and a power of two, so the gap between neighbouring representable values grows with their size. | - |
| `rounding-error` | 1.2 | The difference between a real number and the representable value it is stored as. | `floating-point-number` |
| `machine-epsilon` | 1.2 | The gap between 1 and the next larger representable number in a format (`2^-23`, about `1.19e-7`, for fp32); it sets the scale of relative rounding error. | `rounding-error` |
| `overflow-and-underflow` | 1.2 | Overflow: a result too large in magnitude for the format, which becomes infinity by default. Underflow: a result so close to zero that it rounds to exactly zero; just above that, below the smallest normal number, results keep fewer significant bits. | `floating-point-number` |
| `low-precision-format` | 1.2 | A format with fewer bits than fp32: fp16 and bf16 use 16 bits (bf16 keeps the exponent range of fp32 with fewer significant digits), and int8 holds whole numbers from -128 to 127. | `floating-point-number`, `machine-epsilon` |
| `quantization` | 1.2 | Storing values as low precision integers plus a scale factor `s` and sometimes a zero point `z`, so a stored integer `q` stands for about `s * (q - z)`; a coarser grid means larger rounding error. | `rounding-error`, `low-precision-format` |

## Season 2: The Prep Table

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `vector` | 2.1 | An ordered list of `n` numbers, read as a point or an arrow in `n` dimensional space. | - |
| `linear-combination` | 2.1 | A sum of vectors each multiplied by a number, such as `2u + 3v`. | `vector` |
| `dot-product` | 2.1 | For two vectors of the same length, the sum of the products of matching entries: `sum_i u_i * v_i`. | `vector`, `summation-notation` |
| `vector-norm` | 2.1 | The length of a vector; the usual (Euclidean) norm is `sqrt(v . v)`. | `dot-product` |
| `unit-vector` | 2.1 | A vector of norm 1; dividing a nonzero vector by its norm gives the unit vector pointing the same way. | `vector-norm` |
| `sine-and-cosine` | 2.1 | For an angle `t`, `(cos t, sin t)` is the point on the circle of radius 1 reached by turning `t` from the positive x axis. | - |
| `cosine-similarity` | 2.1 | The dot product of two nonzero vectors divided by the product of their norms: the cosine of the angle between them, from -1 (opposite) through 0 (at right angles) to 1 (same direction). | `dot-product`, `vector-norm`, `sine-and-cosine` |
| `matrix` | 2.2 | A rectangular grid of numbers with `m` rows and `n` columns, called an `m` by `n` matrix. | `vector` |
| `matrix-vector-product` | 2.2 | An `m` by `n` matrix times a vector of length `n` gives the vector of length `m` whose entries are the dot products of each row with the vector. | `matrix`, `dot-product` |
| `linear-map` | 2.2 | A function between vector spaces that keeps sums and scalings, `f(a u + b v) = a f(u) + b f(v)`; every linear map from `R^n` to `R^m` is multiplication by an `m` by `n` matrix. | `function`, `linear-combination`, `matrix-vector-product` |
| `matrix-multiplication` | 2.2 | `AB` is defined when `A` has as many columns as `B` has rows; entry `(i, j)` is the dot product of row `i` of `A` with column `j` of `B`, and the product applies `B` first, then `A`. | `matrix-vector-product`, `function-composition` |
| `transpose` | 2.2 | The matrix `A^T` whose rows are the columns of `A`. | `matrix` |
| `tensor` | 2.2 | In machine learning, an array of numbers with any number of axes: a vector has one, a matrix two, a batch of matrices three. | `matrix` |
| `orthogonal-vectors` | 2.3 | Two vectors whose dot product is zero, meaning they are at right angles. | `dot-product` |
| `orthogonal-matrix` | 2.3 | A square matrix whose columns are unit vectors at right angles to each other, so `Q^T Q = I`; multiplying by it preserves lengths and dot products. | `orthogonal-vectors`, `unit-vector`, `matrix-multiplication`, `transpose` |
| `rotation-matrix` | 2.3 | The 2 by 2 orthogonal matrix with rows `(cos t, -sin t)` and `(sin t, cos t)`, which turns a vector by angle `t`; turning by `a` and then by `b` turns by `a + b`. | `orthogonal-matrix`, `sine-and-cosine` |
| `rotary-position-embedding` | 2.3 | RoPE: rotate each pair of coordinates of a query or key by an angle proportional to the token's position, with a different frequency per pair, so their dot product depends on their contents and on the offset between positions, not on the absolute positions. | `rotation-matrix`, `dot-product` |
| `linear-independence` | 2.4 | Vectors are linearly independent when none of them is a linear combination of the others. | `linear-combination` |
| `matrix-rank` | 2.4 | The largest number of linearly independent columns of a matrix, which always equals the largest number of linearly independent rows. | `matrix`, `linear-independence` |
| `low-rank-factorisation` | 2.4 | Writing an `m` by `n` matrix of rank at most `r` as an `m` by `r` matrix times an `r` by `n` matrix, which stores `r(m + n)` numbers instead of `mn`. | `matrix-rank`, `matrix-multiplication` |
| `eigenvector` | 2.5 | A nonzero vector `v` that a square matrix `A` only scales, `Av = lambda v`; its eigenvalue `lambda` may stretch, shrink, flip or zero it. A rotation of the plane by any angle other than 0 or 180 degrees has no real eigenvectors. | `matrix-vector-product`, `rotation-matrix` |
| `singular-value-decomposition` | 2.5 | Every matrix factors as `A = U S V^T` with `U` and `V` orthogonal (each a rotation, possibly combined with a reflection) and `S` diagonal, holding the nonnegative singular values in decreasing order; the nonzero eigenvalues of `A^T A` are the squares of the nonzero singular values. | `orthogonal-matrix`, `matrix-multiplication`, `transpose`, `eigenvector` |
| `truncated-svd` | 2.5 | Keeping only the `r` largest singular values and their singular vectors; by the theorem of Eckart and Young this gives a matrix of rank at most `r` as close to the original, by sum of squared entry differences, as any such matrix can be; it is the only closest one when the `r`th singular value is strictly larger than the next. | `singular-value-decomposition`, `low-rank-factorisation` |
| `principal-component-analysis` | 2.5 | PCA: with one example per row, subtract each feature's average from the data (centring), then take the top right singular vectors of the centred data matrix (with one example per column they would be the left singular vectors); they are the directions along which the data vary most, and projecting onto the top `r` gives a best approximation of rank at most `r` of the centred data in squared error. | `singular-value-decomposition`, `truncated-svd` |

## Season 3: The Taste Adjustments

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `limit` | 3.1 | The value `f(x)` approaches as `x` gets arbitrarily close to a point, whether or not `f` is defined at that point. | `function` |
| `derivative` | 3.1 | `f'(x)`, the limit of `(f(x + h) - f(x)) / h` as `h` goes to 0: the instantaneous rate of change of `f`, the slope of its graph at `x`. | `limit` |
| `differentiation-rules` | 3.1 | The rules that build derivatives from parts: sums term by term, the product rule, `d/dx x^n = n x^(n-1)`, `d/dx e^x = e^x` and `d/dx ln(x) = 1/x`. | `derivative`, `exponential-function`, `logarithm` |
| `linear-approximation` | 3.1 | Near a point a differentiable function is close to its tangent line: `f(x + h)` is about `f(x) + f'(x) h` for small `h`. | `derivative` |
| `partial-derivative` | 3.2 | The derivative of a function of several variables with respect to one of them, holding the others fixed. | `derivative` |
| `gradient` | 3.2 | The vector of all partial derivatives of a function with a single number as output; it points in the direction of steepest increase, and its norm is the rate of increase in that direction. | `partial-derivative`, `vector`, `vector-norm` |
| `chain-rule` | 3.3 | The derivative of `f(g(x))` is `f'(g(x)) * g'(x)`: along a chain of functions, rates of change multiply. | `derivative`, `function-composition` |
| `jacobian` | 3.3 | For a function from `R^n` to `R^m`, the `m` by `n` matrix of partial derivatives of each output with respect to each input; for such functions the chain rule multiplies Jacobians. | `partial-derivative`, `matrix`, `matrix-multiplication`, `chain-rule` |
| `computational-graph` | 3.3 | A directed graph without cycles whose nodes are elementary operations and whose edges carry intermediate values from the inputs to the output. | `function-composition` |
| `backpropagation` | 3.3 | Reverse mode automatic differentiation: a forward pass computes and keeps the intermediate values, then a backward pass applies the chain rule from the output back to every input, giving the whole gradient of a scalar loss at a small constant multiple of the forward cost. | `chain-rule`, `jacobian`, `computational-graph`, `gradient` |
| `vanishing-and-exploding-gradients` | 3.3 | Because backpropagation multiplies one local derivative per layer, a gradient through many layers can shrink toward zero or grow very large when those factors are mostly smaller or larger than 1 in size. | `backpropagation` |

## Season 4: The Order Wheel

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `sample-space-and-event` | 4.1 | The sample space is the set of all possible outcomes of a random experiment; an event is a set of outcomes. | - |
| `probability` | 4.1 | A rule giving each event a number from 0 to 1, with the whole sample space at 1, and events that cannot happen together adding up. | `sample-space-and-event`, `function` |
| `complement-rule` | 4.1 | The probability that an event does not happen is 1 minus the probability that it does. | `probability` |
| `conditional-probability` | 4.1 | `P(A given B) = P(A and B) / P(B)` for `P(B) > 0`: the probability of `A` once `B` is known to have happened. | `probability` |
| `independence` | 4.1 | Events `A` and `B` are independent when `P(A and B) = P(A) * P(B)`; when `P(B) > 0` this means learning `B` does not change the probability of `A`. | `conditional-probability` |
| `law-of-total-probability` | 4.2 | If events `B_1` to `B_k` split the sample space into parts that do not overlap, `P(A)` is the sum over `i` of `P(A given B_i) * P(B_i)`. | `conditional-probability`, `summation-notation` |
| `bayes-rule` | 4.2 | `P(B given A) = P(A given B) * P(B) / P(A)`: it turns how likely the evidence is under a cause into how likely the cause is given the evidence. | `conditional-probability`, `law-of-total-probability` |
| `base-rate` | 4.2 | The probability of a condition before any evidence is seen (the prior); when it is small, most alarms from even an accurate detector can be false. | `bayes-rule` |
| `random-variable` | 4.3 | A function that assigns a number to each outcome of a random experiment. | `probability`, `function` |
| `probability-mass-function` | 4.3 | For a random variable with countably many values, the probability of each value; these probabilities sum to 1. | `random-variable` |
| `integral` | 4.3 | The definite integral of `f` from `a` to `b`: the signed area between its graph and the x axis, defined as the limit of sums of thin rectangles. | `limit`, `summation-notation`, `function` |
| `probability-density-function` | 4.3 | For a continuous random variable, a nonnegative function whose integral over an interval is the probability of landing in it; it integrates to 1, and its values are not probabilities and can exceed 1. | `random-variable`, `integral` |
| `bernoulli-distribution` | 4.3 | A single trial that gives 1 with probability `p` and 0 otherwise. | `probability-mass-function` |
| `categorical-distribution` | 4.3 | A single draw from `K` labelled outcomes with probabilities `p_1` to `p_K` that sum to 1. | `probability-mass-function` |
| `gaussian-distribution` | 4.3 | The normal distribution: a bell shaped density proportional to `exp(-(x - mu)^2 / (2 sigma^2))`, centred at `mu` with a width set by `sigma > 0`; episode 4.4 shows these are its mean and standard deviation. | `probability-density-function`, `exponential-function` |
| `expectation` | 4.4 | The probability weighted average of a random variable's values: a sum over values for a discrete variable, an integral against the density for a continuous one. | `random-variable`, `probability-mass-function`, `probability-density-function` |
| `linearity-of-expectation` | 4.4 | `E[aX + bY] = a E[X] + b E[Y]` for any random variables with finite expectations, whether or not they are independent. | `expectation` |
| `variance` | 4.4 | `Var(X) = E[(X - E[X])^2]`, the expected squared distance from the mean. | `expectation` |
| `standard-deviation` | 4.4 | The square root of the variance, in the same units as the variable. | `variance` |
| `independent-random-variables` | 4.4 | Random variables `X` and `Y` are independent when every event about `X` is independent of every event about `Y`; then knowing the value of one does not change the distribution of the other. | `independence`, `random-variable` |
| `covariance` | 4.4 | `Cov(X, Y) = E[(X - E[X]) * (Y - E[Y])]`: positive when the two tend to sit above their means together, negative when one tends to be above while the other is below; `Cov(X, X) = Var(X)`. | `expectation`, `variance` |
| `correlation` | 4.4 | For variables with finite, nonzero variances: covariance divided by the product of the two standard deviations, a number from -1 to 1 that measures linear association. Independent variables with finite, nonzero variances have zero correlation, but zero correlation does not imply independence: if `X` is -1, 0 or 1 with equal chance and `Y = X^2`, they are uncorrelated yet `X` fixes `Y`. | `covariance`, `standard-deviation`, `independent-random-variables` |
| `variance-of-a-sum` | 4.4 | `Var(X + Y) = Var(X) + Var(Y) + 2 Cov(X, Y)`; for uncorrelated terms, independent ones included, variances simply add, so `n` such terms of variance `s^2` sum to variance `n s^2` and standard deviation `s sqrt(n)`. | `variance`, `covariance`, `independent-random-variables` |
| `joint-distribution` | 4.5 | The probabilities, or density, of every combination of values that several random variables take together. | `random-variable` |
| `marginal-distribution` | 4.5 | The distribution of one variable alone, got from a joint distribution by summing or integrating over the others. | `joint-distribution`, `summation-notation`, `integral` |
| `conditional-distribution` | 4.5 | The distribution of one variable given the value of another: the joint divided by the marginal of the variable given. | `joint-distribution`, `marginal-distribution`, `conditional-probability` |
| `chain-rule-of-probability` | 4.5 | A joint probability is the product of each variable's probability given all the earlier ones: `P(x_1, ..., x_n) = prod_i P(x_i given x_1, ..., x_(i-1))`. | `conditional-distribution`, `product-notation` |
| `autoregressive-model` | 4.5 | A model of a sequence that gives a distribution for each element given the elements before it; by the chain rule of probability this defines a probability for the whole sequence. | `chain-rule-of-probability`, `categorical-distribution` |
| `covariance-matrix` | 4.5 | For a random vector, the matrix whose entry `(i, j)` is `Cov(X_i, X_j)`; it is symmetric, and its diagonal holds the variances. | `covariance`, `matrix`, `vector`, `random-variable` |
| `logit` | 4.6 | In deep learning usage, the raw score a model gives each possible class or token before the scores are turned into probabilities. | `vector` |
| `softmax` | 4.6 | Turns scores `z` into probabilities `exp(z_i) / sum_j exp(z_j)`: all positive, summing to 1, in the same order as the scores; adding one constant to every score changes nothing. | `exponential-function`, `logit`, `categorical-distribution`, `summation-notation` |
| `softmax-temperature` | 4.6 | Dividing the scores by `T` before softmax. Lowering `T` a little grows exactly the tokens whose scores are above the current probability weighted average score, so the favourite grows and the long tail shrinks; raising it flattens toward uniform; as `T` approaches 0 all the probability goes to the top scoring token, shared equally if several tie. | `softmax` |
| `log-sum-exp` | 4.6 | `LSE(z) = log(sum_j exp(z_j))`, computed as `m + log(sum_j exp(z_j - m))` with `m` the largest score so no exponential overflows; the log softmax of score `i` is `z_i - LSE(z)`, which is how cross entropy is computed stably from logits. | `logarithm`, `exponential-function`, `softmax`, `overflow-and-underflow` |
| `greedy-decoding` | 4.6 | Generating by always choosing the single most probable next token. | `autoregressive-model` |
| `top-k-sampling` | 4.6 | Sampling the next token only from the `k` most probable tokens, after rescaling their probabilities to sum to 1. | `categorical-distribution`, `autoregressive-model` |
| `top-p-sampling` | 4.6 | Nucleus sampling: sampling from the smallest set of most probable tokens whose probabilities add up to at least `p`, after rescaling them to sum to 1. | `categorical-distribution`, `autoregressive-model` |

## Season 5: The Surprise Meter

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `surprisal` | 5.1 | The information in an outcome of probability `p`, `-log(p)`: a certain outcome carries none, rarer outcomes carry more. | `logarithm`, `probability` |
| `entropy` | 5.1 | The expected surprisal of a distribution, `H(p) = -sum_i p_i log(p_i)`: zero when one outcome is certain, largest (`log K`) when all `K` outcomes are equally likely. | `surprisal`, `expectation` |
| `bits-and-nats` | 5.1 | Information measured with base 2 logs is in bits and with natural logs in nats; one nat is about 1.443 bits. | `logarithm` |
| `cross-entropy` | 5.2 | `H(p, q) = -sum_i p_i log(q_i)`: the average surprisal when outcomes come from `p` but are scored with the model `q`; it is never less than `H(p)`. | `entropy` |
| `perplexity` | 5.2 | The exponential of a language model's average per token cross entropy, in nats, on a text: the number of equally likely choices that would leave it as uncertain. | `cross-entropy`, `exponential-function`, `autoregressive-model` |
| `kl-divergence` | 5.3 | `KL(p, q) = sum_i p_i log(p_i / q_i) = H(p, q) - H(p)`: the extra surprisal paid for using `q` when the truth is `p`; never negative, zero only when `p = q`, and not symmetric. | `cross-entropy`, `entropy` |
| `forward-and-reverse-kl` | 5.3 | Minimising `KL(p, q)` over `q` pushes `q` to cover everywhere `p` has mass; minimising `KL(q, p)` pushes `q` away from where `p` has little mass, so it tends to lock onto one mode. | `kl-divergence` |

## Season 6: The Recipe Tuning

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `loss-function` | 6.1 | A function that scores how wrong a prediction is for one example; training minimises its average over the data. | `function` |
| `mean-squared-error` | 6.1 | The average of the squared differences between predictions and targets. | `loss-function`, `summation-notation` |
| `linear-regression` | 6.1 | Predicting a number as a weighted sum of input features plus a constant: `y_hat = w . x + b`. Writing `b` as one more weight on a feature that is always 1 folds it into `w`. | `dot-product` |
| `least-squares` | 6.1 | Choosing linear regression weights that minimise mean squared error. With the intercept `b` folded into `w` by giving the data matrix `X` a column of ones, setting the gradient to zero gives the normal equations `X^T X w = X^T y`, which have one solution when the columns of `X` are linearly independent. | `linear-regression`, `mean-squared-error`, `gradient`, `matrix-multiplication`, `transpose`, `matrix-rank` |
| `likelihood` | 6.2 | The probability, or density, of the observed data under a model, read as a function of the model's parameters. | `probability-mass-function`, `probability-density-function`, `function` |
| `maximum-likelihood-estimation` | 6.2 | Choosing the parameters that make the observed data most probable; for independent examples this means maximising the sum of their log probabilities. | `likelihood`, `log-of-product`, `independent-random-variables` |
| `negative-log-likelihood` | 6.2 | Minus the log likelihood; minimising it is maximum likelihood, and averaged over examples it is the cross entropy between the observed labels and the model's predicted distribution. | `maximum-likelihood-estimation`, `cross-entropy` |
| `sigmoid-function` | 6.2 | `sigma(z) = 1 / (1 + e^(-z))`, which maps any real number into the open interval from 0 to 1; its derivative is `sigma(z) * (1 - sigma(z))`. | `exponential-function`, `derivative` |
| `logistic-regression` | 6.2 | Predicting the probability of a yes as the sigmoid of a weighted sum of features plus a constant. | `sigmoid-function`, `linear-regression`, `bernoulli-distribution` |
| `binary-cross-entropy` | 6.2 | Log loss, `-(y log(p) + (1 - y) log(1 - p))` for a label `y` of 0 or 1 and predicted probability `p`: the negative log likelihood of a Bernoulli label. | `negative-log-likelihood`, `bernoulli-distribution` |
| `gradient-descent` | 6.3 | Repeatedly moving the parameters a small step against the gradient of the loss: `w <- w - eta * grad L(w)`. | `gradient`, `loss-function` |
| `learning-rate` | 6.3 | The step size `eta` in gradient descent; too small makes progress slow, too large can overshoot and diverge. | `gradient-descent` |
| `local-minimum` | 6.3 | A point whose value is no higher than at any nearby point; it need not be the lowest value overall. | `function` |
| `convex-function` | 6.3 | A function whose graph lies on or below the straight segment joining any two of its points; every local minimum of a convex function is a global minimum. | `function`, `local-minimum` |
| `empirical-risk` | 6.4 | The average loss over the training examples, used in place of the unknown expected loss over all the data the model will meet. | `loss-function`, `expectation` |
| `minibatch` | 6.4 | A small random subset of the training examples used to compute one update. | `empirical-risk` |
| `stochastic-gradient-descent` | 6.4 | Gradient descent on the gradient of a minibatch's loss; with examples drawn uniformly this is an unbiased but noisy estimate of the full gradient, and the noise shrinks as the batch grows. | `gradient-descent`, `minibatch`, `expectation`, `variance-of-a-sum` |
| `exponential-moving-average` | 6.5 | A running average updated as `m <- beta * m + (1 - beta) * x`, so older values fade by a factor `beta` each step. | - |
| `momentum` | 6.5 | Updating parameters with an exponential moving average of past gradients, so steps in a consistent direction build up and back and forth oscillations partly cancel. | `gradient-descent`, `exponential-moving-average` |
| `adam` | 6.5 | An optimiser that keeps moving averages of each parameter's gradient and squared gradient, corrects their bias toward zero early in training, and steps by the first divided by the square root of the second, giving each parameter its own step size. | `momentum`, `exponential-moving-average`, `learning-rate` |
| `learning-rate-schedule` | 6.5 | A plan for changing the learning rate during training, such as a short warmup from a small value followed by a gradual decay. | `learning-rate` |
| `generalisation` | 6.6 | How well a model performs on new examples from the same source that it was not trained on. | `empirical-risk` |
| `overfitting` | 6.6 | Fitting the training data so closely, noise included, that training error is low but error on new data is high; underfitting is a model too simple to fit even the training data. | `generalisation` |
| `train-validation-test-split` | 6.6 | Dividing labelled data into a training set that fits the parameters, a validation set that chooses settings and when to stop, and a test set held back for one final estimate of performance on new data. | `generalisation` |
| `bias-variance-tradeoff` | 6.6 | For squared loss, the expected error on a new point splits into squared bias, variance across training sets, and irreducible noise; more flexible models tend to lower bias and raise variance. | `variance`, `expectation`, `mean-squared-error`, `overfitting` |
| `regularisation` | 6.6 | Any change that limits how closely a model can fit its training data, such as a penalty on large weights or stopping training early, to reduce overfitting. | `overfitting`, `loss-function` |
| `prior-and-posterior` | 6.6 | A prior is a distribution over a model's parameters stating what is believed before seeing data; by Bayes' rule the posterior, the belief after the data, is proportional to likelihood times prior. | `bayes-rule`, `likelihood` |
| `map-estimation` | 6.6 | Maximum a posteriori estimation: choosing the parameters that maximise the posterior, that is the log likelihood plus the log prior. If the prior makes the weights independent Gaussians with mean zero and one shared variance, the log prior is, up to a constant, a negative multiple of the sum of squared weights, so MAP is maximum likelihood with an L2 penalty. Other Gaussian priors give other penalties: a nonzero mean `mu` penalises the squared distance from `mu`, and unequal variances or correlations give a weighted quadratic penalty. As in ridge regression, the intercept is usually given no prior and left unpenalised; with `b` folded into `w` as in `linear-regression`, its weight is the one left out of the sum. | `prior-and-posterior`, `maximum-likelihood-estimation`, `gaussian-distribution`, `regularisation` |

## Season 7: The Tasting Panel

| id | Episode | Definition | Needs |
| --- | --- | --- | --- |
| `sample-mean` | 7.1 | The sum of the observations divided by how many there are. | `summation-notation` |
| `median` | 7.1 | The middle value of the sorted data (the mean of the two middle values when the count is even); a few extreme values barely move it. | - |
| `sample-variance` | 7.1 | The sum of squared deviations from the sample mean divided by `n - 1` (sometimes by `n`); its square root is the sample standard deviation. | `sample-mean`, `variance` |
| `percentile` | 7.1 | The `p`th percentile is a value with about `p` percent of the observations at or below it; the 50th percentile is the median. Tools differ in how they interpolate between observations. | `median` |
| `tail-latency` | 7.1 | The slow end of a response time distribution, reported as high percentiles such as p95 or p99 rather than as the mean. | `percentile` |
| `iid-sample` | 7.2 | Observations that are independent of each other and all drawn from the same distribution. | `independent-random-variables`, `random-variable` |
| `sampling-distribution` | 7.2 | The distribution a statistic, such as a sample mean, would have across many repeated samples of the same size. | `iid-sample`, `sample-mean` |
| `law-of-large-numbers` | 7.2 | The sample mean of an iid sample with a finite expectation converges to that expectation as the sample size grows. | `iid-sample`, `sample-mean`, `expectation` |
| `standard-error` | 7.2 | The standard deviation of a statistic's sampling distribution; for the mean of `n` iid draws with standard deviation `sigma` it is `sigma / sqrt(n)`. | `sampling-distribution`, `standard-deviation`, `variance-of-a-sum` |
| `central-limit-theorem` | 7.2 | For iid draws with finite nonzero variance, the sample mean, standardised by subtracting the expectation and dividing by the standard error, has a distribution that approaches the standard normal as `n` grows. | `sampling-distribution`, `standard-error`, `gaussian-distribution` |
| `point-estimate` | 7.3 | A single number computed from data to estimate an unknown quantity, such as accuracy on an eval set as an estimate of accuracy on all similar questions. | `sample-mean` |
| `confidence-interval` | 7.3 | A range computed from data by a procedure that, over repeated samples, contains the true value a stated fraction of the time, such as 95 percent. | `point-estimate`, `sampling-distribution` |
| `normal-approximation-interval` | 7.3 | The estimate plus or minus `z` standard errors (`z` about 1.96 for 95 percent), justified by the central limit theorem; for a proportion this Wald interval covers poorly when `n` is small or the proportion is near 0 or 1. | `confidence-interval`, `standard-error`, `central-limit-theorem` |
| `wilson-interval` | 7.3 | An interval for a proportion that uses the standard error at each candidate value rather than at the estimate; it stays within 0 to 1, and its coverage stays closer to the stated level than the Wald interval's. | `normal-approximation-interval` |
| `interval-for-a-difference` | 7.3 | For two independent estimates the standard error of their difference is `sqrt(SE_1^2 + SE_2^2)`; a gap is judged by the confidence interval on the difference, not by whether one estimate falls inside the other's interval. | `confidence-interval`, `standard-error`, `variance-of-a-sum`, `normal-approximation-interval` |
| `empirical-distribution` | 7.4 | The distribution that puts probability `1/n` on each of the `n` observed data points. | `probability-mass-function` |
| `resampling-with-replacement` | 7.4 | Drawing `n` items from the `n` observed items, where every draw can pick any item, including ones already picked. | `empirical-distribution` |
| `bootstrap` | 7.4 | Estimating a statistic's sampling distribution by recomputing the statistic on many resamples with replacement of the data. | `resampling-with-replacement`, `sampling-distribution` |
| `bootstrap-percentile-interval` | 7.4 | A confidence interval whose ends are the `alpha/2` and `1 - alpha/2` percentiles of the bootstrap statistics, such as the 2.5th and 97.5th for 95 percent; it can be unreliable for the maximum and for extreme quantiles such as p95 or p99 from a small sample. | `bootstrap`, `percentile`, `confidence-interval` |
| `null-hypothesis` | 7.5 | The default claim a test looks for evidence against, such as "the two models have the same accuracy". | `probability` |
| `p-value` | 7.5 | Assuming the null hypothesis is true, the probability of a result at least as extreme as the one observed; it is not the probability that the null is true. | `null-hypothesis`, `sampling-distribution` |
| `significance-level` | 7.5 | The threshold `alpha`, often 0.05, fixed before the test; rejecting the null when the p value is at most `alpha` keeps the false positive rate at most `alpha` when the null is true. | `p-value` |
| `type-i-and-type-ii-errors` | 7.5 | A type I error rejects a true null hypothesis (a false positive); a type II error fails to reject a false one (a false negative). | `null-hypothesis` |
| `statistical-power` | 7.5 | The probability that a test rejects the null when a specific real effect exists, 1 minus the type II error rate; it grows with sample size and effect size. | `type-i-and-type-ii-errors`, `significance-level` |
| `paired-comparison` | 7.5 | Comparing two systems on the same items through the per item differences; when their scores are positively correlated, as is typical, this gives a smaller standard error than comparing two separate averages. | `standard-error`, `null-hypothesis`, `correlation` |
| `multiple-comparisons` | 7.5 | Running many tests raises the chance of at least one false positive; corrections such as Bonferroni (test each at `alpha / m`) or the Benjamini and Hochberg procedure (control the false discovery rate) compensate. | `significance-level`, `type-i-and-type-ii-errors` |
| `randomised-controlled-experiment` | 7.6 | An experiment that assigns units to treatment or control at random, so the groups differ only by chance and by the treatment, and the difference in outcomes estimates the treatment's causal effect. | `probability`, `expectation` |
| `average-treatment-effect` | 7.6 | The expected outcome with the treatment minus the expected outcome without it, across the population studied. | `randomised-controlled-experiment`, `expectation` |
| `randomisation-unit` | 7.6 | The entity assigned to a variant, such as a user, a session or a request; observations within one unit are usually correlated, so standard errors must be computed at the level of the unit, not of the single event. | `randomised-controlled-experiment`, `iid-sample`, `correlation` |
| `sample-size-planning` | 7.6 | Choosing in advance how many units to collect so the test has the wanted power for the smallest effect worth detecting at the chosen significance level. | `statistical-power`, `significance-level` |
| `peeking` | 7.6 | Checking a fixed sample test repeatedly and stopping at the first significant result, which raises the false positive rate above `alpha`. | `significance-level`, `p-value` |
| `a-a-test` | 7.6 | An experiment in which both groups get the same experience, run to check that the system reports a significant difference only about as often as `alpha` predicts. | `randomised-controlled-experiment`, `significance-level` |
| `sample-ratio-mismatch` | 7.6 | An observed split of units between groups that differs from the designed split by more than chance allows, which signals a bug in assignment or logging. | `randomised-controlled-experiment`, `p-value` |
| `confusion-matrix` | 7.7 | A table counting a classifier's predictions against the truth: true positives, false positives, false negatives and true negatives. | - |
| `precision` | 7.7 | Of the items flagged positive, the fraction that are truly positive: `TP / (TP + FP)`. | `confusion-matrix`, `conditional-probability`, `base-rate` |
| `recall` | 7.7 | Of the truly positive items, the fraction flagged: `TP / (TP + FN)`. | `confusion-matrix` |
| `f1-score` | 7.7 | The harmonic mean of precision and recall: `2PR / (P + R)`. | `precision`, `recall` |
| `decision-threshold` | 7.7 | The score above which an item is flagged positive; raising it never raises recall and usually raises precision. | `precision`, `recall` |
| `recall-at-k` | 7.7 | In retrieval, the fraction of all relevant items that appear in the top `k` results; some tools instead report whether any relevant item appears there. | `recall` |
