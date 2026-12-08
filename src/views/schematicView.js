// Schematic view: the same circuit drawn as a line (ladder) diagram, from the
// circuit file's "schematic" layout. Symbols are drawn in a US (NFPA/JIC-like)
// style. Line numbers run down the left margin, wire numbers sit on each wire.
//
// It uses the same tags as the panel view (data-comp, data-term, data-wire),
// so tapping here selects exactly the same thing as tapping on the panel.

import { s, pointsAttr, probeMarker } from './svg.js';
import { ref } from '../engine/circuit.js';

const INK = '#1a1a1a';

function termDot([x, y], terminalRef, { open = false } = {}) {
  return s('g', { class: 'term', 'data-term': terminalRef },
    s('circle', { cx: x, cy: y, r: 3.2, fill: open ? '#fff' : INK, stroke: INK, 'stroke-width': 1.2 }),
    s('circle', { cx: x, cy: y, r: 12, fill: 'transparent', class: 'hit' })
  );
}

const SYMBOLS = {
  supply_feed(c, L) {
    return s('g', {},
      Object.entries(L.terminals).map(([t, [x, y]]) => s('text', { x, y: y - 8, class: 'sx' }, t))
    );
  },

  // Breaker: two contacts bridged by an arc. Open = arc lifted off the right contact.
  breaker(c, L, st) {
    const [[x1, y], [x2]] = [L.terminals['1'], L.terminals['2']];
    const mid = (x1 + x2) / 2;
    const arc = st.closed
      ? `M ${x1} ${y} Q ${mid} ${y - 18} ${x2} ${y}`
      : `M ${x1} ${y} Q ${mid - 4} ${y - 24} ${x2 - 2} ${y - 14}`;
    return s('g', {},
      s('path', { d: arc, fill: 'none', stroke: INK, 'stroke-width': 1.6 }),
      s('text', { x: mid, y: y - 22, class: 'sx tagtext' }, c.id),
      s('text', { x: x1, y: y + 14, class: 'sx tiny' }, '1'),
      s('text', { x: x2, y: y + 14, class: 'sx tiny' }, '2'),
      st.closed ? null : s('text', { x: mid, y: y + 14, class: 'sx tiny state' }, 'OFF')
    );
  },

  dc_power_supply(c, L, st) {
    const [x, y, w, h] = L.box;
    const pinLabel = { L: 'L', N: 'N', '+': '+V', '-': '−V' };
    return s('g', {},
      s('rect', { x, y, width: w, height: h, fill: '#fff', stroke: INK, 'stroke-width': 1.6 }),
      s('text', { x: x + w / 2, y: y + 34, class: 'sx tagtext' }, c.id),
      s('text', { x: x + w / 2, y: y + 48, class: 'sx tiny' }, '120 VAC IN'),
      s('text', { x: x + w / 2, y: y + 59, class: 'sx tiny' }, '24 VDC OUT'),
      Object.entries(L.terminals).map(([t, [tx, ty]]) => {
        const onSide = tx === x || tx === x + w;
        return s('text', { x: onSide ? (tx === x ? tx + 10 : tx - 10) : tx, y: onSide ? ty + 4 : ty - 6, class: 'sx tiny' }, pinLabel[t] ?? t);
      }),
      s('text', { x: x + w + 6, y: y + h + 12, class: 'sx tiny', 'text-anchor': 'start' }, st.outputOn ? 'DC OK' : '')
    );
  },

  terminal_block(c, L) {
    return s('g', {},
      Object.entries(L.terminals).map(([t, [x, y]]) => s('text', { x, y: y + 16, class: 'sx tiny' }, `${c.id}-${t}`))
    );
  },

  // Pilot light: circle with the lens color letter and light rays.
  pilot_light(c, L, st) {
    const [[x1, y], [x2]] = [L.terminals.X1, L.terminals.X2];
    const cx = (x1 + x2) / 2;
    const r = 11;
    const rays = [45, 135, 225, 315].map((deg) => {
      const a = (deg * Math.PI) / 180;
      return s('line', { x1: cx + Math.cos(a) * (r + 2), y1: y + Math.sin(a) * (r + 2), x2: cx + Math.cos(a) * (r + 7), y2: y + Math.sin(a) * (r + 7), stroke: INK, 'stroke-width': 1.2 });
    });
    const letter = (c.params.color ?? 'G')[0].toUpperCase();
    return s('g', {},
      s('line', { x1, y1: y, x2: cx - r, y2: y, stroke: INK, 'stroke-width': 1.6 }),
      s('line', { x1: cx + r, y1: y, x2: x2, y2: y, stroke: INK, 'stroke-width': 1.6 }),
      s('circle', { cx, cy: y, r, fill: st.lit ? '#b9f6c5' : '#fff', stroke: INK, 'stroke-width': 1.6 }),
      rays,
      s('text', { x: cx, y: y + 4, class: 'sx' }, letter),
      s('text', { x: cx, y: y - 22, class: 'sx tagtext' }, c.id),
      s('text', { x: x1, y: y + 14, class: 'sx tiny' }, 'X1'),
      s('text', { x: x2, y: y + 14, class: 'sx tiny' }, 'X2')
    );
  },
};

export function renderSchematic({ circuit, solution, ui }) {
  const L = circuit.schematic;
  const sel = ui.selection;
  const svg = s('svg', { viewBox: L.viewBox.join(' '), class: 'diagram schematic', role: 'img', 'aria-label': 'Schematic view' });
  const [, , vbw, vbh] = L.viewBox;
  svg.append(s('rect', { x: 0, y: 0, width: vbw, height: vbh, fill: '#fdfdf8' }));
  svg.append(s('text', { x: vbw / 2, y: 18, class: 'sx tagtext' }, L.title));

  // Line numbers in the left margin
  for (const ln of L.lineNumbers) {
    svg.append(s('text', { x: 14, y: ln.y + 4, class: 'sx tiny lineno' }, ln.n));
  }
  for (const n of L.notes ?? []) {
    svg.append(s('text', { x: n.at[0], y: n.at[1], class: 'sx tiny', 'text-anchor': n.anchor ?? 'middle' }, n.text));
  }

  // Wires
  const labels = [];
  for (const w of circuit.wires) {
    const wl = L.wires[w.id];
    const pts = [termPoint(L, w.from), ...wl.via, termPoint(L, w.to)];
    const highlighted = sel?.type === 'wire' && sel.id === w.number;
    const p = pointsAttr(pts);
    svg.append(
      s('g', { class: 'wire', 'data-wire': w.number },
        highlighted ? s('polyline', { points: p, fill: 'none', stroke: 'var(--hl)', 'stroke-width': 8, 'stroke-linejoin': 'round', opacity: 0.85 }) : null,
        s('polyline', { points: p, fill: 'none', stroke: INK, 'stroke-width': 1.6, 'stroke-linejoin': 'round' }),
        s('polyline', { points: p, fill: 'none', stroke: 'transparent', 'stroke-width': 16, class: 'hit' })
      )
    );
    labels.push(wireLabel(longestMidpoint(pts), w.number, highlighted));
  }

  // Symbols
  for (const c of circuit.components) {
    const lay = L.components[c.id];
    if (!lay) continue;
    const st = solution.status[c.id] ?? {};
    const g = s('g', { class: 'comp', 'data-comp': c.id }, SYMBOLS[c.type](c, lay, st));
    if (lay.box) {
      const [x, y, w, h] = lay.box;
      g.prepend(s('rect', { x, y, width: w, height: h, fill: 'transparent', class: 'hit' }));
    }
    if (sel?.type === 'component' && sel.id === c.id) {
      if (lay.box) {
        const [x, y, w, h] = lay.box;
        g.prepend(s('rect', { x: x - 5, y: y - 5, width: w + 10, height: h + 10, rx: 5, class: 'hl-box' }));
      } else {
        for (const [px, py] of Object.values(lay.terminals)) {
          g.prepend(s('circle', { cx: px, cy: py, r: 11, class: 'hl-box' }));
        }
      }
    }
    svg.append(g);
  }

  svg.append(...labels);

  // Terminal dots on top for tapping
  for (const c of circuit.components) {
    const lay = L.components[c.id];
    if (!lay) continue;
    for (const [t, p] of Object.entries(lay.terminals)) {
      svg.append(termDot(p, ref(c.id, t), { open: c.type === 'terminal_block' }));
    }
  }

  for (const lead of ['red', 'black']) {
    const t = ui.probes[lead];
    if (t) svg.append(probeMarker(termPoint(L, t), lead));
  }
  return svg;
}

function termPoint(L, terminalRef) {
  const dot = terminalRef.indexOf('.');
  return L.components[terminalRef.slice(0, dot)].terminals[terminalRef.slice(dot + 1)];
}

function longestMidpoint(pts) {
  let best = 0;
  let mid = pts[0];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (len > best) {
      best = len;
      mid = [(x1 + x2) / 2, (y1 + y2) / 2];
    }
  }
  return mid;
}

function wireLabel([x, y], number, highlighted) {
  const w = number.length * 6.5 + 6;
  return s('g', { class: 'wire-tag', 'data-wire': number },
    s('rect', { x: x - w / 2, y: y - 7, width: w, height: 13, fill: highlighted ? 'var(--hl)' : '#fdfdf8' }),
    s('text', { x, y: y + 3.5, class: 'sx tiny wnum' }, number)
  );
}
