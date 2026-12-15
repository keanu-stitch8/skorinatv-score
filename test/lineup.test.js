import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { rowHeight } from '../src/modules/lineup/lib/lineup-layout.js';
import { groupByPosition } from '../src/modules/lineup/lib/positions.js';
import { mapBetsapiLineup } from '../src/modules/lineup/mappers/betsapi-lineup.js';
import { lineupColumns, toVmixLineupRow } from '../src/modules/lineup/mappers/vmix-lineup.js';
import { fetchBetsLineup } from '../src/modules/score/api/betsapi.js';

const payload = JSON.parse(readFileSync('test/fixtures/betsapi-lineup-persib-pss.json', 'utf8'));
const event = { extra: { home_manager: { name: 'Igor Tolic' }, away_manager: { name: 'Demerson Bruno Costa' } } };
const lineup = mapBetsapiLineup(payload.results, event);

test('starters run from the goalkeeper to the forwards, then by shirt number', () => {
  assert.deepEqual(lineup.home.starters.map(({ number, name }) => `${number} ${name}`), [
    '14 Teja Alam', '3 Gabriel Mutombo', '4 Julio Cesar De Freitas Filho', '48 Patricio Matricardi',
    '2 Eliano Reijnders', '17 Gakuto Notsuda', '18 Adam Alis', '33 Thom Haye', '40 Ikwan Tanamal',
    '9 Luka Menalo', '99 Balsa Sekulic',
  ]);
  assert.equal(lineup.away.starters[0].name, 'Safaat Romadhona');
  assert.deepEqual([lineup.home.substitutes.length, lineup.away.substitutes.length], [11, 10]);
  assert.deepEqual([lineup.home.coach, lineup.away.coach], ['Igor Tolic', 'Demerson Bruno Costa']);
});

test('no line-up yet is null; a missing coach or odd player does not break it', () => {
  assert.equal(mapBetsapiLineup([], event), null);
  assert.equal(mapBetsapiLineup(undefined, event), null);
  assert.equal(mapBetsapiLineup({ home: { startinglineup: [] }, away: { startinglineup: [] } }, event), null);
  const odd = mapBetsapiLineup({ home: { startinglineup: [{ player: { name: 'Solo' } }, { player: null }] } }, null);
  assert.deepEqual(odd.home, { starters: [{ number: '', name: 'Solo', position: null }], substitutes: [], coach: null });
  assert.deepEqual(odd.away, { starters: [], substitutes: [], coach: null });
});

test('players are grouped by position, unknown ones last', () => {
  const sizes = (players) => groupByPosition(players).map((group) => [group.label, group.players.length]);
  assert.deepEqual(sizes(lineup.home.starters), [['Kiper', 1], ['Bek', 3], ['Gelandang', 5], ['Penyerang', 2]]);
  assert.deepEqual(sizes(lineup.away.starters), [['Kiper', 1], ['Bek', 2], ['Gelandang', 3], ['Penyerang', 5]]);
  assert.deepEqual(sizes([{ position: 'Forward' }, { position: null }, { position: 'Coach' }]), [['Penyerang', 1], ['Lainnya', 2]]);
  assert.deepEqual(sizes([]), []);
});

test('both teams share the row height of the longer list, after their position headings', () => {
  const team = (...sizes) => sizes.map(([label, count]) => ({ label, players: Array(count).fill({}) }));
  const xi = team(['Kiper', 1], ['Bek', 4], ['Gelandang', 3], ['Penyerang', 3]);
  // 720 − 4 headings × 36 = 576 for 11 rows.
  assert.equal(rowHeight([xi, xi]), 52);
  // A bench without positions has no headings: 15 rows share all 720.
  assert.equal(rowHeight([team(['', 9]), team(['', 15])]), 48);
  assert.equal(rowHeight([team(['', 9]), team(['', 9])]), 56);
  assert.equal(rowHeight([[], []]), 56);
});

test('the vMix row always has every column', () => {
  const match = { homeName: 'Persib Bandung', awayName: 'PSS Sleman', homeLogoUrl: '/logo/home?v=1', awayLogoUrl: null };
  const row = toVmixLineupRow({ match, lineup }, 'https://skorina-tv.vercel.app');
  assert.deepEqual(Object.keys(row), lineupColumns);
  assert.equal(lineupColumns.length, 2 * (3 + 3 * 11 + 3 * 15));
  assert.equal(row['home-name.Text'], 'Persib Bandung');
  assert.equal(row['home-logo.Source'], 'https://skorina-tv.vercel.app/logo/home?v=1');
  assert.equal(row['away-logo.Source'], '');
  assert.equal(row['home-coach.Text'], 'Igor Tolic');
  assert.deepEqual([row['home-1-number.Text'], row['home-1-name.Text'], row['home-1-position.Text']], ['14', 'Teja Alam', 'Kiper']);
  assert.equal(row['home-11-name.Text'], 'Balsa Sekulic');
  assert.equal(row['away-sub-10-name.Text'] !== '', true);
  assert.equal(row['away-sub-11-name.Text'], '');

  const empty = toVmixLineupRow({ match: null, lineup: null }, 'https://skorina-tv.vercel.app');
  assert.deepEqual(Object.keys(empty), lineupColumns);
  assert.ok(Object.values(empty).every((value) => value === ''));
});

let reply;
beforeEach((t) => {
  process.env.BETSAPI_TOKEN = 'fixture-only';
  delete globalThis[Symbol.for('skorina-tv.betsapi')];
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/v1/event/lineup');
    assert.equal(new URL(url).searchParams.get('event_id'), '12391490');
    return reply();
  });
});

test('reads the object payload, the empty list and failures', async () => {
  reply = () => Response.json(payload);
  assert.deepEqual((await fetchBetsLineup('12391490')).lineup, payload.results);
  reply = () => Response.json({ success: 1, results: [] });
  assert.deepEqual(await fetchBetsLineup('12391490').then(({ ok, lineup: value }) => [ok, value]), [true, []]);
  reply = () => Response.json({ success: 1 });
  assert.equal((await fetchBetsLineup('12391490')).ok, false);
});
