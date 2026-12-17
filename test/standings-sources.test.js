import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { aseanTeamIds } from '../src/modules/score/mappers/asean-page.js';
import { parseAseanStandings } from '../src/modules/standings/mappers/asean-standings.js';
import { standingsSubtitle } from '../src/modules/standings/mappers/betsapi-standings.js';
import { parseIleagueStandings } from '../src/modules/standings/mappers/ileague-standings.js';

const aseanTable = readFileSync('test/fixtures/asean-standings-acc.html', 'utf8');
const aseanDetails = readFileSync('test/fixtures/asean-details-persib-shan-ft.html', 'utf8');
const ileagueTable = readFileSync('test/fixtures/ileague-table-super-league.html', 'utf8');

test('the ASEAN match page names both teams by site ID, home first', () => {
  assert.deepEqual(aseanTeamIds(aseanDetails), { homeId: '4hz9pkq1g1xwg6m8769runh4l', awayId: '6lftnp492fre8o9m1x6oftqny' });
  assert.deepEqual(aseanTeamIds('<html></html>'), { homeId: null, awayId: null });
});

test('the ASEAN standings page gives the group of the active match, its top four qualifying', () => {
  const table = parseAseanStandings(aseanTable, aseanTeamIds(aseanDetails));
  assert.deepEqual([table.title, table.group, table.round, table.rows.length], ['SHOPEE CUP™', 'B', { current: 4, max: null }, 7]);
  const { logoUrl, ...first } = table.rows[0];
  assert.deepEqual(first, {
    pos: 1, teamId: '9bq1u6a6r5cennzu581mh2910', team: "Johor Darul Ta'zim", played: 4, win: 3, draw: 1, loss: 0,
    goalsFor: 14, goalsAgainst: 1, goalDiff: 13, points: 10, zone: 'up', highlight: false,
  });
  assert.match(logoUrl, /^https:\/\/content\.aseanutdfc\.com\/.*9bq1u6a6r5cennzu581mh2910-\d+\.png$/);
  assert.deepEqual(table.rows.filter((row) => row.highlight).map((row) => row.team), ['Persib', 'Shan United']);
  assert.deepEqual(table.rows.map((row) => row.zone), ['up', 'up', 'up', 'up', null, null, null]);
  assert.equal(parseAseanStandings(aseanTable, { homeId: 'nobody', awayId: null }), null);
  assert.equal(parseAseanStandings('<html></html>', aseanTeamIds(aseanDetails)), null);
});

test('the I.League table: 18 clubs, both teams of the match picked by name, the bottom three relegated', () => {
  const table = parseIleagueStandings(ileagueTable, 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_');
  assert.deepEqual([table.title, table.group, table.round, table.rows.length], ['BRI SUPER LEAGUE 2026-27', null, { current: 15, max: null }, 18]);
  const { logoUrl, ...persib } = table.rows[3];
  assert.deepEqual(persib, {
    pos: 4, teamId: 'PERSIB BANDUNG', team: 'PERSIB BANDUNG', played: 13, win: 8, draw: 1, loss: 4,
    goalsFor: 26, goalsAgainst: 16, goalDiff: 10, points: 25, zone: null, highlight: true,
  });
  assert.match(logoUrl, /^https:\/\/assets\.ileague\.id\/.+\.png$/);
  assert.deepEqual(table.rows.filter((row) => row.highlight).map((row) => row.team), ['PERSIB BANDUNG', 'PSS SLEMAN']);
  assert.ok(table.rows.some((row) => row.team === 'JAVA UNITED FC (-2)'));
  assert.deepEqual(table.rows.map((row) => row.zone).slice(14), [null, 'down', 'down', 'down']);
  assert.equal(standingsSubtitle(table), 'Musim 2026-27 · Pekan 15');
  assert.equal(parseIleagueStandings('<html></html>', null), null);
});
