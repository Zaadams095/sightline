import { BACK_OUT, type Bezier, EASE_IN_OUT, EASE_OUT, OPENING } from './opening-timeline.ts';

/**
 * Every animated value of the opening at one moment (`ms` since it started). Pure math with
 * no React Native, marked as worklets so the app runs it on the UI thread each frame, and
 * the browser preview runs the very same code, so both move identically.
 */
export interface OpeningFrame {
  /** Launch image (raster) on top of the vector mark: 1 → 0 during the handoff. */
  raster: number;
  /** Iris: 0 open … 1 shut (scale of the dark lid) and the blades' turn in degrees. */
  lid: number;
  bladesDeg: number;
  /** View cone's turn around the lens, degrees (negative = to the left). */
  beamDeg: number;
  /** House squash from its base. */
  houseX: number;
  houseY: number;
  /** 0 in the middle of the screen … 1 at rest above the form. */
  glide: number;
  /** Tile behind the logo: scale (overshoots a little) and opacity. 0 opacity = not drawn. */
  badgeScale: number;
  badgeOpacity: number;
  /** Launch-screen night over the app's background: 1 → 0. */
  night: number;
  /** App name and form: 0 hidden … 1 in place. */
  name: number;
  form: number;
}

/** y of a CSS-style cubic-bezier at progress x (solved for x by bisection, exact enough for 60 fps). */
export function bezierAt(b: Bezier, x: number): number {
  'worklet';
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const [x1, y1, x2, y2] = b;
  const at = (a1: number, a2: number, t: number) => 3 * a1 * t * (1 - t) * (1 - t) + 3 * a2 * t * t * (1 - t) + t * t * t;
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 24; i++) {
    t = (lo + hi) / 2;
    if (at(x1, x2, t) < x) lo = t;
    else hi = t;
  }
  return at(y1, y2, t);
}

/** Progress 0…1 of a step starting at `at` lasting `dur`, eased. */
function step(ms: number, at: number, dur: number, ease?: Bezier): number {
  'worklet';
  const p = Math.min(1, Math.max(0, (ms - at) / dur));
  return ease ? bezierAt(ease, p) : p;
}

const lerp = (a: number, b: number, p: number) => {
  'worklet';
  return a + (b - a) * p;
};

export function openingFrame(ms: number): OpeningFrame {
  'worklet';
  const o = OPENING;

  // Blink: close, hold, open.
  const closeP = step(ms, o.blink.at, o.blink.close, EASE_IN_OUT);
  const openP = step(ms, o.blink.at + o.blink.close + o.blink.hold, o.blink.open, EASE_IN_OUT);
  const lid = closeP * (1 - openP);

  // Look: left, right, back to the middle.
  const l1 = step(ms, o.look.at, o.look.left, EASE_IN_OUT);
  const l2 = step(ms, o.look.at + o.look.left, o.look.right, EASE_IN_OUT);
  const l3 = step(ms, o.look.at + o.look.left + o.look.right, o.look.back, EASE_OUT);
  const a = o.look.angle;
  const beamDeg = ms < o.look.at + o.look.left ? lerp(0, -a, l1) : ms < o.look.at + o.look.left + o.look.right ? lerp(-a, a, l2) : lerp(a, 0, l3);

  // Settle: squash down quickly, spring back up with a little overshoot.
  const down = step(ms, o.settle.at, o.settle.down, EASE_OUT);
  const up = step(ms, o.settle.at + o.settle.down, o.settle.up, BACK_OUT);
  const squash = down * (1 - up);

  const badgeP = step(ms, o.badge.at, o.badge.dur, BACK_OUT);

  return {
    raster: 1 - step(ms, o.handoff.at, o.handoff.dur),
    lid,
    bladesDeg: 40 * lid,
    beamDeg,
    houseX: lerp(1, o.settle.scaleX, squash),
    houseY: lerp(1, o.settle.scaleY, squash),
    glide: step(ms, o.glide.at, o.glide.dur, EASE_OUT),
    badgeScale: ms < o.badge.at ? o.badge.from : lerp(o.badge.from, 1, badgeP),
    badgeOpacity: step(ms, o.badge.at, o.badge.fadeDur),
    night: 1 - step(ms, o.background.at, o.background.dur, EASE_IN_OUT),
    name: step(ms, o.name.at, o.name.dur, EASE_OUT),
    form: step(ms, o.form.at, o.form.dur, EASE_OUT),
  };
}
