import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { mapEspnMatch } from '../src/modules/score/mappers/espn-match.js';

const persib = JSON.parse(readFileSync('test/fixtures/espn-summary-persib-ft.json', 'utf8'));

/** Copy of the Persib summary with a different status. */
function withStatus(type, extra = {}) {
  const copy = structuredClone(persib);
  copy.header.competitions[0].status = { ...extra, type: { ...copy.header.competitions[0].status.type, ...type } };
  return copy;
}

test('maps the finished Persib summary', () => {
  assert.deepEqual(mapEspnMatch(persib, '401912753'), {
    id: '401912753', home: 3, away: 1, status: 'FT', minute: null, homeTeam: 'Persib Bandung', awayTeam: 'FC Seoul',
  });
});

test('rejects a summary of another event', () => {
  assert.equal(mapEspnMatch(persib, '1'), null);
  assert.equal(mapEspnMatch({}, '401912753'), null);
  assert.equal(mapEspnMatch(null, '401912753'), null);
});

test('maps every status', () => {
  const status = (type, extra) => mapEspnMatch(withStatus(type, extra), '401912753').status;
  assert.equal(status({ name: 'STATUS_SCHEDULED', state: 'pre' }), 'Scheduled');
  assert.equal(status({ name: 'STATUS_FIRST_HALF', state: 'in' }), 'LIVE');
  assert.equal(status({ name: 'STATUS_HALFTIME', state: 'in' }), 'HT');
  assert.equal(status({ name: 'STATUS_FINAL_AET', state: 'post' }), 'AET');
  assert.equal(status({ name: 'STATUS_POSTPONED', state: 'post' }), 'Cancelled');
  assert.equal(status({ name: 'STATUS_CANCELED', state: 'post' }), 'Cancelled');
  assert.equal(status({ name: 'STATUS_ABANDONED', state: 'post' }), 'Cancelled');
});

test('a shootout keeps the match score', () => {
  const live = mapEspnMatch(withStatus({ name: 'STATUS_FINAL_PEN', state: 'post' }), '401912753');
  assert.equal(live.status, 'PENS');
  assert.deepEqual([live.home, live.away], [3, 1]);
});

test('shows the clock only while live', () => {
  const minute = (type, clock) => mapEspnMatch(withStatus(type, { displayClock: clock }), '401912753').minute;
  assert.equal(minute({ name: 'STATUS_SECOND_HALF', state: 'in' }, "67'"), '67');
  assert.equal(minute({ name: 'STATUS_FIRST_HALF', state: 'in' }, "45'+2'"), '45+2');
  assert.equal(minute({ name: 'STATUS_FIRST_HALF', state: 'in' }, ''), null);
  assert.equal(minute({ name: 'STATUS_FULL_TIME', state: 'post' }, "90'+4'"), null);
});
