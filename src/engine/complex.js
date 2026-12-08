// Complex numbers, used as "phasors" for AC.
// A phasor is a voltage or current written as a size (magnitude) and a timing
// angle (phase). DC is just a phasor with no imaginary part.
// Keeping everything complex from day one means single-phase and 3-phase AC
// (120 degrees apart) work later without rewriting the solver.

export const cx = (re, im = 0) => ({ re, im });

export const cadd = (a, b) => cx(a.re + b.re, a.im + b.im);
export const csub = (a, b) => cx(a.re - b.re, a.im - b.im);
export const cneg = (a) => cx(-a.re, -a.im);
export const cmul = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
export const cdiv = (a, b) => {
  const d = b.re * b.re + b.im * b.im;
  return cx((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};

/** Size of a phasor. For an AC voltage phasor this is the RMS value a meter shows. */
export const cabs = (a) => Math.hypot(a.re, a.im);

/** Build a phasor from a size and an angle in degrees, e.g. polar(120, 0). */
export const polar = (mag, deg = 0) => {
  const r = (deg * Math.PI) / 180;
  return cx(mag * Math.cos(r), mag * Math.sin(r));
};
