import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ageLabel, lineupHealth, scoreHealth, statsHealth } from '../src/modules/score/lib/source-health.js';

const now = Date.parse('2026-12-17T12:30:00.000Z');
const ago = (seconds) => new Date(now - seconds * 1000).toISOString();
const live = { status: 'LIVE' };

test('ageLabel reads seconds, then minutes and seconds, then minutes', () => {
  assert.equal(ageLabel(ago(2), now), '2 dtk lalu');
  assert.equal(ageLabel(ago(198), now), '3 mnt 18 dtk lalu');
  assert.equal(ageLabel(ago(3600), now), '60 mnt lalu');
  assert.equal(ageLabel(null, now), null);
});

test('score health: manual, paused, error, waiting, late only while live, final', () => {
  const base = { source: 'betsapi', polling: true, error: null, checkedAt: ago(3), interval: 5, score: live };
  assert.equal(scoreHealth({ ...base, source: null }, now).state, 'off');
  assert.equal(scoreHealth(base, now).state, 'ok');
  assert.equal(scoreHealth({ ...base, polling: false }, now).state, 'paused');
  assert.deepEqual(scoreHealth({ ...base, error: 'BetsAPI 500' }, now), { state: 'error', label: 'Error', detail: 'BetsAPI 500', age: '3 dtk lalu' });
  assert.equal(scoreHealth({ ...base, checkedAt: null }, now).state, 'waiting');
  // Three intervals without a successful read while live.
  assert.equal(scoreHealth({ ...base, checkedAt: ago(16) }, now).state, 'late');
  assert.equal(scoreHealth({ ...base, checkedAt: ago(16), score: { status: 'HT' } }, now).state, 'late');
  // Before kickoff the poll is slower, so an old read is not late.
  assert.equal(scoreHealth({ ...base, checkedAt: ago(600), score: { status: 'Scheduled' } }, now).state, 'ok');
  assert.equal(scoreHealth({ ...base, checkedAt: ago(600), score: { status: 'FT' } }, now).state, 'final');
});

test('stats health: none, loading, error with the last data age, waiting for kickoff, late, final', () => {
  const base = { source: 'ileague', available: true, error: null, successAt: ago(20), intervalMs: 30_000 };
  assert.equal(statsHealth({ source: null }, live, now).state, 'off');
  assert.equal(statsHealth({ source: null, pending: true }, live, now).state, 'waiting');
  assert.equal(statsHealth(base, live, now).state, 'ok');
  const failed = statsHealth({ ...base, error: 'I.League belum bisa dihubungi.', successAt: ago(198) }, live, now);
  assert.equal(failed.state, 'error');
  assert.equal(failed.age, '3 mnt 18 dtk lalu');
  assert.equal(statsHealth({ ...base, available: false, successAt: ago(5) }, { status: 'Scheduled' }, now).state, 'waiting');
  // I.League: 3 × 30 s. A source cached for less is judged against the 15-second page poll.
  assert.equal(statsHealth({ ...base, successAt: ago(91) }, live, now).state, 'late');
  assert.equal(statsHealth({ ...base, successAt: ago(40), intervalMs: 15_000 }, live, now).state, 'ok');
  assert.equal(statsHealth({ ...base, successAt: ago(600) }, { status: 'FT' }, now).state, 'final');
});

test('lineup health: none, not out yet, partial, complete, error', () => {
  const players = (count) => Array.from({ length: count }, (_, i) => ({ number: String(i + 1), name: `P${i}`, position: null }));
  const lineup = (home, away) => ({ home: { starters: players(home), substitutes: [] }, away: { starters: players(away), substitutes: [] } });
  assert.equal(lineupHealth({ source: null }, now).state, 'off');
  assert.deepEqual(lineupHealth({ source: 'asean', available: false, lineup: null, error: null, successAt: ago(30) }, now).label, 'Belum rilis');
  assert.deepEqual(lineupHealth({ source: 'asean', available: true, lineup: lineup(11, 11), error: null, successAt: ago(30) }, now),
    { state: 'ok', label: 'Lengkap', detail: 'Starter 11/11 · 11/11', age: '30 dtk lalu' });
  assert.deepEqual(lineupHealth({ source: 'asean', available: true, lineup: lineup(11, 0), error: null, successAt: ago(30) }, now).state, 'warn');
  assert.equal(lineupHealth({ source: 'betsapi', available: false, lineup: null, error: 'HTTP 500', successAt: null }, now).state, 'error');
});

test('score health follows the feed status when the operator holds a manual one', () => {
  const snapshot = { source: 'betsapi', polling: true, error: null, checkedAt: ago(600), interval: 5, score: { status: 'HT' }, live: { status: 'FT' } };
  assert.equal(scoreHealth(snapshot, now).state, 'final');
});
