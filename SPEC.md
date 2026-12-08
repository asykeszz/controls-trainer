# Controls Tech Trainer: Build Spec

Owner: Andrew (automation controls tech). Purpose: a mobile-friendly, game-style trainer for electrical/control-panel components, schematic reading, and troubleshooting. Home learning project.

## Goals
- Learn what each component does, why it's there, how it's wired, and how it fails.
- Learn to read electrical schematics and trace wires between the schematic and the physical panel.
- Practice troubleshooting with a virtual multimeter, as in a real work order.
- Progressive levels. Each level targets specific components and unlocks codex entries.
- As accurate as possible. Every fact must be checkable.

## Platform
- Static web app (Vite + vanilla JS or React, SVG for panel and schematic views). No backend.
- Installable PWA, works offline, touch-first (phone portrait is the primary layout).
- Progress saved in localStorage (XP, unlocked levels, codex, best scores).
- All content (components, circuits, levels, faults) lives in JSON files, not hard-coded, so new levels can be added without touching engine code.

## Two linked views (core feature)
1. Panel view (default). A realistic top-down or front view of a control panel: DIN rail, wire duct, breakers, contactors, relays, power supply, PLC/I/O, terminal blocks, VFD, door-mounted pushbuttons and e-stop. Drawn as detailed SVG illustrations with labeled terminals and wire numbers. Tap a component to open its codex entry. Probe terminals with the virtual meter here.
2. Schematic view. An icon toggles to the electrical schematic (ladder/line-style diagram with wire numbers and cross-references) of the same panel. Both views share one circuit model, so a fault shows up in both.
3. Cross-highlighting. Tap a component or wire in either view and it highlights in the other. A "trace wire" mode follows a wire number from source to destination across the schematic and panel. Some levels require finding a wire or component on the panel using only the schematic ("find terminal X2 on the panel").

Visuals: use original SVG illustrations modeled on real panel layouts, not copied manufacturer photos or images. Do not use photos or schematics from my employer's equipment.

## Core pieces
1. Circuit model. Netlist of nodes + components. Steady-state solver only (no transient simulation): voltage at each node, continuity between nodes, current through loads. Supports 24VDC control, 120/240VAC single-phase, and 240V and 480V 3-phase power (levels specify which).
2. Component library (codex). Each entry: name, symbol (schematic) and picture (panel), what it does, why it's needed, how it's wired (terminal labels, e.g. A1/A2, L1/T1, 13/14), normal readings, common failure modes, and a `sources` field (manufacturer manual / standard) so facts can be verified.
3. Virtual multimeter. Modes: DC V, AC V, continuity, resistance, (later) clamp amps. Readings come from the solver. Wrong mode or wrong range gives realistic wrong results. Warn on probing a higher-voltage circuit in the wrong mode.
4. Fault injection. Weighted toward realistic causes: loose terminal, dirty/oxidized contact, blown fuse, tripped overload, loose or fatigued wire, dirty or misaligned sensor, failed relay coil, bad power supply, wrong wiring. Rare: hard component failure.
5. Work-order gameplay. Each level opens with a ticket ("Conveyor won't start"). Player probes, narrows down, picks the faulty component and cause, then does the fix. Scoring: correct diagnosis, number of probes, safety steps (lockout/tagout step before touching power circuits). After each level, an explanation of the fault and the logic path to it.
6. Wiring mode. Later levels have the player complete the wiring (drag wires between labeled terminals) before running the circuit.

## Level progression
1. Meter basics: 24VDC supply, breaker, lamp. DC vs AC, voltage vs continuity. Introduces panel vs schematic toggle.
2. Fuses and breakers (blown fuse, tripped breaker).
3. Pushbuttons, selector switches, e-stop: normally open vs normally closed.
4. Control relay: coil vs contacts, seal-in (start/stop) circuit.
5. Contactor + overload relay: motor start/stop, single-phase then 3-phase 240V.
6. Control transformer and DC power supply: line side vs load side, reading AC vs DC.
7. PLC inputs: sinking vs sourcing, sensors, dirty or loose input.
8. PLC outputs: relay vs transistor outputs, interposing relays, SSRs.
9. Safety relay and dual-channel e-stop circuits.
10. VFD: 3-phase in/out, fault codes, ground, control terminals. 480V introduced here.
11. Servo drive and robot cell: e-stop chain, power distribution.
12. Boss levels: multiple faults on a full panel, schematic-only navigation.

Difficulty rises by: more components, hidden faults, intermittent faults, multiple simultaneous faults, less hinting, and less schematic help (e.g., wire numbers hidden).

## Accuracy rules
- No fact enters the codex without a source field. Flag anything unverified as "VERIFY".
- Solver is covered by automated tests (known circuits give known voltages).
- Training aid only: not a safety tool and not a substitute for site procedures, lockout/tagout, or a qualified person.
- I review each level against real manuals and site schematics before it's considered done.

## Working method
1. Start in plan mode: propose architecture and a milestone list before writing code.
2. Milestone 1: solver + one circuit (level 1) with both panel and schematic views, cross-highlighting, and the virtual meter, with tests. Nothing else.
3. Milestone 2: codex panel + level flow + scoring. Milestone 3: PWA install + mobile polish. Then add levels one at a time.
4. Git commit after each working milestone.
5. After each change, explain the code in plain language.

## Open items
- Hosting: run on the home server later, or just open locally.
- Exact panel illustration style (flat vs more detailed); decide after the Milestone 1 mockup.
