import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mapMilklifeMatch, titleCase } from '../src/modules/score/mappers/milklife-match.js';

const id = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';
const payload = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8'));
const withData = (data) => ({ ...payload, data: { ...payload.data, ...data } });

test('maps the scheduled Indonesia vs Bhutan match', () => {
  assert.deepEqual(mapMilklifeMatch(payload, id), {
    id, home: 0, away: 0, status: 'Scheduled', minute: null, homeTeam: 'Indonesia', awayTeam: 'Bhutan',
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

test('title-cases team names', () => {
  assert.equal(titleCase('INDONESIA'), 'Indonesia');
  assert.equal(titleCase('  PAPUA NEW GUINEA '), 'Papua New Guinea');
  assert.equal(titleCase("SMP N 1 KUDUS"), 'Smp N 1 Kudus');
  assert.equal(titleCase(''), null);
});
