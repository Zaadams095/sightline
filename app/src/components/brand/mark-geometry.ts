/**
 * The Sightline mark as simple shapes on a 64-unit grid. The grid covers the whole launch
 * image (assets/images/splash-logo.png, 1536 px, so 1 unit = 24 px), and the shapes were
 * traced from that image, so drawn at the splash's size they land on the same pixels.
 *
 * Pure data (no React Native): the app's animated mark and the browser preview of the
 * opening (scripts/opening-preview.mjs) both draw from this.
 */

export const GRID = 64;

/** House outline, drawn as one round-capped stroke along its centre line. */
export const HOUSE = {
  d: 'M20.95 40 V31.6 C20.95 30.5 20.1 30.05 18.7 29.4 L32 18.2 L45.3 29.4 C43.9 30.05 43.05 30.5 43.05 31.6 V40',
  width: 3,
  /** Where it squashes from: the middle of its base. */
  base: { x: 32, y: 41.5 },
} as const;

/** The camera lens, hanging under the roof. */
export const LENS = {
  cx: 32,
  cy: 29.05,
  rim: 5.85,
  rimWidth: 0.4,
  body: 5.65,
  barrel: 4.6,
  glass: 3.7,
  /** The small dark hole in the middle of the aperture. */
  hole: 0.9,
} as const;

/** Six aperture blades: each is this shape turned by k × 60° around the lens centre. */
export const BLADE = 'M0 -3.55 Q1.9 -2.2 2.05 -0.25 L0.55 -0.75 Q0.4 -2.1 0 -3.55 Z';
export const BLADE_COUNT = 6;

/** The glint on the glass, upper left. */
export const GLINT = { cx: 29.9, cy: 26.9, rx: 0.8, ry: 0.45, rotate: -32 } as const;

/** What the camera sees: a cone from the lens centre, fading out, with an arc across it. */
export const BEAM = {
  apex: { x: 32, y: 29.05 },
  /** Half-width of the cone per unit of depth (traced: about 38.7° each side of straight down). */
  spread: 0.8,
  depth: 17,
  arc: { r: 12, halfAngleDeg: 32, width: 0.32 },
} as const;

/** The soft purple light behind the mark. */
export const GLOW = { cx: 32, cy: 25.5, r: 18 } as const;

export function beamPolygon(): string {
  const { apex, spread, depth } = BEAM;
  const y = apex.y + depth;
  const hw = depth * spread;
  return `${apex.x},${apex.y} ${apex.x - hw},${y} ${apex.x + hw},${y}`;
}

export function beamArc(): string {
  const { apex, arc } = BEAM;
  const a = (arc.halfAngleDeg * Math.PI) / 180;
  const x0 = apex.x - arc.r * Math.sin(a);
  const x1 = apex.x + arc.r * Math.sin(a);
  const y = apex.y + arc.r * Math.cos(a);
  return `M${x0.toFixed(2)} ${y.toFixed(2)} A${arc.r} ${arc.r} 0 0 0 ${x1.toFixed(2)} ${y.toFixed(2)}`;
}

/** A point on the grid in points, for a mark drawn `size` points wide. */
export const toPt = (units: number, size: number) => (units * size) / GRID;
