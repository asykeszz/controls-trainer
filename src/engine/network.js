// The core math: "modified nodal analysis" (MNA), the method SPICE uses.
//
// The circuit is boiled down to two kinds of simple elements:
//   R  a resistance between two nodes (lamps, coils, closed contacts, wires)
//   V  a voltage source between two nodes (the incoming feed, a power supply output)
// A "node" is one terminal screw. Wires are tiny resistances between screws,
// so later a loose terminal or broken wire is just a bigger resistance.
//
// For each node we write Kirchhoff's current law (current in = current out),
// for each source we write "voltage across me = my rating", and solve them all
// at once. The answer is the voltage at every node.

import { cx, cadd, cneg } from './complex.js';
import { solveLinear } from './linear.js';

/**
 * Group nodes into "islands": sets of nodes joined by any element.
 * Two islands have no electrical path between them at all, for example the
 * AC input side and the isolated 24 VDC output side of a power supply.
 * Each island gets one reference node that counts as 0 V for that island.
 */
export function findIslands(nodes, elements, preferredRefs = []) {
  const parent = new Map(nodes.map((n) => [n, n]));
  const root = (n) => {
    while (parent.get(n) !== n) {
      parent.set(n, parent.get(parent.get(n)));
      n = parent.get(n);
    }
    return n;
  };
  for (const e of elements) parent.set(root(e.a), root(e.b));

  const byRoot = new Map();
  for (const n of nodes) {
    const r = root(n);
    if (!byRoot.has(r)) byRoot.set(r, { id: byRoot.size, nodes: [], hasSource: false, energized: false });
    byRoot.get(r).nodes.push(n);
  }
  const islandOf = new Map();
  for (const island of byRoot.values()) {
    island.ref = island.nodes.find((n) => preferredRefs.includes(n)) ?? island.nodes[0];
    for (const n of island.nodes) islandOf.set(n, island);
  }
  for (const e of elements) {
    if (e.kind !== 'V') continue;
    const island = islandOf.get(e.a);
    island.hasSource = true;
    if (e.dc !== 0 || e.ac.re !== 0 || e.ac.im !== 0) island.energized = true;
  }
  return { list: [...byRoot.values()], islandOf };
}

/**
 * Solve one network.
 * mode 'dc': only DC source values count (AC sources act as 0 V, i.e. a short).
 * mode 'ac': only AC source values count (DC sources act as 0 V).
 * Because everything is linear (resistances), the real voltage is the DC
 * answer plus the AC answer (superposition). The meter picks the part it reads.
 */
export function solveNetwork(nodes, elements, preferredRefs, mode) {
  const islands = findIslands(nodes, elements, preferredRefs);
  const refs = new Set(islands.list.map((i) => i.ref));

  const index = new Map();
  for (const n of nodes) if (!refs.has(n)) index.set(n, index.size);
  const n = index.size;
  const sources = elements.filter((e) => e.kind === 'V');
  const size = n + sources.length;

  const A = Array.from({ length: size }, () => Array.from({ length: size }, () => cx(0)));
  const b = Array.from({ length: size }, () => cx(0));
  const add = (r, c, val) => {
    if (r === undefined || c === undefined) return; // reference node: its voltage is fixed at 0
    A[r][c] = cadd(A[r][c], val);
  };

  for (const e of elements) {
    if (e.kind !== 'R' || e.a === e.b) continue;
    const g = cx(1 / e.ohms); // conductance = 1 / resistance
    const i = index.get(e.a);
    const j = index.get(e.b);
    add(i, i, g);
    add(j, j, g);
    add(i, j, cneg(g));
    add(j, i, cneg(g));
  }
  sources.forEach((e, k) => {
    const row = n + k;
    const i = index.get(e.a);
    const j = index.get(e.b);
    add(i, row, cx(1));
    add(j, row, cx(-1));
    add(row, i, cx(1));
    add(row, j, cx(-1));
    b[row] = mode === 'dc' ? cx(e.dc) : e.ac;
  });

  const x = size > 0 ? solveLinear(A, b) : [];
  const voltage = new Map(nodes.map((node) => [node, index.has(node) ? x[index.get(node)] : cx(0)]));
  const sourceCurrent = new Map(sources.map((e, k) => [e, x[n + k]]));
  return { voltage, islands, sourceCurrent };
}
