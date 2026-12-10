import assert from 'node:assert/strict';
import { test } from 'node:test';
import { reactionColumns, toVmixReactionRow } from '../src/modules/reaction/mappers/vmix-reaction.js';

const origin = 'https://skorina-tv.vercel.app';
const hosts = [
  { name: 'Nap', ig: 'nanatakgentar' }, { name: 'Saldy', ig: 'saldy.soerianata' },
  { name: 'Edkur', ig: 'edi.kurnia' }, { name: 'Gilbran', ig: 'gibonrs' },
];
const match = {
  homeName: 'Lion City Sailors', awayName: 'Persib Bandung', hosts,
  homeLogoUrl: '/api/config/matches/m1/logo/home?v=1', awayLogoUrl: null,
};
const clockStart = '2026-12-02T08:50:34.000Z';
const now = Date.parse('2026-12-02T10:17:57Z');

test('a full row has every GT field in order', () => {
  const score = { home: 2, away: 1, status: 'LIVE', minute: '88', clockStart };
  const row = toVmixReactionRow({ match, score }, origin, now);
  assert.deepEqual(Object.keys(row), reactionColumns);
  assert.deepEqual(Object.entries(row), [
    ['host1-name.Text', 'NAP'], ['host1-ig.Text', '@nanatakgentar'],
    ['host2-name.Text', 'SALDY'], ['host2-ig.Text', '@saldy.soerianata'],
    ['host3-name.Text', 'EDKUR'], ['host3-ig.Text', '@edi.kurnia'],
    ['host4-name.Text', 'GILBRAN'], ['host4-ig.Text', '@gibonrs'],
    ['home-name.Text', 'Lion City Sailors'], ['away-name.Text', 'Persib Bandung'],
    ['home-score.Text', '2'], ['away-score.Text', '1'],
    ['home-logo.Source', 'https://skorina-tv.vercel.app/api/config/matches/m1/logo/home?v=1'], ['away-logo.Source', ''],
    ['match-clock.Text', '87 : 23'], ['match-additional-time.Text', ''], ['match-period.Text', 'SECOND HALF'],
  ]);
});

test('missing hosts and no match leave fields empty', () => {
  const score = { home: null, away: null, status: 'Scheduled', minute: null };
  const three = toVmixReactionRow({ match: { ...match, hosts: hosts.slice(0, 3) }, score }, origin, now);
  assert.equal(three['host4-name.Text'], '');
  assert.equal(three['host4-ig.Text'], '');

  const empty = toVmixReactionRow({ match: null, score }, origin, now);
  assert.equal(Object.keys(empty).length, 17);
  assert.equal(empty['host1-name.Text'], '');
  assert.equal(empty['home-name.Text'], '');
  assert.equal(empty['home-score.Text'], '–');
  assert.equal(empty['home-logo.Source'], '');
  assert.equal(empty['match-clock.Text'], '');
  assert.equal(empty['match-period.Text'], '');
});
