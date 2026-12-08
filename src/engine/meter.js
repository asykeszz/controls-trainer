// The virtual multimeter. It never "knows" the answer: it only reports what a
// real meter would show for the solver's voltages, in the mode you picked.
//
// Lead convention, as on a real DMM: red lead in the V jack, black in COM.
// A DC reading is red minus black, so swapped leads show a minus sign.

import { difference } from './models.js';
import { measureResistance } from './solver.js';

export const MODES = {
  dcv: { label: 'V⎓', name: 'DC volts' },
  acv: { label: 'V~', name: 'AC volts' },
  ohms: { label: 'Ω', name: 'Resistance' },
  cont: { label: '•)))', name: 'Continuity' },
};

// Meter limits and thresholds. VERIFY against your own meter's manual:
// these vary by make and model.
export const METER_LIMITS = {
  maxVolts: 1000, // highest voltage the display shows before OL
  maxOhms: 40e6, // highest resistance before OL
  continuityBeepOhms: 30, // beeps below this (many meters: roughly 20 to 50 ohms)
  continuityMaxOhms: 600, // continuity mode shows OL above this
  wrongModeWarnVolts: 50, // warn when this much voltage is hidden by the wrong mode
  liveVolts: 0.5, // voltage across the leads that spoils a resistance reading
};

/** Auto-ranging display, roughly 4 digits like a common handheld DMM. */
export function formatVolts(v) {
  const a = Math.abs(v);
  if (a >= METER_LIMITS.maxVolts) return 'OL';
  const digits = a < 10 ? 3 : a < 100 ? 2 : 1;
  const text = v.toFixed(digits);
  return Number(text) === 0 ? (0).toFixed(digits) : text; // no "-0.000"
}

export function formatOhms(r) {
  if (!Number.isFinite(r) || r >= METER_LIMITS.maxOhms) return { text: 'OL', unit: 'Ω' };
  if (r < 400) return { text: r.toFixed(1), unit: 'Ω' };
  if (r < 4e3) return { text: (r / 1e3).toFixed(3), unit: 'kΩ' };
  if (r < 40e3) return { text: (r / 1e3).toFixed(2), unit: 'kΩ' };
  if (r < 400e3) return { text: (r / 1e3).toFixed(1), unit: 'kΩ' };
  if (r < 4e6) return { text: (r / 1e6).toFixed(3), unit: 'MΩ' };
  return { text: (r / 1e6).toFixed(2), unit: 'MΩ' };
}

/**
 * Take a reading.
 * Returns { text, unit, value, beep, warnings[] }.
 */
export function readMeter({ circuit, state, solution, mode, red, black }) {
  const warnings = [];

  // Leads not both on a terminal: voltage modes sit at 0, resistance shows OL.
  if (!red || !black) {
    if (mode === 'dcv' || mode === 'acv') return { text: formatVolts(0), unit: 'V', value: 0, beep: false, warnings };
    return { text: 'OL', unit: 'Ω', value: Infinity, beep: false, warnings };
  }

  // Voltage across the leads. If the two terminals have no electrical path
  // between them at all (separate, isolated systems), the meter reads about 0.
  // VERIFY: real meters can show small "ghost" readings here.
  const d = solution.sameIsland(red, black) ? difference(solution.v, red, black) : { dc: 0, acRms: 0 };

  if (mode === 'dcv') {
    // A DC meter averages the signal. A sine wave averages to 0, so pure AC
    // reads about 0 V in DC mode: a classic way to fool yourself.
    if (d.acRms > METER_LIMITS.wrongModeWarnVolts) {
      warnings.push(
        `Wrong mode: about ${Math.round(d.acRms)} V AC is across the leads, but the meter is on DC V, so it reads near 0. Switch to AC V.`
      );
    }
    return { text: formatVolts(d.dc), unit: 'V⎓', value: d.dc, beep: false, warnings };
  }

  if (mode === 'acv') {
    // Assumes an AC-coupled meter, which ignores steady DC. VERIFY: some
    // meters read DC in AC mode too.
    if (Math.abs(d.dc) > METER_LIMITS.wrongModeWarnVolts) {
      warnings.push(
        `Wrong mode: about ${Math.round(Math.abs(d.dc))} V DC is across the leads, but the meter is on AC V. Switch to DC V.`
      );
    }
    return { text: formatVolts(d.acRms), unit: 'V~', value: d.acRms, beep: false, warnings };
  }

  // Resistance and continuity: only valid on a dead circuit.
  const volts = Math.hypot(d.dc, d.acRms);
  const unit = mode === 'cont' ? 'Ω •)))' : 'Ω';
  if (volts > METER_LIMITS.liveVolts) {
    warnings.push(
      `LIVE: about ${volts.toFixed(volts < 10 ? 1 : 0)} V is across the leads. Resistance and continuity readings mean nothing on a live circuit. De-energize and verify it's dead first.`
    );
    // VERIFY: real meters show OL, a jumping number or an error here, by model.
    return { text: 'OL', unit, value: NaN, beep: false, warnings };
  }
  const energized = solution.islandOf(red)?.energized || solution.islandOf(black)?.energized;
  if (energized) {
    warnings.push(
      'This circuit is still energized, even though there is no voltage between these two points. Never trust a resistance reading on a live circuit.'
    );
  }

  const ohms = measureResistance(circuit, state, red, black);
  if (mode === 'cont') {
    const beep = ohms < METER_LIMITS.continuityBeepOhms;
    const text = ohms > METER_LIMITS.continuityMaxOhms ? 'OL' : formatOhms(ohms).text;
    return { text, unit, value: ohms, beep, warnings };
  }
  const f = formatOhms(ohms);
  return { text: f.text, unit: f.unit, value: ohms, beep: false, warnings };
}
