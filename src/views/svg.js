// Small helpers for building SVG drawings in code.

const NS = 'http://www.w3.org/2000/svg';

/** s('rect', { x: 0, y: 0 }, child, child...) makes an SVG element. */
export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v !== null && v !== undefined && v !== false) el.setAttribute(k, v);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === 'string' || typeof child === 'number' ? String(child) : child);
  }
  return el;
}

export const pointsAttr = (pts) => pts.map(([x, y]) => `${x},${y}`).join(' ');

/** Wire insulation colors. */
export const WIRE_COLORS = {
  black: '#1d1d1d',
  white: '#f4f4f0',
  red: '#c62828',
  blue: '#1f5fd1',
  'white-blue': '#f4f4f0', // drawn with a blue stripe on top
  green: '#2e7d32',
};

/** A point a given distance along a polyline, starting from its first point. */
export function pointAlong(pts, dist) {
  let left = dist;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[i + 1];
    const len = Math.hypot(x2 - x1, y2 - y1);
    if (left <= len && len > 0) return [x1 + ((x2 - x1) * left) / len, y1 + ((y2 - y1) * left) / len];
    left -= len;
  }
  return pts[pts.length - 1];
}

/** A drawn wire: dark edge, colored insulation, optional stripe, highlight, and a wide invisible tap area. */
export function wireShape(pts, color, { highlighted, wireNumber, width = 3 } = {}) {
  const p = pointsAttr(pts);
  const common = { points: p, fill: 'none', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  return s(
    'g',
    { class: 'wire', 'data-wire': wireNumber },
    highlighted ? s('polyline', { ...common, stroke: 'var(--hl)', 'stroke-width': width + 7, opacity: 0.85 }) : null,
    s('polyline', { ...common, stroke: '#000', 'stroke-width': width + 1.4, opacity: 0.55 }),
    s('polyline', { ...common, stroke: WIRE_COLORS[color] ?? '#888', 'stroke-width': width }),
    color === 'white-blue'
      ? s('polyline', { ...common, stroke: WIRE_COLORS.blue, 'stroke-width': width / 2, 'stroke-dasharray': '5 5' })
      : null,
    s('polyline', { ...common, stroke: 'transparent', 'stroke-width': 16, class: 'hit' })
  );
}

/** Red or black meter lead tip drawn on a terminal. */
export function probeMarker([x, y], lead) {
  const fill = lead === 'red' ? '#e53935' : '#222';
  return s(
    'g',
    { class: 'probe', 'pointer-events': 'none' },
    s('circle', { cx: x, cy: y, r: 9, fill: 'none', stroke: fill, 'stroke-width': 3 }),
    s('circle', { cx: x, cy: y, r: 3, fill }),
    s('line', { x1: x + 6, y1: y - 6, x2: x + 18, y2: y - 18, stroke: fill, 'stroke-width': 4, 'stroke-linecap': 'round' })
  );
}
