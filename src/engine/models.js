// How each kind of component behaves electrically.
//
// The JSON content says WHICH parts are in a circuit and their ratings
// (params). This file says HOW each kind of part acts, by turning it into the
// simple R (resistance) and V (voltage source) elements the solver understands.
//
// Each model can provide:
//   terminals          the terminal names the part must have
//   referenceTerminal  a terminal that counts as 0 V (the grounded neutral)
//   elements()         how it looks to the circuit when power is on
//   ohmsElements()     how it looks to an ohmmeter (sources turned into resistances)
//   outputOn()         for power supplies: is the output up, given the input voltage?
//   status()           anything the screen should show (lamp lit, breaker on...)
//
// Numbers marked VERIFY are reasonable modelling choices, not checked facts.

import { cx, csub, cabs, polar } from './complex.js';

const R = (a, b, ohms, owner) => ({ kind: 'R', a, b, ohms, owner });
const V = (a, b, { dc = 0, ac = cx(0) }, owner) => ({ kind: 'V', a, b, dc, ac, owner });

/** Voltage difference between two nodes, split into its DC part and AC (RMS) part. */
export function difference(v, a, b) {
  const va = v(a);
  const vb = v(b);
  return { dc: va.dc - vb.dc, acRms: cabs(csub(va.ac, vb.ac)) };
}

export const MODELS = {
  // Incoming AC feed (for Level 1: one hot, L1, and a grounded neutral, N).
  supply_feed: {
    terminals: ['L1', 'N'],
    referenceTerminal: 'N', // neutral is bonded to ground at the service, so call it 0 V
    elements: (c, t) => [V(t.L1, t.N, { ac: polar(c.params.volts, c.params.phaseDeg ?? 0) }, c.id)],
    // To an ohmmeter a de-energized feed looks like the low resistance of the
    // utility transformer winding. VERIFY: value is a placeholder.
    ohmsElements: (c, t) => [R(t.L1, t.N, c.params.ohmsWhenDead, c.id)],
    status: () => ({}),
  },

  // Circuit breaker: "1" is the line side, "2" the load side.
  breaker: {
    terminals: ['1', '2'],
    elements: (c, t, s) => (s.closed ? [R(t['1'], t['2'], c.params.contactOhms, c.id)] : []),
    status: (c, t, s) => ({ closed: s.closed }),
  },

  // DIN-rail switch-mode power supply, AC in (L, N), DC out (+, -).
  // The output is isolated from the input: there is no element joining them.
  dc_power_supply: {
    terminals: ['L', 'N', '+', '-'],
    elements: (c, t, s, ctx) => {
      const p = c.params;
      const input = R(t.L, t.N, p.inputOhms, c.id); // simplified: fixed input load
      const output = ctx.supplyOn[c.id]
        ? V(t['+'], t['-'], { dc: p.outputVolts }, c.id)
        : R(t['+'], t['-'], p.offOutputOhms, c.id); // dead output, VERIFY
      return [input, output];
    },
    ohmsElements: (c, t) => [
      R(t.L, t.N, c.params.ohmsInputDead, c.id), // VERIFY
      R(t['+'], t['-'], c.params.offOutputOhms, c.id), // VERIFY
    ],
    // Output comes up when the input AC is inside the rated input range.
    outputOn: (c, t, v) => {
      const vin = difference(v, t.L, t.N).acRms;
      return vin >= c.params.minInputVrms && vin <= c.params.maxInputVrms;
    },
    status: (c, t, s, ctx) => ({ outputOn: !!ctx.supplyOn[c.id] }),
  },

  // Terminal block: each terminal point is one node; every wire landed on it,
  // top or bottom screw, is connected. No internal elements needed.
  terminal_block: {
    terminals: null, // any names allowed (1, 2, 3...)
    elements: () => [],
    status: () => ({}),
  },

  // Pilot light, modelled as a resistance drawing its rated current.
  // Simplification: a real LED pilot light contains a diode and driver, so an
  // ohmmeter reading across it varies by brand and lead polarity. VERIFY.
  pilot_light: {
    terminals: ['X1', 'X2'],
    elements: (c, t) => [R(t.X1, t.X2, c.params.ohms, c.id)],
    status: (c, t, s, ctx) => {
      const d = difference(ctx.v, t.X1, t.X2);
      const amps = Math.hypot(d.dc, d.acRms) / c.params.ohms;
      const ratedAmps = c.params.ratedVolts / c.params.ohms;
      // Treat it as lit at half its rated current or more. VERIFY: simplification.
      return { amps, lit: amps >= 0.5 * ratedAmps };
    },
  },
};
