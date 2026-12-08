// The meter on screen: display, mode buttons, and the two lead chips.
// Tap a lead chip to choose which lead goes on the next terminal you tap.

import { MODES } from '../engine/meter.js';
import { terminalLabel } from '../engine/circuit.js';

let audio;
function beep() {
  try {
    audio ??= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 2700;
    gain.gain.value = 0.05;
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.18);
  } catch {
    /* sound not available: the on-screen beep icon still shows */
  }
}

let lastBeepKey = '';

export function renderMeter(el, { circuit, reading, ui, actions }) {
  const lead = (name) => {
    const t = ui.probes[name];
    const active = ui.activeLead === name;
    return `<button class="lead ${name} ${active ? 'active' : ''}" data-lead="${name}">
      <span class="dot"></span>${name === 'red' ? 'RED (V)' : 'BLACK (COM)'}
      <span class="where">${t ? terminalLabel(circuit, t) : 'tap a terminal'}</span>
    </button>`;
  };
  el.innerHTML = `
    <div class="display ${reading.warnings.length ? 'warn' : ''}">
      <div class="mode-name">${MODES[ui.mode].name}</div>
      <div class="digits">${reading.text}<span class="unit">${reading.unit}</span></div>
      <div class="beep-icon ${reading.beep ? 'on' : ''}" title="Continuity beep">•)))</div>
    </div>
    <div class="warnings">${reading.warnings.map((w) => `<p>⚠ ${w}</p>`).join('')}</div>
    <div class="modes">
      ${Object.entries(MODES)
        .map(([k, m]) => `<button data-mode="${k}" class="${ui.mode === k ? 'active' : ''}" aria-label="${m.name}">${m.label}</button>`)
        .join('')}
    </div>
    <div class="leads">${lead('red')}${lead('black')}
      <button class="clear" data-clear>Clear leads</button>
    </div>`;

  el.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.mode) actions.setMode(b.dataset.mode);
    if (b.dataset.lead) actions.setActiveLead(b.dataset.lead);
    if (b.hasAttribute('data-clear')) actions.clearLeads();
  };

  const key = `${ui.probes.red}|${ui.probes.black}|${ui.mode}`;
  if (reading.beep && key !== lastBeepKey) beep();
  lastBeepKey = reading.beep ? key : '';
}
