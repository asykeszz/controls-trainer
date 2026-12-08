// One shared "app state" box. Anything that changes it calls set(); every
// screen part that subscribed gets told and redraws. This is how a tap in the
// schematic lights up the same part on the panel: both read the same box.

export function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) };
      for (const fn of listeners) fn(state);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
