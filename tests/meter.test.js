// Meter tests: right mode gives the right number, wrong mode gives a
// realistic wrong number, and dangerous mistakes produce a warning.
import { describe, it, expect } from 'vitest';
import { loadCircuit, initialState } from '../src/engine/circuit.js';
import { solveCircuit } from '../src/engine/solver.js';
import { readMeter, formatVolts, formatOhms } from '../src/engine/meter.js';
import level01 from '../content/circuits/level01.json';

const circuit = loadCircuit(level01);
const on = initialState(circuit);
const off = { components: { ...on.components, CB1: { closed: false } } };
const read = (state, mode, red, black) =>
  readMeter({ circuit, state, solution: solveCircuit(circuit, state), mode, red, black });

describe('display formatting', () => {
  it('auto-ranges volts', () => {
    expect(formatVolts(24)).toBe('24.00');
    expect(formatVolts(120)).toBe('120.0');
    expect(formatVolts(0.0001)).toBe('0.000');
    expect(formatVolts(-0.0001)).toBe('0.000');
    expect(formatVolts(1200)).toBe('OL');
  });
  it('auto-ranges ohms', () => {
    expect(formatOhms(0.002)).toEqual({ text: '0.0', unit: 'Ω' });
    expect(formatOhms(1071.4)).toEqual({ text: '1.071', unit: 'kΩ' });
    expect(formatOhms(Infinity)).toEqual({ text: 'OL', unit: 'Ω' });
  });
});

describe('voltage modes', () => {
  it('DC V across the lamp reads 24.00', () => {
    expect(read(on, 'dcv', 'PL1.X1', 'PL1.X2').text).toBe('24.00');
  });
  it('swapped leads read -24.00', () => {
    expect(read(on, 'dcv', 'PL1.X2', 'PL1.X1').text).toBe('-24.00');
  });
  it('AC V on the 120 V side reads 120.0', () => {
    expect(read(on, 'acv', 'CB1.1', 'FEED.N').text).toBe('120.0');
  });
  it('DC V on the 120 VAC side reads about 0 and warns', () => {
    const r = read(on, 'dcv', 'CB1.1', 'FEED.N');
    expect(r.text).toBe('0.000');
    expect(r.warnings[0]).toMatch(/Wrong mode/);
  });
  it('AC V on 24 VDC reads about 0 (no warning: low voltage)', () => {
    const r = read(on, 'acv', 'PL1.X1', 'PL1.X2');
    expect(r.text).toBe('0.000');
    expect(r.warnings).toHaveLength(0);
  });
  it('between the isolated DC side and the AC side reads about 0', () => {
    expect(read(on, 'acv', 'PS1.+', 'FEED.L1').text).toBe('0.000');
  });
  it('one lead missing reads 0', () => {
    expect(read(on, 'dcv', 'PL1.X1', null).text).toBe('0.000');
  });
});

describe('resistance and continuity', () => {
  it('ohms on a live 120 V point warns LIVE and gives no number', () => {
    const r = read(on, 'ohms', 'CB1.1', 'FEED.N');
    expect(r.text).toBe('OL');
    expect(r.warnings[0]).toMatch(/LIVE/);
  });
  it('ohms across the lamp with the breaker off reads 1.071 kOhm (supply in parallel)', () => {
    const r = read(off, 'ohms', 'PL1.X1', 'PL1.X2');
    expect(r.text).toBe('1.071');
    expect(r.unit).toBe('kΩ');
    expect(r.warnings).toHaveLength(0);
  });
  it('continuity along wire 201 beeps', () => {
    const r = read(off, 'cont', 'PS1.+', 'PL1.X1');
    expect(r.beep).toBe(true);
  });
  it('continuity across the lamp does not beep', () => {
    const r = read(off, 'cont', 'PL1.X1', 'PL1.X2');
    expect(r.beep).toBe(false);
    expect(r.text).toBe('OL');
  });
  it('continuity on the still-energized AC side warns even with 0 V across the leads', () => {
    // Breaker off: the load side is tied to the live neutral system.
    const r = read(off, 'cont', 'CB1.2', 'PS1.L');
    expect(r.beep).toBe(true);
    expect(r.warnings[0]).toMatch(/energized/);
  });
});
