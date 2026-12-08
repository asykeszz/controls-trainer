// Steady-state circuit solver: works out the voltage at every terminal.
//
// Steps:
//  1. Turn every component and wire into R / V elements (see models.js).
//  2. Solve the network twice, once for DC and once for AC.
//  3. Power supplies depend on their input voltage, so check each supply,
//     switch its output on or off, and solve again until nothing changes.

import { MODELS } from './models.js';
import { ref } from './circuit.js';
import { solveNetwork, findIslands } from './network.js';
import { cabs, cx } from './complex.js';

/** Wires are modelled as a tiny resistance so faults can change them later. */
export const WIRE_OHMS = 0.001;

function terminalMap(c) {
  const t = {};
  for (const name of c.terminals) t[name] = ref(c.id, name);
  return t;
}

function wireElements(circuit) {
  return circuit.wires.map((w) => ({ kind: 'R', a: w.from, b: w.to, ohms: WIRE_OHMS, owner: w.id }));
}

function buildElements(circuit, state, ctx) {
  const elements = wireElements(circuit);
  for (const c of circuit.components) {
    const s = state.components[c.id] ?? {};
    elements.push(...MODELS[c.type].elements(c, terminalMap(c), s, ctx));
  }
  return elements;
}

/** The circuit as an ohmmeter sees it: sources replaced by their dead resistance. */
function buildOhmsElements(circuit, state) {
  const elements = wireElements(circuit);
  for (const c of circuit.components) {
    const model = MODELS[c.type];
    const s = state.components[c.id] ?? {};
    const t = terminalMap(c);
    const list = model.ohmsElements ? model.ohmsElements(c, t, s) : model.elements(c, t, s, { supplyOn: {} });
    elements.push(...list);
  }
  return elements;
}

export function solveCircuit(circuit, state) {
  let supplyOn = {};
  for (let pass = 0; pass < 10; pass++) {
    const elements = buildElements(circuit, state, { supplyOn });
    const dc = solveNetwork(circuit.nodes, elements, circuit.referenceNodes, 'dc');
    const ac = solveNetwork(circuit.nodes, elements, circuit.referenceNodes, 'ac');
    const v = (node) => ({ dc: dc.voltage.get(node).re, ac: ac.voltage.get(node) });

    const next = {};
    for (const c of circuit.components) {
      const model = MODELS[c.type];
      if (model.outputOn) next[c.id] = model.outputOn(c, terminalMap(c), v);
    }
    const settled = Object.keys(next).every((id) => !!next[id] === !!supplyOn[id]);
    if (!settled) {
      supplyOn = next;
      continue;
    }

    const islandOf = dc.islands.islandOf;
    const ctx = { supplyOn, v };
    const status = {};
    for (const c of circuit.components) {
      status[c.id] = MODELS[c.type].status(c, terminalMap(c), state.components[c.id] ?? {}, ctx);
    }
    return {
      v,
      status,
      supplyOn,
      islandOf: (node) => islandOf.get(node),
      sameIsland: (a, b) => islandOf.get(a) === islandOf.get(b),
    };
  }
  throw new Error('Circuit did not settle (power supplies kept switching on and off).');
}

/**
 * What an ohmmeter reads between two terminals, in ohms (Infinity = open).
 * Like a real meter, it pushes its own small test signal through whatever is
 * connected, including parallel paths, so parallel parts change the reading.
 * The caller (meter.js) decides whether the circuit is live first.
 */
export function measureResistance(circuit, state, a, b) {
  if (a === b) return 0;
  const elements = buildOhmsElements(circuit, state);
  const { islandOf } = findIslands(circuit.nodes, elements, circuit.referenceNodes);
  if (islandOf.get(a) !== islandOf.get(b)) return Infinity;

  // Put a 1 V test source across the leads and see how much current flows.
  const test = { kind: 'V', a, b, dc: 1, ac: cx(0), owner: 'meter' };
  const solved = solveNetwork(circuit.nodes, [...elements, test], [b], 'dc');
  const amps = cabs(solved.sourceCurrent.get(test));
  return amps === 0 ? Infinity : 1 / amps;
}
