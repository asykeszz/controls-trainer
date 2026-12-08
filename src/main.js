// The app: loads Level 1, keeps the shared state, and redraws everything
// (panel, schematic, info strip, meter) whenever something changes.

import level01 from '../content/circuits/level01.json';
import { loadCircuit, initialState, terminalLabel } from './engine/circuit.js';
import { solveCircuit } from './engine/solver.js';
import { readMeter } from './engine/meter.js';
import { renderPanel } from './views/panelView.js';
import { renderSchematic } from './views/schematicView.js';
import { renderMeter } from './ui/meterUI.js';
import { createStore } from './store.js';

const circuit = loadCircuit(level01);

const store = createStore({
  view: 'panel', // which view shows on a phone; wide screens show both
  selection: null, // { type: 'component' | 'wire', id }
  probes: { red: null, black: null }, // terminal each meter lead is on
  activeLead: 'red', // lead that goes on the next tapped terminal
  mode: 'dcv',
  circuitState: initialState(circuit),
});

// Only re-solve the circuit when the circuit itself changes (breaker switched).
let solvedFor = null;
let solution = null;
function currentSolution(state) {
  if (solvedFor !== state.circuitState) {
    solution = solveCircuit(circuit, state.circuitState);
    solvedFor = state.circuitState;
  }
  return solution;
}

const actions = {
  setMode: (mode) => store.set({ mode }),
  setActiveLead: (activeLead) => store.set({ activeLead }),
  clearLeads: () => store.set({ probes: { red: null, black: null }, activeLead: 'red' }),
  placeLead: (terminalRef) =>
    store.set((s) => ({
      probes: { ...s.probes, [s.activeLead]: terminalRef },
      activeLead: s.activeLead === 'red' ? 'black' : 'red',
    })),
  select: (type, id) =>
    store.set((s) => ({
      selection: s.selection?.type === type && s.selection.id === id ? null : { type, id },
    })),
  clearSelection: () => store.set({ selection: null }),
  toggleView: () => store.set((s) => ({ view: s.view === 'panel' ? 'schematic' : 'panel' })),
  toggleBreaker: (id) =>
    store.set((s) => {
      const comps = s.circuitState.components;
      return { circuitState: { components: { ...comps, [id]: { ...comps[id], closed: !comps[id].closed } } } };
    }),
};

// ---------- taps on either drawing ----------
function onDiagramTap(e) {
  const term = e.target.closest('[data-term]');
  if (term) return actions.placeLead(term.dataset.term);
  const wire = e.target.closest('[data-wire]');
  if (wire) return actions.select('wire', wire.dataset.wire);
  const comp = e.target.closest('[data-comp]');
  if (comp) return actions.select('component', comp.dataset.comp);
  actions.clearSelection();
}
document.getElementById('panel-view').addEventListener('click', onDiagramTap);
document.getElementById('schematic-view').addEventListener('click', onDiagramTap);
document.getElementById('view-toggle').addEventListener('click', actions.toggleView);
document.getElementById('level-title').textContent = 'Level 1: Meter basics';

// ---------- info strip: what is selected ----------
function renderInfo(el, state, sol) {
  const sel = state.selection;
  if (!sel) {
    el.innerHTML = `<p class="hint">Tap a part or a wire to highlight it in both views. Tap a terminal screw to put the active meter lead on it.</p>`;
    return;
  }
  if (sel.type === 'wire') {
    const segs = circuit.wiresByNumber.get(sel.id) ?? [];
    const route = segs.map((w) => `${terminalLabel(circuit, w.from)} → ${terminalLabel(circuit, w.to)}`).join('<br>');
    const colors = [...new Set(segs.map((w) => w.color.replace('-', ' with ') + (w.color === 'white-blue' ? ' stripe' : '')))].join(', ');
    el.innerHTML = `<p><b>Wire ${sel.id}</b> <span class="muted">(${colors})</span></p><p class="route">${route}</p>`;
    return;
  }
  const c = circuit.componentById.get(sel.id);
  const st = sol.status[c.id] ?? {};
  let status = '';
  let button = '';
  if (c.type === 'breaker') {
    status = st.closed ? 'Handle ON (closed)' : 'Handle OFF (open)';
    button = `<button class="action" data-toggle="${c.id}">Switch ${c.id} ${st.closed ? 'OFF' : 'ON'}</button>`;
  }
  if (c.type === 'dc_power_supply') status = st.outputOn ? 'DC OK light on' : 'DC OK light off';
  if (c.type === 'pilot_light') status = st.lit ? 'Lit' : 'Off';
  el.innerHTML = `<p><b>${c.id}</b> ${c.name}</p><p class="muted">${status}</p>${button}`;
  el.querySelector('[data-toggle]')?.addEventListener('click', () => actions.toggleBreaker(c.id));
}

// ---------- redraw everything ----------
function render(state) {
  const sol = currentSolution(state);
  const ctx = { circuit, solution: sol, state, ui: state };

  const panelEl = document.getElementById('panel-view');
  const schemEl = document.getElementById('schematic-view');
  panelEl.replaceChildren(renderPanel(ctx));
  schemEl.replaceChildren(renderSchematic(ctx));
  document.getElementById('views').dataset.view = state.view;
  document.getElementById('view-toggle').innerHTML =
    state.view === 'panel'
      ? '<span aria-hidden="true">⌁</span> Schematic'
      : '<span aria-hidden="true">▦</span> Panel';

  renderInfo(document.getElementById('info'), state, sol);

  const reading = readMeter({
    circuit,
    state: state.circuitState,
    solution: sol,
    mode: state.mode,
    red: state.probes.red,
    black: state.probes.black,
  });
  renderMeter(document.getElementById('meter'), { circuit, reading, ui: state, actions });
}

store.subscribe(render);
render(store.get());
