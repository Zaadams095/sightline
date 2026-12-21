/**
 * The night scene behind the logo on the sign-in screen, as plain numbers. The app draws it
 * (auth/sign-in-hero-art.tsx) and so does the browser preview (scripts/opening-preview.mjs).
 *
 * It's drawn on a W × H grid and scaled to cover the hero, pinned to the hero's bottom edge,
 * so the horizon keeps the same distance above the logo on every screen size.
 */
export const HERO = {
  W: 390,
  H: 540,
  /** The planet: a huge circle whose top edge is the horizon. */
  R: 640,
  HORIZON: 210,
  /** The violet dawn behind the horizon. */
  dawn: { rx: 330, ry: 175, lift: -6 },
  /** How bright it all is: the dawn's centre and middle, the rim, a soft bloom round the rim, and its white top line. */
  glow: { core: 1, mid: 0.55, rimWidth: 2.5, bloomWidth: 12, bloomOpacity: 0.4, shine: 1 },
} as const;

/** The planet's centre (below the grid). */
export const HERO_CY = HERO.HORIZON + HERO.R;

/** Fixed, hand-placed stars (x, y, radius, opacity): the same sky every time. */
export const HERO_STARS: readonly (readonly [number, number, number, number])[] = [
  [34, 62, 1.1, 0.55],
  [72, 128, 0.8, 0.35],
  [108, 38, 0.9, 0.45],
  [146, 96, 1.2, 0.3],
  [188, 24, 0.7, 0.5],
  [226, 74, 1, 0.4],
  [262, 132, 0.8, 0.3],
  [300, 46, 1.2, 0.55],
  [336, 104, 0.9, 0.4],
  [362, 30, 0.7, 0.35],
  [18, 168, 0.8, 0.25],
  [372, 176, 0.9, 0.25],
  [128, 160, 0.6, 0.25],
  [244, 170, 0.6, 0.2],
];
