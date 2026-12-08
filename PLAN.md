# Controls Tech Trainer: Architecture and Milestones (proposal)

Status: PROPOSED, waiting for Andrew's OK. No code is written until approved.

## 1. Tech choices

| Choice | Pick | Why |
|---|---|---|
| Build tool | Vite | Fast local dev server, builds to plain static files you can drop on a home server later. |
| UI | Vanilla JavaScript (no React) | Fewer moving parts and easier to read line by line. SVG panels are drawn straight from JSON, which doesn't need React. |
| Graphics | Inline SVG, generated from JSON layout data | Both views are drawn by code from the same data, so they can't drift apart. |
| Tests | Vitest | Runs the solver against known circuits: "these inputs must give these voltages". |
| Storage | localStorage (from Milestone 2) | Progress stays on the device, no backend. |

## 2. Folder layout

```
controls-trainer/
  SPEC.md, PLAN.md
  content/                    <- all game content, JSON only
    components/               <- one file per component type (codex entries, M2)
    circuits/level01.json     <- netlist + panel layout + schematic layout
    levels/level01.json       <- work order, allowed faults, hints (M2)
  src/
    engine/
      circuit.js              <- loads circuit JSON into a model (nodes, parts, wires)
      solver.js               <- steady-state solver: node voltages, branch currents
      meter.js                <- virtual multimeter: turns solver results into a reading
    views/
      panelView.js            <- draws the panel (DIN rail, duct, devices, terminals, wire tags)
      schematicView.js        <- draws the ladder schematic (rungs, wire numbers, cross-refs)
      highlight.js            <- one shared "what is selected" store both views listen to
    ui/
      meterUI.js              <- meter face, mode dial, lead placement
      app.js                  <- wires it all together, view toggle
  tests/
    solver.test.js, meter.test.js, circuit.test.js
```

## 3. How the pieces fit

**One circuit model, two drawings.** The circuit JSON lists every component, its terminals (A1/A2, X1/X2, +V/-V, L/N, 1/2...), and every wire by wire number with its two ends. The panel view and the schematic view each have their own position data for the same IDs. Because both views draw from the same component IDs, terminal IDs, and wire numbers, tapping something in one view can highlight the matching thing in the other.

**Solver.** Modified nodal analysis, the same method SPICE uses, but steady-state only.
- Every wire end that is tied together becomes a node.
- Sources become voltage sources. Loads (lamp, coil) become resistances. A closed contact or breaker becomes a very small resistance, an open one is removed.
- Numbers are handled as phasors (magnitude + angle) from day one, so 120/240 VAC single-phase and 240/480 V three-phase can be added later without rewriting the solver. DC is just "angle 0, frequency 0".
- A node with no path to any source is marked *floating* rather than given a fake 0 V.
- Faults (later) are just changes to the model: a loose terminal is a high resistance, a blown fuse is an open, a failed coil is an open. The solver doesn't need to know about faults.

**Virtual meter.** Two leads (red, black) placed by tapping terminals, in either view.
- DC V / AC V: reads the voltage difference the solver found between the two nodes.
- Resistance / continuity: like a real meter, it injects a small test current with the circuit as found. If the circuit is live you get a warning and a meaningless reading, which teaches "check it's dead first".
- Wrong mode gives realistic wrong results (example: a DC-V reading on an AC circuit reads near 0). Any meter behavior I can't back with a source is flagged VERIFY in the code and in the codex, for your review.
- Auto-range by default, OL when out of range. Manual ranges come in a later milestone.

**Highlighting.** A small shared store holds "selected component / terminal / wire number". Both views subscribe to it. Tap a wire and the whole wire number lights up end to end in both views, which is the first version of trace-wire mode.

## 4. Milestones

**M1 (this one): solver + Level 1 circuit, both views, cross-highlight, meter, tests.**
- Level 1 circuit: 120 VAC feed → breaker CB1 → 24 VDC power supply PS1 → terminal block → door pilot light PL1 → back to 0 V.
  This covers DC vs AC (measure on both sides of the supply) and voltage vs continuity.
- Panel view (default) and schematic view, toggled by an icon.
- Tap a component or wire to cross-highlight in both views.
- Breaker handle you can switch on and off, so you can see the change in both views and on the meter.
- Virtual meter with DC V, AC V, resistance, continuity.
- Automated tests for the solver and meter.
- No codex, no work orders, no scoring, no saving progress, no PWA. That is M2/M3.

**M2: codex + level flow + scoring.** Codex panel (tap a component to open its entry, every fact with a source or VERIFY tag). Work-order ticket at level start, fault injection engine, diagnosis picker (component + cause), lockout/tagout step, scoring (diagnosis, probe count, safety), end-of-level explanation, localStorage progress.

**M3: PWA + mobile polish.** Installable, offline, phone portrait layout tuned, pinch-zoom/pan on the panel, build for the home server.

**M4 onward: one level per milestone, in the spec's order (2 through 12).** New engine features land with the level that first needs them:
- AC single-phase loads: Level 5. Three-phase 240 V: Level 5. 480 V: Level 10.
- NO/NC contacts and switch states: Level 3.
- Relay coils driving contacts (a coil energizing changes other parts): Level 4.
- Overload relay: Level 5. PLC I/O sinking/sourcing: Levels 7 and 8.
- Wiring mode (drag wires between terminals): proposed for Level 4, so you wire your first seal-in circuit.
- "Find terminal X on the panel using only the schematic" challenges: start at Level 2.
- Clamp amps, intermittent faults, multiple faults: Levels 10 to 12.

Each level is only "done" after your review against real manuals.

## 5. Decisions for you
1. Vanilla JS (recommended) vs React.
2. Is the Level 1 circuit above OK (120 VAC into the supply, so Level 1 shows AC and DC)? The spec says "24VDC supply, breaker, lamp" and this is my reading of it.
3. Illustration style: I'll do a moderately detailed style in M1 and you decide after seeing it, as the spec says.
