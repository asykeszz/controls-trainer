// Solver tests: known circuits must give known voltages.
import { describe, it, expect } from 'vitest';
import { loadCircuit, initialState } from '../src/engine/circuit.js';
import { solveCircuit, measureResistance } from '../src/engine/solver.js';
import { solveNetwork } from '../src/engine/network.js';
import { cx, polar, cabs, csub } from '../src/engine/complex.js';
import level01 from '../content/circuits/level01.json';

const R = (a, b, ohms) => ({ kind: 'R', a, b, ohms });
const Vdc = (a, b, dc) => ({ kind: 'V', a, b, dc, ac: cx(0) });
const Vac = (a, b, mag, deg = 0) => ({ kind: 'V', a, b, dc: 0, ac: polar(mag, deg) });

describe('network math (hand-checkable circuits)', () => {
  it('24 VDC across two equal resistors splits to 12 V in the middle', () => {
    const nodes = ['p', 'mid', 'n'];
    const r = solveNetwork(nodes, [Vdc('p', 'n', 24), R('p', 'mid', 1000), R('mid', 'n', 1000)], ['n'], 'dc');
    expect(r.voltage.get('p').re).toBeCloseTo(24, 6);
    expect(r.voltage.get('mid').re).toBeCloseTo(12, 6);
    expect(r.voltage.get('n').re).toBeCloseTo(0, 6);
  });

  it('Ohm\'s law: 24 V across 1200 ohms draws 20 mA', () => {
    const src = Vdc('p', 'n', 24);
    const r = solveNetwork(['p', 'n'], [src, R('p', 'n', 1200)], ['n'], 'dc');
    expect(cabs(r.sourceCurrent.get(src))).toBeCloseTo(0.02, 9);
  });

  it('120 VAC source gives 120 V RMS across its load', () => {
    const r = solveNetwork(['L', 'N'], [Vac('L', 'N', 120), R('L', 'N', 100)], ['N'], 'ac');
    expect(cabs(r.voltage.get('L'))).toBeCloseTo(120, 6);
  });

  it('two 240 V phase-to-neutral sources 120 degrees apart are 415.7 V apart', () => {
    // Sanity check for future 3-phase work: two 240 V phase-to-neutral sources
    // 120 degrees apart are sqrt(3) x 240 = 415.7 V apart.
    const nodes = ['A', 'B', 'N'];
    const r = solveNetwork(nodes, [Vac('A', 'N', 240, 0), Vac('B', 'N', 240, -120)], ['N'], 'ac');
    expect(cabs(csub(r.voltage.get('A'), r.voltage.get('B')))).toBeCloseTo(240 * Math.sqrt(3), 6);
  });

  it('nodes with no path between them land in separate islands', () => {
    const nodes = ['a', 'b', 'c', 'd'];
    const r = solveNetwork(nodes, [Vdc('a', 'b', 24), R('c', 'd', 10)], [], 'dc');
    expect(r.islands.islandOf.get('a')).not.toBe(r.islands.islandOf.get('c'));
    expect(r.islands.islandOf.get('a').energized).toBe(true);
    expect(r.islands.islandOf.get('c').energized).toBe(false);
  });
});

describe('Level 1 circuit', () => {
  const circuit = loadCircuit(level01);
  const on = initialState(circuit);
  const off = { components: { ...on.components, CB1: { closed: false } } };
  const volts = (sol, a, b) => ({
    dc: sol.v(a).dc - sol.v(b).dc,
    ac: cabs(csub(sol.v(a).ac, sol.v(b).ac)),
  });

  it('loads without errors', () => {
    expect(circuit.nodes).toContain('PL1.X1');
  });

  it('breaker ON: 120 VAC into the supply, 24 VDC at the lamp, lamp lit', () => {
    const sol = solveCircuit(circuit, on);
    expect(volts(sol, 'PS1.L', 'PS1.N').ac).toBeCloseTo(120, 2);
    expect(volts(sol, 'PS1.+', 'PS1.-').dc).toBeCloseTo(24, 3);
    expect(volts(sol, 'PL1.X1', 'PL1.X2').dc).toBeCloseTo(24, 2);
    expect(sol.status.PS1.outputOn).toBe(true);
    expect(sol.status.PL1.lit).toBe(true);
    expect(sol.status.PL1.amps).toBeCloseTo(0.02, 3);
  });

  it('breaker ON: the DC side has no AC on it, and the AC side has no DC', () => {
    const sol = solveCircuit(circuit, on);
    expect(volts(sol, 'PL1.X1', 'PL1.X2').ac).toBeCloseTo(0, 6);
    expect(volts(sol, 'CB1.2', 'FEED.N').dc).toBeCloseTo(0, 6);
  });

  it('the 24 VDC output is isolated from the AC side', () => {
    const sol = solveCircuit(circuit, on);
    expect(sol.sameIsland('PS1.+', 'FEED.N')).toBe(false);
  });

  it('breaker OFF: line side still live, load side dead, supply off, lamp out', () => {
    const sol = solveCircuit(circuit, off);
    expect(volts(sol, 'CB1.1', 'FEED.N').ac).toBeCloseTo(120, 2);
    expect(volts(sol, 'CB1.2', 'FEED.N').ac).toBeCloseTo(0, 6);
    expect(volts(sol, 'CB1.1', 'CB1.2').ac).toBeCloseTo(120, 2); // across an open breaker
    expect(volts(sol, 'PL1.X1', 'PL1.X2').dc).toBeCloseTo(0, 6);
    expect(sol.status.PS1.outputOn).toBe(false);
    expect(sol.status.PL1.lit).toBe(false);
  });

  it('resistance: a wire end to end is near 0 ohms', () => {
    expect(measureResistance(circuit, off, 'PS1.+', 'PL1.X1')).toBeLessThan(0.01);
  });

  it('resistance: an open breaker reads open (infinite)', () => {
    expect(measureResistance(circuit, off, 'CB1.1', 'CB1.2')).toBeGreaterThan(1e5);
  });

  it('resistance across the lamp includes the supply output in parallel', () => {
    // 1200 ohm lamp in parallel with the 10 kohm dead supply output = 1071.4 ohm
    const expected = (1200 * 10000) / (1200 + 10000);
    expect(measureResistance(circuit, off, 'PL1.X1', 'PL1.X2')).toBeCloseTo(expected, 0);
  });

  it('rejects a wire that lands on a terminal that does not exist', () => {
    const bad = structuredClone(level01);
    bad.wires.push({ id: 'w99', number: '999', from: 'PL1.X1', to: 'PL1.X9', color: 'blue' });
    expect(() => loadCircuit(bad)).toThrow(/PL1\.X9/);
  });
});
