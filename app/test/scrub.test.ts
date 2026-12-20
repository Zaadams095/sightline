import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nearestFrame, previewFrameTime } from '../src/util/scrub.ts';

test('preview picture times come from Frigate file names', () => {
  assert.equal(previewFrameTime('preview_front_door-1765600000.123456.webp'), 1765600000.123456);
  // Camera names may contain dashes; the time is after the last one.
  assert.equal(previewFrameTime('preview_side-yard-1765600000.webp'), 1765600000);
  assert.ok(Number.isNaN(previewFrameTime('thumbnail.webp')));
});

test('nearest preview picture, only when close enough', () => {
  const frames = [{ time: 100 }, { time: 130 }, { time: 200 }];
  assert.equal(nearestFrame(frames, 120)?.time, 130);
  assert.equal(nearestFrame(frames, 101)?.time, 100);
  assert.equal(nearestFrame(frames, 400), null);
  assert.equal(nearestFrame([], 100), null);
});
