import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fetchBetsTable } from '../src/modules/score/api/betsapi.js';
import { panelHeight, rowType, rowHeight as standingsRowHeight } from '../src/modules/standings/lib/standings-layout.js';
import { readStandings } from '../src/modules/standings/lib/standings-cache.js';
import { standingsColumns, toVmixStandingsRow } from '../src/modules/standings/mappers/vmix-standings.js';
import { formatGoalDiff, mapBetsapiStandings, standingsSubtitle } from '../src/modules/standings/mappers/betsapi-standings.js';

const acc = JSON.parse(readFileSync('test/fixtures/betsapi-table-acc-26-27.json', 'utf8')).results;
const league = JSON.parse(readFileSync('test/fixtures/betsapi-table-super-league-26-27.json', 'utf8')).results;

test('fetchBetsTable asks v2 league/table and returns its results', async (t) => {
  process.env.BETSAPI_TOKEN = 'fixture-only';
  delete globalThis[Symbol.for('skorina-tv.betsapi')];
  let reply = () => Response.json({ success: 1, results: acc });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/v2/league/table');
    assert.equal(new URL(url).searchParams.get('league_id'), '38026');
    return reply();
  });
  const ok = await fetchBetsTable('38026');
  assert.equal(ok.ok, true);
  assert.equal(ok.results.overall.tables.length, 2);
  reply = () => Response.json({ success: 1, results: [] });
  assert.equal((await fetchBetsTable('38026')).ok, false);
});

test('the group holding a team of the active match is picked, both teams highlighted', () => {
  const b = mapBetsapiStandings(acc, { homeId: '12629', awayId: '9613' });
  assert.deepEqual([b.title, b.group, b.round], ['ASEAN Club Championship 26/27', 'B', { current: 4, max: 6 }]);
  assert.equal(b.rows.length, 7);
  assert.deepEqual(b.rows.filter((row) => row.highlight).map((row) => row.team), ['Johor Darul Takzim', 'Persib Bandung']);
  assert.deepEqual(b.rows.map((row) => row.zone), ['up', 'up', 'up', 'up', null, null, null]);
  const a = mapBetsapiStandings(acc, { homeId: 384693 });
  assert.equal(a.group, 'A');
  assert.deepEqual(a.rows.filter((row) => row.highlight).map((row) => row.team), ['Borneo FC']);
  assert.equal(mapBetsapiStandings(acc, { homeId: '1', awayId: '2' }), null);
});

test('a league with one table: every column, zones and the CDN logo', () => {
  const table = mapBetsapiStandings(league, { homeId: '12629' });
  assert.deepEqual(table.rows[0], {
    pos: 1, teamId: '395388', team: 'Dewa United FC', logoUrl: 'https://assets.b365api.com/images/team/b/800032.png',
    played: 15, win: 10, draw: 3, loss: 2, goalsFor: 31, goalsAgainst: 15, goalDiff: 16, points: 33, zone: 'up', highlight: false,
  });
  assert.deepEqual([table.rows[3].team, table.rows[3].highlight, table.rows[3].played], ['Persib Bandung', true, 13]);
  assert.deepEqual(table.rows.slice(14).map((row) => row.zone), [null, 'down', 'down', 'down']);
  assert.deepEqual([table.title, table.group, table.round], ['Super League 26/27', null, { current: 15, max: 34 }]);
  assert.equal(mapBetsapiStandings(league, {}).rows.length, 18);
});

test('subtitle and signed goal difference', () => {
  // The competition already stands at the top left: the subtitle only adds season, group and round.
  assert.equal(standingsSubtitle(mapBetsapiStandings(league, {})), 'Musim 26/27 · Pekan 15');
  assert.equal(standingsSubtitle(mapBetsapiStandings(acc, { homeId: '12629' })), 'Musim 26/27 · Grup B · Pekan 4');
  assert.equal(standingsSubtitle({ title: 'Cup', group: null, round: null }), '');
  assert.equal(standingsSubtitle(null), '');
  assert.deepEqual([formatGoalDiff(13), formatGoalDiff(0), formatGoalDiff(-3)], ['+13', '0', '-3']);
});

test('odd rows are dropped; nothing to show is null', () => {
  const row = { pos: '1', team: { id: '7', name: 'Solo FC', image_id: '' }, win: '1', draw: '0', loss: '0', goalsfor: '2', goalsagainst: '0', points: '3' };
  const one = mapBetsapiStandings({ overall: { tables: [{ name: 'Cup', rows: [row, { pos: 'x' }, null] }] } }, {});
  assert.deepEqual([one.title, one.group, one.round, one.rows.length, one.rows[0].logoUrl], ['Cup', null, null, 1, null]);
  assert.equal(mapBetsapiStandings(undefined, {}), null);
  assert.equal(mapBetsapiStandings({ overall: { tables: [{ name: 'Cup', rows: [] }] } }, {}), null);
});

test('the vMix row always has 223 columns', () => {
  const standings = mapBetsapiStandings(acc, { homeId: '12629' });
  const row = toVmixStandingsRow({ standings });
  assert.deepEqual(Object.keys(row), standingsColumns);
  assert.equal(standingsColumns.length, 3 + 20 * 11);
  assert.deepEqual([row['title.Text'], row['league.Text'], row['subtitle.Text']], ['KLASEMEN', 'ASEAN Club Championship 26/27', 'Musim 26/27 · Grup B · Pekan 4']);
  assert.deepEqual(
    ['pos', 'team', 'played', 'win', 'draw', 'loss', 'gf', 'ga', 'gd', 'points'].map((name) => row[`row1-${name}.Text`]),
    ['1', 'Johor Darul Takzim', '3', '3', '0', '0', '14', '1', '+13', '9'],
  );
  assert.equal(row['row1-logo.Source'], 'https://assets.b365api.com/images/team/b/3327.png');
  assert.deepEqual([row['row7-points.Text'], row['row7-gd.Text'], row['row8-team.Text']], ['0', '-13', '']);

  const empty = toVmixStandingsRow({ standings: null });
  assert.deepEqual(Object.keys(empty), standingsColumns);
  assert.deepEqual(Object.entries(empty).filter(([, value]) => value !== ''), [['title.Text', 'KLASEMEN']]);
});

test('standings are read once per 10 minutes; a failure keeps the last table and retries after a minute', async () => {
  delete globalThis[Symbol.for('skorina-tv.standings')];
  let calls = 0;
  let next = { standings: { rows: [1] }, error: null };
  const load = async () => { calls += 1; return next; };
  assert.deepEqual(await readStandings('e1', load, { now: 0 }), next);
  await readStandings('e1', load, { now: 599_999 });
  assert.equal(calls, 1);
  next = { standings: null, error: 'down' };
  assert.deepEqual(await readStandings('e1', load, { now: 600_000 }), { standings: { rows: [1] }, error: 'down' });
  await readStandings('e1', load, { now: 659_999 });
  assert.equal(calls, 2);
  next = { standings: { rows: [2] }, error: null };
  assert.deepEqual(await readStandings('e1', load, { now: 660_000 }), next);
  assert.equal(calls, 3);
  const thrown = await readStandings('e2', async () => { throw new Error('x'); }, { now: 0 });
  assert.deepEqual(thrown, { standings: null, error: 'BetsAPI belum bisa dihubungi.' });
});

test('each source keeps its own interval; a failure is retried after retryMs', async () => {
  delete globalThis[Symbol.for('skorina-tv.standings')];
  let calls = 0;
  let next = { standings: { rows: [1] }, error: null };
  const load = async () => { calls += 1; return next; };
  const options = (now) => ({ ttlMs: 60_000, retryMs: 30_000, now });
  await readStandings('asean:x', load, options(0));
  await readStandings('asean:x', load, options(59_999));
  assert.equal(calls, 1);
  next = { standings: null, error: 'down' };
  assert.deepEqual(await readStandings('asean:x', load, options(60_000)), { standings: { rows: [1] }, error: 'down' });
  await readStandings('asean:x', load, options(89_999));
  assert.equal(calls, 2);
  await readStandings('asean:x', load, options(90_000));
  assert.equal(calls, 3);
});

test('rows fill the panel up to 100 px, and text grows with them', () => {
  // 770 panel area under the title − 4 border − 2×10 padding − 44 column header = 702.
  assert.deepEqual([18, 7, 20, 0].map(standingsRowHeight), [39, 100, 35, 100]);
  assert.deepEqual(rowType(39), { number: 31, team: 24, points: 34, logo: 32 });
  assert.deepEqual(rowType(100), { number: 56, team: 42, points: 62, logo: 80 });
  assert.deepEqual(rowType(35), rowType(39));
  assert.equal(panelHeight(18, 39), 770);
  assert.equal(panelHeight(7, 100), 768);
});
