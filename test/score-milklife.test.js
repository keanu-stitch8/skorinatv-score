import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mapMilklifeMatch, titleCase } from '../src/modules/score/mappers/milklife-match.js';

const id = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';
const payload = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8'));
const withData = (data) => ({ ...payload, data: { ...payload.data, ...data } });

test('maps the scheduled Indonesia vs Bhutan match', () => {
  assert.deepEqual(mapMilklifeMatch(payload, id), {
    id, home: 0, away: 0, status: 'Scheduled', minute: null, clockStart: null, homeTeam: 'Indonesia', awayTeam: 'Bhutan',
  });
});

test('rejects failed envelopes and other matches', () => {
  assert.equal(mapMilklifeMatch({ ...payload, status: 'error' }, id), null);
  assert.equal(mapMilklifeMatch(payload, '85041da9-3b71-4bb9-aa85-e44b376a390c'), null);
  assert.equal(mapMilklifeMatch(null, id), null);
});

test('maps every status', () => {
  const status = (data, previous) => mapMilklifeMatch(withData(data), id, previous).status;
  assert.equal(status({ status: 5, team1score: 1 }), 'LIVE');
  assert.equal(status({ status: 5, isBreak: 1 }), 'HT');
  assert.equal(status({ status: 6, team1score: 2, team2score: 1 }), 'FT');
  assert.equal(status({ status: 6, team1score: 1, team2score: 1, team1_penalty_score: 4, team2_penalty_score: 3 }), 'PENS');
  assert.equal(status({ status: 3 }, { id, status: 'LIVE' }), 'LIVE');
  assert.equal(status({ status: 3 }), 'Scheduled');
});

test('a live score comes from team1 and team2', () => {
  const live = mapMilklifeMatch(withData({ status: 5, team1score: 2, team2score: 1 }), id);
  assert.deepEqual([live.home, live.away, live.minute], [2, 1, null]);
});

test('the minute counts from the kickoff of the current half', () => {
  // Bhutan vs Indonesia, 2 Dec 2026: `starttime` is the first-half kickoff, `kickofTime` the second.
  const first = { status: 5, starttime: '2026-12-02T08:30:06.000Z', kickofTime: null };
  const second = { ...first, kickofTime: '2026-12-02T09:35:34.000Z' };
  const minute = (data, now) => mapMilklifeMatch(withData(data), id, null, Date.parse(`2026-12-02T${now}Z`)).minute;

  assert.equal(minute(first, '08:30:06'), '1');
  assert.equal(minute(first, '09:15:05'), '45');
  assert.equal(minute(first, '09:17:10'), '45+3');
  assert.equal(minute({ ...first, kickofTime: first.starttime }, '08:40:06'), '11');
  assert.equal(minute(second, '09:35:34'), '46');
  assert.equal(minute(second, '10:13:59'), '84');
  assert.equal(minute(second, '10:20:34'), '90+1');

  // A half that never ended in the feed, a kickoff in the future, no kickoff time, or a break: no minute.
  assert.equal(minute(first, '09:31:00'), null);
  assert.equal(minute(first, '08:29:00'), null);
  assert.equal(minute({ status: 5 }, '09:00:00'), null);
  assert.equal(minute({ ...first, isBreak: 1 }, '09:20:00'), null);
  assert.equal(minute({ ...second, status: 6 }, '10:20:34'), null);
});

test('the clock start is the kickoff, moved back 45 minutes in the second half', () => {
  const first = { status: 5, starttime: '2026-12-02T08:30:06.000Z', kickofTime: null };
  const start = (data, now) => mapMilklifeMatch(withData(data), id, null, Date.parse(`2026-12-02T${now}Z`)).clockStart;
  assert.equal(start(first, '08:40:00'), '2026-12-02T08:30:06.000Z');
  assert.equal(start({ ...first, kickofTime: '2026-12-02T09:35:34.000Z' }, '10:00:00'), '2026-12-02T08:50:34.000Z');
  assert.equal(start(first, '09:31:00'), null);
  assert.equal(start({ ...first, isBreak: 1 }, '09:20:00'), null);
});

test('title-cases team names', () => {
  assert.equal(titleCase('INDONESIA'), 'Indonesia');
  assert.equal(titleCase('  PAPUA NEW GUINEA '), 'Papua New Guinea');
  assert.equal(titleCase("SMP N 1 KUDUS"), 'Smp N 1 Kudus');
  assert.equal(titleCase(''), null);
});
