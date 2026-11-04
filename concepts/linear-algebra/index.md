# Linear algebra

- [Cosine similarity](/linear-algebra/cosine-similarity.md)
  The dot product of two nonzero vectors divided by the product of their norms:
  the cosine of the angle between them, from -1 (opposite) through 0 (at right
  angles) to 1 (same direction).
- [Dot product](/linear-algebra/dot-product.md)
  For two vectors of the same length, the sum of the products of matching
  entries: `sum_i u_i * v_i`.
- [Eigenvector](/linear-algebra/eigenvector.md)
  A nonzero vector `v` that a square matrix `A` only scales, `Av = lambda v`;
  its eigenvalue `lambda` may stretch, shrink, flip or zero it. A rotation of
  the plane by any angle other than 0 or 180 degrees has no real eigenvectors.
- [Linear combination](/linear-algebra/linear-combination.md)
  A sum of vectors each multiplied by a number, such as `2u + 3v`.
- [Linear independence](/linear-algebra/linear-independence.md)
  Vectors are linearly independent when none of them is a linear combination of
  the others.
- [Linear map](/linear-algebra/linear-map.md)
  A function between vector spaces that keeps sums and scalings, `f(a u + b v) =
  a f(u) + b f(v)`; every linear map from `R^n` to `R^m` is multiplication by an
  `m` by `n` matrix.
- [Low rank factorisation](/linear-algebra/low-rank-factorisation.md)
  Writing an `m` by `n` matrix of rank at most `r` as an `m` by `r` matrix times
  an `r` by `n` matrix, which stores `r(m + n)` numbers instead of `mn`.
- [Matrix](/linear-algebra/matrix.md)
  A rectangular grid of numbers with `m` rows and `n` columns, called an `m` by
  `n` matrix.
- [Matrix multiplication](/linear-algebra/matrix-multiplication.md)
  `AB` is defined when `A` has as many columns as `B` has rows; entry `(i, j)`
  is the dot product of row `i` of `A` with column `j` of `B`, and the product
  applies `B` first, then `A`.
- [Matrix rank](/linear-algebra/matrix-rank.md)
  The largest number of linearly independent columns of a matrix, which always
  equals the largest number of linearly independent rows.
- [Matrix vector product](/linear-algebra/matrix-vector-product.md)
  An `m` by `n` matrix times a vector of length `n` gives the vector of length
  `m` whose entries are the dot products of each row with the vector.
- [Orthogonal matrix](/linear-algebra/orthogonal-matrix.md)
  A square matrix whose columns are unit vectors at right angles to each other,
  so `Q^T Q = I`; multiplying by it preserves lengths and dot products.
- [Orthogonal vectors](/linear-algebra/orthogonal-vectors.md)
  Two vectors whose dot product is zero, meaning they are at right angles.
- [Principal component analysis](/linear-algebra/principal-component-analysis.md)
  PCA: with one example per row, subtract each feature's average from the data
  (centring), then take the top right singular vectors of the centred data
  matrix (with one example per column they would be the left singular vectors);
  they are the directions along which the data vary most, and projecting onto
  the top `r` gives a best approximation of rank at most `r` of the centred data
  in squared error.
- [Rotation matrix](/linear-algebra/rotation-matrix.md)
  The 2 by 2 orthogonal matrix with rows `(cos t, -sin t)` and `(sin t, cos t)`,
  which turns a vector by angle `t`; turning by `a` and then by `b` turns by `a
  \+ b`.
- [Singular value decomposition](/linear-algebra/singular-value-decomposition.md)
  Every matrix factors as `A = U S V^T` with `U` and `V` orthogonal (each a
  rotation, possibly combined with a reflection) and `S` diagonal, holding the
  nonnegative singular values in decreasing order; the nonzero eigenvalues of
  `A^T A` are the squares of the nonzero singular values.
- [Tensor](/linear-algebra/tensor.md)
  In machine learning, an array of numbers with any number of axes: a vector has
  one, a matrix two, a batch of matrices three.
- [Transpose](/linear-algebra/transpose.md)
  The matrix `A^T` whose rows are the columns of `A`.
- [Truncated svd](/linear-algebra/truncated-svd.md)
  Keeping only the `r` largest singular values and their singular vectors; by
  the theorem of Eckart and Young this gives a matrix of rank at most `r` as
  close to the original, by sum of squared entry differences, as any such matrix
  can be; it is the only closest one when the `r`th singular value is strictly
  larger than the next.
- [Unit vector](/linear-algebra/unit-vector.md)
  A vector of norm 1; dividing a nonzero vector by its norm gives the unit
  vector pointing the same way.
- [Vector](/linear-algebra/vector.md)
  An ordered list of `n` numbers, read as a point or an arrow in `n` dimensional
  space.
- [Vector norm](/linear-algebra/vector-norm.md)
  The length of a vector; the usual (Euclidean) norm is `sqrt(v . v)`.
