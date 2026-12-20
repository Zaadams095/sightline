/** A preview picture this far from the requested moment is still "the same moment". */
export const FRAME_SLACK_SEC = 90;

/** The preview picture closest to `time`, if one is close enough to stand for it. */
export function nearestFrame<F extends { time: number }>(frames: F[], time: number): F | null {
  let best: F | null = null;
  for (const f of frames) {
    if (!best || Math.abs(f.time - time) < Math.abs(best.time - time)) best = f;
  }
  return best && Math.abs(best.time - time) <= FRAME_SLACK_SEC ? best : null;
}

/** Frigate names preview pictures preview_<camera>-<unix time>.webp. */
export function previewFrameTime(name: string): number {
  const m = /-(\d+(?:\.\d+)?)\.\w+$/.exec(name);
  return m ? Number(m[1]) : NaN;
}
