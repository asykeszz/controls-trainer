# Controls Tech Trainer

A phone-friendly trainer for control panels, schematics and meter work. See SPEC.md for the goals and PLAN.md for the architecture.

Training aid only. Not a safety tool and not a substitute for site procedures, lockout/tagout, or a qualified person.

## Run it

Needs Node.js (already installed on this PC). In this folder:

```powershell
npm install      # first time only
npm run dev      # starts the game at http://localhost:5173
npm test         # runs the solver and meter checks
npm run build    # makes a plain static copy in dist/ for hosting later
```

## Where things live

- `content/circuits/` circuit files (parts, wires, panel layout, schematic layout). New circuits go here, no engine changes needed.
- `src/engine/` the electrical math and the meter.
- `src/views/` the panel and schematic drawings.
- `src/ui/`, `src/main.js` the screen and controls.
- `tests/` automated checks: known circuits must give known readings.

Anything marked VERIFY in the code or content is a modelling choice or unchecked fact, waiting for review against real manuals.
