/**
 * Layout math for the vertical recordings timeline (components/playback/vertical-timeline.tsx).
 * Newest is at the top: a moment t sits (end - t) * pxPerSec below the top of the day.
 */

/** Tick spacings to choose from, in seconds. */
const STEPS = [60, 120, 300, 600, 900, 1800, 3600, 7200, 10800];

/** How often to draw a tick and how often to label one, so marks are neither crowded nor sparse. */
export function tickStep(pxPerSec: number): { every: number; labelEvery: number } {
  const every = STEPS.find((s) => s * pxPerSec >= 14) ?? STEPS[STEPS.length - 1];
  const labelEvery = STEPS.find((s) => s % every === 0 && s * pxPerSec >= 44) ?? STEPS[STEPS.length - 1];
  return { every, labelEvery };
}

/** Tick times between start and end, newest first, each marked whether it gets a label. */
export function ticks(start: number, end: number, pxPerSec: number, tzOffsetSec = 0): { t: number; label: boolean }[] {
  const { every, labelEvery } = tickStep(pxPerSec);
  const out: { t: number; label: boolean }[] = [];
  // Align to local clock times (12:00, 12:10 …), not to UTC.
  const first = Math.floor((end + tzOffsetSec) / every) * every - tzOffsetSec;
  for (let t = first; t >= start; t -= every) out.push({ t, label: (t + tzOffsetSec) % labelEvery === 0 });
  return out;
}

export interface ThumbGroup<E> {
  /** Distance from the top of the day, in px. */
  y: number;
  /** The event whose picture is shown (the most important in the group). */
  lead: E;
  count: number;
}

/**
 * Events close enough that their pictures would overlap share one picture (the most important
 * one, alerts first), with a count, like a stack of photos.
 */
export function groupThumbs<E extends { startTime: number; severity?: string }>(
  events: E[],
  end: number,
  pxPerSec: number,
  minGapPx: number,
): ThumbGroup<E>[] {
  const sorted = [...events].sort((a, b) => b.startTime - a.startTime);
  const groups: ThumbGroup<E>[] = [];
  for (const e of sorted) {
    const y = (end - e.startTime) * pxPerSec;
    const last = groups[groups.length - 1];
    if (last && y - last.y < minGapPx) {
      last.count++;
      if (e.severity === 'alert' && last.lead.severity !== 'alert') last.lead = e;
    } else {
      groups.push({ y, lead: e, count: 1 });
    }
  }
  return groups;
}

export type ObjectKind = 'person' | 'vehicle' | 'animal' | 'package' | 'doorbell' | 'other';

const KINDS: Record<string, ObjectKind> = {
  person: 'person',
  face: 'person',
  car: 'vehicle',
  truck: 'vehicle',
  motorcycle: 'vehicle',
  bicycle: 'vehicle',
  bus: 'vehicle',
  boat: 'vehicle',
  vehicle: 'vehicle',
  license_plate: 'vehicle',
  dog: 'animal',
  cat: 'animal',
  bird: 'animal',
  horse: 'animal',
  deer: 'animal',
  bear: 'animal',
  animal: 'animal',
  package: 'package',
  amazon: 'package',
  ups: 'package',
  fedex: 'package',
  usps: 'package',
  doorbell: 'doorbell',
};

/** The kind of thing an event is about, for its icon (a ring beats a person beats a car …). */
export function objectKind(objects: string[]): ObjectKind {
  const kinds = new Set(objects.map((o) => KINDS[o.toLowerCase()] ?? 'other'));
  for (const k of ['doorbell', 'person', 'package', 'animal', 'vehicle'] as const) if (kinds.has(k)) return k;
  return 'other';
}
