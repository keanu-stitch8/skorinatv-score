import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultPolling, parsePolling, resolvePolling, settleMsOf } from '../src/modules/config/lib/polling.js';

test('empty fields keep the defaults; score and stats keep each source\'s own', () => {
  assert.deepEqual(defaultPolling, { scheduledSeconds: 30, scoreSeconds: null, statsSeconds: null, lineupSeconds: 60, afterFtMinutes: 60 });
  assert.deepEqual(parsePolling({}).value, defaultPolling);
  assert.deepEqual(parsePolling({ scoreSeconds: ' ', statsSeconds: '' }).value, defaultPolling);
  assert.equal(settleMsOf(defaultPolling), 60 * 60_000);
});

test('numbers within range are saved, others are refused', () => {
  const { value } = parsePolling({ scheduledSeconds: '45', scoreSeconds: 8, statsSeconds: '15', lineupSeconds: '120', afterFtMinutes: '0' });
  assert.deepEqual(value, { scheduledSeconds: 45, scoreSeconds: 8, statsSeconds: 15, lineupSeconds: 120, afterFtMinutes: 0 });
  assert.equal(settleMsOf(value), 0);
  const { errors } = parsePolling({ scoreSeconds: '2', statsSeconds: '1.5', lineupSeconds: 'x', afterFtMinutes: '999' });
  assert.deepEqual(errors, {
    scoreSeconds: 'Isi 5–60 detik.', statsSeconds: 'Isi 10–120 detik.', lineupSeconds: 'Isi 30–600 detik.', afterFtMinutes: 'Isi 0–180 menit.',
  });
});

test('a stored value out of range falls back to the default', () => {
  assert.deepEqual(resolvePolling(null), defaultPolling);
  assert.deepEqual(resolvePolling({ scoreSeconds: 1, lineupSeconds: 90 }), { ...defaultPolling, lineupSeconds: 90 });
});
