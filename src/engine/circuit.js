// Loads a circuit from its JSON file and checks it for mistakes.
//
// A circuit file lists:
//   components  each part: id (CB1, PS1...), type, terminals, ratings (params)
//   wires       each wire: wire number, which terminal it starts and ends on, color
//   panel       where everything sits on the panel drawing
//   schematic   where everything sits on the schematic drawing
// Both drawings use the same ids, which is what lets them highlight each other.

import { MODELS } from './models.js';

/** Terminal reference string, e.g. "CB1.2" or "PL1.X1". This is a solver node. */
export const ref = (componentId, terminalId) => `${componentId}.${terminalId}`;

export function splitRef(terminalRef) {
  const dot = terminalRef.indexOf('.');
  return { componentId: terminalRef.slice(0, dot), terminalId: terminalRef.slice(dot + 1) };
}

export function loadCircuit(json) {
  const problems = [];
  const componentById = new Map();
  const nodes = [];
  const referenceNodes = [];

  for (const c of json.components) {
    if (componentById.has(c.id)) problems.push(`Duplicate component id ${c.id}`);
    const model = MODELS[c.type];
    if (!model) {
      problems.push(`${c.id}: unknown component type "${c.type}"`);
      continue;
    }
    if (model.terminals) {
      for (const t of model.terminals) {
        if (!c.terminals.includes(t)) problems.push(`${c.id} (${c.type}) is missing terminal ${t}`);
      }
    }
    componentById.set(c.id, c);
    for (const t of c.terminals) nodes.push(ref(c.id, t));
    if (model.referenceTerminal) referenceNodes.push(ref(c.id, model.referenceTerminal));
  }

  const nodeSet = new Set(nodes);
  const wireIds = new Set();
  const wiresByNumber = new Map();
  for (const w of json.wires) {
    if (wireIds.has(w.id)) problems.push(`Duplicate wire id ${w.id}`);
    wireIds.add(w.id);
    for (const end of [w.from, w.to]) {
      if (!nodeSet.has(end)) problems.push(`Wire ${w.id} (${w.number}) lands on ${end}, which does not exist`);
    }
    if (!wiresByNumber.has(w.number)) wiresByNumber.set(w.number, []);
    wiresByNumber.get(w.number).push(w);
  }

  if (problems.length) throw new Error(`Circuit "${json.id}" has problems:\n- ${problems.join('\n- ')}`);

  return {
    id: json.id,
    title: json.title,
    components: json.components,
    componentById,
    wires: json.wires,
    wiresByNumber,
    nodes,
    referenceNodes,
    panel: json.panel,
    schematic: json.schematic,
  };
}

/** Starting state of every part (breaker on or off, etc.), copied from the JSON. */
export function initialState(circuit) {
  const components = {};
  for (const c of circuit.components) components[c.id] = { ...(c.initialState ?? {}) };
  return { components };
}

/** Human-readable terminal name: "TB1-1" for terminal blocks, "PL1 X1" for others. */
export function terminalLabel(circuit, terminalRef) {
  const { componentId, terminalId } = splitRef(terminalRef);
  const c = circuit.componentById.get(componentId);
  if (c?.type === 'terminal_block') return `${componentId}-${terminalId}`;
  return `${componentId} ${terminalId}`;
}
