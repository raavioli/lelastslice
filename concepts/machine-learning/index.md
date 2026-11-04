# Machine learning

- [Bias variance tradeoff](/machine-learning/bias-variance-tradeoff.md)
  For squared loss, the expected error on a new point splits into squared bias,
  variance across training sets, and irreducible noise; more flexible models
  tend to lower bias and raise variance.
- [Binary cross entropy](/machine-learning/binary-cross-entropy.md)
  Log loss, `-(y log(p) + (1 - y) log(1 - p))` for a label `y` of 0 or 1 and
  predicted probability `p`: the negative log likelihood of a Bernoulli label.
- [Generalisation](/machine-learning/generalisation.md)
  How well a model performs on new examples from the same source that it was not
  trained on.
- [Least squares](/machine-learning/least-squares.md)
  Choosing linear regression weights that minimise mean squared error. With the
  intercept `b` folded into `w` by giving the data matrix `X` a column of ones,
  setting the gradient to zero gives the normal equations `X^T X w = X^T y`,
  which have one solution when the columns of `X` are linearly independent.
- [Linear regression](/machine-learning/linear-regression.md)
  Predicting a number as a weighted sum of input features plus a constant:
  `y_hat = w . x + b`. Writing `b` as one more weight on a feature that is
  always 1 folds it into `w`.
- [Logistic regression](/machine-learning/logistic-regression.md)
  Predicting the probability of a yes as the sigmoid of a weighted sum of
  features plus a constant.
- [Mean squared error](/machine-learning/mean-squared-error.md)
  The average of the squared differences between predictions and targets.
- [Overfitting](/machine-learning/overfitting.md)
  Fitting the training data so closely, noise included, that training error is
  low but error on new data is high; underfitting is a model too simple to fit
  even the training data.
- [Regularisation](/machine-learning/regularisation.md)
  Any change that limits how closely a model can fit its training data, such as
  a penalty on large weights or stopping training early, to reduce overfitting.
- [Sigmoid function](/machine-learning/sigmoid-function.md)
  `sigma(z) = 1 / (1 + e^(-z))`, which maps any real number into the open
  interval from 0 to 1; its derivative is `sigma(z) * (1 - sigma(z))`.
- [Train validation test split](/machine-learning/train-validation-test-split.md)
  Dividing labelled data into a training set that fits the parameters, a
  validation set that chooses settings and when to stop, and a test set held
  back for one final estimate of performance on new data.
