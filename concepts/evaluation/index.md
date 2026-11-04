# Evaluation

- [Confusion matrix](/evaluation/confusion-matrix.md)
  A table counting a classifier's predictions against the truth: true positives,
  false positives, false negatives and true negatives.
- [Decision threshold](/evaluation/decision-threshold.md)
  The score above which an item is flagged positive; raising it never raises
  recall and usually raises precision.
- [F1 score](/evaluation/f1-score.md)
  The harmonic mean of precision and recall: `2PR / (P + R)`.
- [Precision](/evaluation/precision.md)
  Of the items flagged positive, the fraction that are truly positive: `TP / (TP
  \+ FP)`.
- [Recall](/evaluation/recall.md)
  Of the truly positive items, the fraction flagged: `TP / (TP + FN)`.
- [Recall at k](/evaluation/recall-at-k.md)
  In retrieval, the fraction of all relevant items that appear in the top `k`
  results; some tools instead report whether any relevant item appears there.
