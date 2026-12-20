import assert from 'node:assert/strict';
import { test } from 'node:test';

import { groupThumbs, objectKind, ticks, tickStep } from '../src/util/vtimeline.ts';

test('time marks stay readable at every zoom', () => {
  assert.deepEqual(tickStep(0.12), { every: 120, labelEvery: 600 });
  assert.deepEqual(tickStep(1.2), { every: 60, labelEvery: 60 });
  const { every, labelEvery } = tickStep(0.04);
  assert.ok(every * 0.04 >= 14 && labelEvery * 0.04 >= 44);
});

test('marks run newest first on local clock times', () => {
  // UTC-5: local 10:10 is 15:10 UTC.
  const tz = -5 * 3600;
  const end = Date.UTC(2026, 9, 8, 15, 15) / 1000;
  const m = ticks(end - 3600, end, 0.12, tz);
  assert.equal(m[0].t, Date.UTC(2026, 9, 8, 15, 14) / 1000);
  assert.ok(m.every((x, i) => i === 0 || x.t < m[i - 1].t));
  const labelled = m.filter((x) => x.label).map((x) => new Date((x.t + tz) * 1000).getUTCMinutes());
  assert.ok(labelled.every((min) => min % 10 === 0));
});

test('nearby events share one picture, alerts first', () => {
  const ev = (id: string, startTime: number, severity = 'detection') => ({ id, startTime, severity });
  const g = groupThumbs([ev('a', 1000), ev('b', 990, 'alert'), ev('c', 500)], 1000, 1, 52);
  assert.equal(g.length, 2);
  assert.equal(g[0].count, 2);
  assert.equal(g[0].lead.id, 'b');
  assert.equal(g[1].y, 500);
});

test('event icon kind', () => {
  assert.equal(objectKind(['car', 'person']), 'person');
  assert.equal(objectKind(['dog']), 'animal');
  assert.equal(objectKind(['doorbell', 'person']), 'doorbell');
  assert.equal(objectKind([]), 'other');
});
