// Solves a set of simultaneous equations (A times x = b) with complex numbers.
// This is plain Gaussian elimination, the same method taught in algebra class,
// with "partial pivoting" (always dividing by the biggest available number)
// so rounding errors stay small.

import { cx, csub, cmul, cdiv, cabs } from './complex.js';

export function solveLinear(A, b) {
  const n = b.length;
  // Work on a copy with b tacked on as the last column.
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col++) {
    // Find the row with the biggest number in this column.
    let pivot = col;
    let best = cabs(M[col][col]);
    for (let r = col + 1; r < n; r++) {
      const size = cabs(M[r][col]);
      if (size > best) {
        best = size;
        pivot = r;
      }
    }
    if (best < 1e-12) {
      throw new Error(
        'Circuit has no single answer (for example two voltage sources wired straight across each other).'
      );
    }
    [M[col], M[pivot]] = [M[pivot], M[col]];

    // Clear this column out of every row below.
    for (let r = col + 1; r < n; r++) {
      const factor = cdiv(M[r][col], M[col][col]);
      if (factor.re === 0 && factor.im === 0) continue;
      for (let c = col; c <= n; c++) M[r][c] = csub(M[r][c], cmul(factor, M[col][c]));
    }
  }

  // Back-substitute from the bottom row up.
  const x = new Array(n).fill(cx(0));
  for (let r = n - 1; r >= 0; r--) {
    let sum = M[r][n];
    for (let c = r + 1; c < n; c++) sum = csub(sum, cmul(M[r][c], x[c]));
    x[r] = cdiv(sum, M[r][r]);
  }
  return x;
}
