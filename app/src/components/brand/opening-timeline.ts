/**
 * Timing of the opening (launch screen → sign-in), in ms from the moment the native splash is
 * hidden. Pure data: the app (sign-in-opening.tsx) and the browser preview
 * (scripts/opening-preview.mjs) both read it, so the preview plays the real timings.
 *
 * The story: the camera in the logo wakes up (its iris blinks), looks around the yard (the
 * view cone sweeps left, right, back), and the house settles. Then, one thing at a time: the
 * logo glides to its place → the tile behind it pops in → the screen turns to the app's
 * colours → the name rises → the form and the legal line fade up.
 */

/** Cubic-bezier control points (x1, y1, x2, y2), as CSS and Reanimated's Easing.bezier take them. */
export type Bezier = readonly [number, number, number, number];

export const EASE_OUT: Bezier = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT: Bezier = [0.45, 0, 0.55, 1];
/** Back easing with a slight overshoot (the badge pop and the house settling). */
export const BACK_OUT: Bezier = [0.34, 1.56, 0.64, 1];

export const OPENING = {
  /** The traced vector mark replaces the identical launch image. Short, so there's never a gap. */
  handoff: { at: 0, dur: 60 },
  /** The iris closes and opens again (closing, a beat shut, opening). */
  blink: { at: 0, close: 140, hold: 30, open: 150 },
  /** The view cone sweeps left, right and back, pivoting at the lens. Degrees. */
  look: { at: 320, left: 170, right: 230, back: 150, angle: 16 },
  /** The house squashes a little from its base and springs back. */
  settle: { at: 870, down: 90, up: 150, scaleY: 0.93, scaleX: 1.04 },
  /** The logo moves from the middle of the screen to its place above the form. */
  glide: { at: 1110, dur: 440 },
  /** The tile behind the logo: only after the glide has finished, never during it. */
  badge: { at: 1550, dur: 280, from: 0.6, fadeDur: 90 },
  /** Launch-screen night fades to the app's own background (light or dark). */
  background: { at: 1550, dur: 260 },
  name: { at: 1760, dur: 260, rise: 14 },
  form: { at: 1940, dur: 320, rise: 18 },
} as const;

/** When the last thing has finished: about 2.3 s. */
export const OPENING_TOTAL = OPENING.form.at + OPENING.form.dur;

/** The mark's size at rest, on its tile, in points (the tile is smaller: the grid has margin). */
export const REST_MARK = 128;
export const REST_TILE = 96;
export const REST_TILE_RADIUS = 26;
