// Panel view: the inside of the enclosure, drawn from the circuit file's
// "panel" layout. Backplate, wire duct, DIN rail, devices, wires with wire
// number markers, and the door.
//
// Every tappable thing carries a tag so the app knows what was tapped:
//   data-comp="CB1"       a component body
//   data-term="CB1.1"     a terminal screw
//   data-wire="101"       a wire (by wire number)

import { s, wireShape, pointAlong, probeMarker } from './svg.js';
import { ref } from '../engine/circuit.js';

// ---------- device pictures (original drawings, not copied from any maker) ----------

function screw([x, y], terminalRef) {
  return s(
    'g',
    { class: 'term', 'data-term': terminalRef },
    s('circle', { cx: x, cy: y, r: 6, fill: '#b9bec4', stroke: '#555', 'stroke-width': 1 }),
    s('line', { x1: x - 4, y1: y, x2: x + 4, y2: y, stroke: '#444', 'stroke-width': 1.6 }),
    s('circle', { cx: x, cy: y, r: 13, fill: 'transparent', class: 'hit' })
  );
}

const PAINTERS = {
  supply_feed(c, L) {
    const slices = c.terminals.map((t, i) =>
      s('g', {},
        s('rect', { x: L.x + i * 26, y: L.y, width: 24, height: L.h, rx: 2, fill: '#8d969e', stroke: '#4b5257' }),
        s('rect', { x: L.x + i * 26 + 4, y: L.y + 38, width: 16, height: 12, fill: '#fff', stroke: '#777' }),
        s('text', { x: L.x + i * 26 + 12, y: L.y + 47, class: 'mk' }, t)
      )
    );
    return s('g', {}, slices, s('text', { x: L.x + L.w / 2, y: L.y + 66, class: 'tag' }, c.id));
  },

  breaker(c, L, st) {
    const on = st.closed;
    const cx = L.x + L.w / 2;
    return s('g', {},
      s('rect', { x: L.x, y: L.y, width: L.w, height: L.h, rx: 3, fill: '#f3f3ef', stroke: '#8a8a85' }),
      s('rect', { x: L.x + 4, y: L.y + 26, width: L.w - 8, height: 38, rx: 2, fill: '#e2e2dc', stroke: '#aaa' }),
      // handle: up = ON, down = OFF
      s('rect', { x: cx - 6, y: on ? L.y + 29 : L.y + 45, width: 12, height: 16, rx: 2, fill: on ? '#2b2b2b' : '#5a5a5a' }),
      s('text', { x: cx, y: on ? L.y + 59 : L.y + 40, class: 'mk small' }, on ? 'ON' : 'OFF'),
      s('text', { x: L.x + L.w + 5, y: L.y + 49, class: 'tag', 'text-anchor': 'start' }, c.id)
    );
  },

  dc_power_supply(c, L, st) {
    const vents = [];
    for (let i = 0; i < 9; i++) {
      vents.push(s('line', { x1: L.x + 40 + i * 9, y1: L.y + 30, x2: L.x + 40 + i * 9, y2: L.y + 52, stroke: '#9aa0a6', 'stroke-width': 3, 'stroke-linecap': 'round' }));
    }
    const termLabels = { L: 'L', N: 'N', '+': '+V', '-': '−V' };
    const labels = Object.entries(L.terminals).map(([t, pts]) => {
      const [x, y] = pts[0];
      const above = y > L.y + L.h / 2;
      return s('text', { x, y: above ? y - 11 : y + 18, class: 'mk small' }, termLabels[t] ?? t);
    });
    return s('g', {},
      s('rect', { x: L.x, y: L.y, width: L.w, height: L.h, rx: 4, fill: '#d5d9dd', stroke: '#6d7378' }),
      vents,
      s('text', { x: L.x + L.w - 8, y: L.y + 40, class: 'mk', 'text-anchor': 'end' }, '24 VDC'),
      s('circle', { cx: L.x + L.w - 18, cy: L.y + 58, r: 4, fill: st.outputOn ? '#39ff6a' : '#1e3a25', stroke: '#333', filter: st.outputOn ? 'url(#p-glow)' : null }),
      s('text', { x: L.x + L.w - 26, y: L.y + 61, class: 'mk small', 'text-anchor': 'end' }, 'DC OK'),
      labels,
      s('text', { x: L.x + L.w / 2, y: L.y - 4, class: 'tag' }, c.id)
    );
  },

  terminal_block(c, L) {
    const slices = c.terminals.map((t, i) =>
      s('g', {},
        s('rect', { x: L.x + i * 24, y: L.y, width: 22, height: L.h, rx: 2, fill: '#c8c0ac', stroke: '#7d7563' }),
        s('rect', { x: L.x + i * 24 + 3, y: L.y + 40, width: 16, height: 12, fill: '#fff', stroke: '#777' }),
        s('text', { x: L.x + i * 24 + 11, y: L.y + 49, class: 'mk' }, t)
      )
    );
    const endX = L.x + c.terminals.length * 24;
    return s('g', {},
      slices,
      s('rect', { x: endX, y: L.y + 4, width: 5, height: L.h - 8, fill: '#6b6455' }),
      s('text', { x: L.x + L.w / 2 - 3, y: L.y + 68, class: 'tag' }, c.id)
    );
  },

  pilot_light(c, L, st) {
    const [x, y] = L.center;
    const lens = st.lit ? '#58ff7c' : '#1f4d2a';
    return s('g', {},
      s('rect', { x: L.x + 8, y: y + 32, width: L.w - 16, height: 26, rx: 3, fill: '#f0f0ec', stroke: '#888' }),
      s('circle', { cx: x, cy: y, r: 22, fill: '#222', stroke: '#000' }),
      s('circle', { cx: x, cy: y, r: 15, fill: lens, filter: st.lit ? 'url(#p-glow)' : null }),
      s('text', { x: L.terminals.X1[0][0], y: y + 41, class: 'mk small' }, 'X1'),
      s('text', { x: L.terminals.X2[0][0], y: y + 41, class: 'mk small' }, 'X2'),
      s('text', { x: x + 50, y: y - 6, class: 'tag', 'text-anchor': 'start' }, c.id),
      s('text', { x: x + 50, y: y + 8, class: 'mk small', 'text-anchor': 'start' }, c.params.legend ?? '')
    );
  },
};

// ---------- the whole panel ----------

export function renderPanel({ circuit, solution, state, ui }) {
  const L = circuit.panel;
  const sel = ui.selection;
  const g = (cls) => s('g', { class: cls });

  const svg = s('svg', { viewBox: L.viewBox.join(' '), class: 'diagram panel', role: 'img', 'aria-label': 'Panel view' });
  svg.append(
    s('defs', {},
      s('filter', { id: 'p-glow', x: '-1', y: '-1', width: '3', height: '3' },
        s('feGaussianBlur', { stdDeviation: 4, result: 'b' }),
        s('feMerge', {}, s('feMergeNode', { in: 'b' }), s('feMergeNode', { in: 'SourceGraphic' }))
      ),
      s('pattern', { id: 'p-duct', width: 10, height: 10, patternUnits: 'userSpaceOnUse' },
        s('rect', { width: 10, height: 10, fill: '#9ea4a9' }),
        s('rect', { x: 3, width: 4, height: 10, fill: '#868c91' })
      )
    )
  );

  // Background: backplate, door, ducts, rails
  const bg = g('bg');
  const bp = L.backplate;
  bg.append(s('rect', { x: bp.x, y: bp.y, width: bp.w, height: bp.h, rx: 6, fill: '#eceff1', stroke: '#9aa3a9', 'stroke-width': 2 }));
  const d = L.door;
  bg.append(
    s('rect', { x: d.x, y: d.y, width: d.w, height: d.h, rx: 6, fill: '#cfd5da', stroke: '#8d979e', 'stroke-width': 2 }),
    s('text', { x: d.x + 10, y: d.y + 16, class: 'mk small', 'text-anchor': 'start' }, d.label)
  );
  for (const duct of L.ducts) {
    bg.append(s('rect', { x: duct.x, y: duct.y, width: duct.w, height: duct.h, fill: 'url(#p-duct)', stroke: '#6f767b' }));
  }
  for (const r of L.rails) {
    bg.append(
      s('rect', { x: r.x1, y: r.y - 7, width: r.x2 - r.x1, height: 14, fill: '#c3c8cc', stroke: '#8b9196' }),
      s('line', { x1: r.x1, y1: r.y, x2: r.x2, y2: r.y, stroke: '#a9afb4', 'stroke-width': 2, 'stroke-dasharray': '10 6' })
    );
  }
  svg.append(bg);

  // Incoming field cable (decoration): comes in from the left, lands on FEED.
  if (L.fieldCable && L.components.FEED) {
    const y = L.fieldCable.y;
    const [l1, n] = [L.components.FEED.terminals.L1[1], L.components.FEED.terminals.N[1]];
    svg.append(
      s('g', { 'pointer-events': 'none' },
        s('line', { x1: 8, y1: y, x2: 34, y2: y, stroke: '#555', 'stroke-width': 9, 'stroke-linecap': 'round' }),
        wireShape([[30, y - 1], [l1[0], y - 1], l1], 'black', { width: 2.5 }),
        wireShape([[30, y + 2], [n[0], y + 2], n], 'white', { width: 2.5 }),
        s('text', { x: 12, y: y + 20, class: 'mk small', 'text-anchor': 'start' }, L.fieldCable.label)
      )
    );
  }

  // Components
  const comps = g('comps');
  for (const c of circuit.components) {
    const lay = L.components[c.id];
    if (!lay) continue;
    const st = solution.status[c.id] ?? {};
    const body = s('g', { class: 'comp', 'data-comp': c.id }, PAINTERS[c.type](c, lay, st));
    if (sel?.type === 'component' && sel.id === c.id) {
      body.prepend(s('rect', { x: lay.x - 5, y: lay.y - 5, width: lay.w + 10, height: lay.h + 10, rx: 6, class: 'hl-box' }));
    }
    comps.append(body);
  }
  svg.append(comps);

  // Wires, then wire number markers near each end (like heat-shrink sleeves)
  const wires = g('wires');
  const tags = g('tags');
  for (const w of circuit.wires) {
    const wl = L.wires[w.id];
    const from = screwPoint(L, w.from, wl.fromScrew);
    const to = screwPoint(L, w.to, wl.toScrew);
    const pts = [from, ...wl.via, to];
    const highlighted = sel?.type === 'wire' && sel.id === w.number;
    wires.append(wireShape(pts, w.color, { highlighted, wireNumber: w.number }));
    for (const p of [pointAlong(pts, 16), pointAlong([...pts].reverse(), 16)]) {
      tags.append(wireTag(p, w.number, highlighted));
    }
  }
  svg.append(wires, tags);

  // Terminal screws on top so they are easy to tap
  const terms = g('terms');
  for (const c of circuit.components) {
    const lay = L.components[c.id];
    if (!lay) continue;
    for (const [t, pts] of Object.entries(lay.terminals)) {
      for (const p of pts) terms.append(screw(p, ref(c.id, t)));
    }
  }
  svg.append(terms);

  // Meter leads
  for (const lead of ['red', 'black']) {
    const t = ui.probes[lead];
    if (t) svg.append(probeMarker(screwPoint(L, t, 0), lead));
  }
  return svg;
}

function screwPoint(L, terminalRef, screwIndex = 0) {
  const dot = terminalRef.indexOf('.');
  const lay = L.components[terminalRef.slice(0, dot)];
  const pts = lay.terminals[terminalRef.slice(dot + 1)];
  return pts[Math.min(screwIndex ?? 0, pts.length - 1)];
}

function wireTag([x, y], number, highlighted) {
  const w = Math.max(16, number.length * 6 + 6);
  return s('g', { class: 'wire-tag', 'data-wire': number },
    s('rect', { x: x - w / 2, y: y - 6, width: w, height: 12, rx: 2, fill: highlighted ? 'var(--hl)' : '#fffbe6', stroke: '#555', 'stroke-width': 0.8 }),
    s('text', { x, y: y + 3.5, class: 'wn' }, number)
  );
}
