import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupMatches, readiness } from '../src/modules/config/lib/readiness.js';

const base = {
  id: 'm1', homeName: 'Persib Bandung', awayName: 'Johor Darul Ta\'zim', kickoffAt: '2026-12-17T12:00:00.000Z',
  scoreSource: 'betsapi', betsapiEventId: '12169692', statsSource: 'asean', aseanMatchId: 'd34y19', lineupSource: 'asean', standingsSource: 'asean',
  homeLogoUpdatedAt: '2026-12-15T00:00:00.000Z', awayLogoUpdatedAt: '2026-12-15T00:00:00.000Z',
  scoreArtworkUpdatedAt: '2026-12-15T00:00:00.000Z', artworkUpdatedAt: '2026-12-15T00:00:00.000Z', lineupArtworkUpdatedAt: null,
  hosts: [{ name: 'A', ig: 'a' }, { name: 'B', ig: 'b' }, { name: 'C', ig: 'c' }],
};

const byKey = (result) => Object.fromEntries(result.items.map((item) => [item.key, item]));

test('a match with sources, logos, artwork and hosts is ready', () => {
  const result = readiness(base);
  assert.deepEqual(result.items.map((item) => item.key), ['score', 'stats', 'lineup', 'standings', 'logo', 'artwork', 'host']);
  assert.deepEqual([result.ready, result.total], [7, 7]);
  const items = byKey(result);
  assert.equal(items.score.detail, 'BetsAPI');
  assert.equal(items.lineup.detail, 'ASEAN United FC');
  assert.deepEqual([items.standings.label, items.standings.detail], ['Klasemen', 'ASEAN United FC']);
  assert.deepEqual([items.score.tab, items.logo.tab, items.host.tab], ['data', 'tampilan', 'reaction']);
});

test('no stats, line-up or standings source is left out of the count', () => {
  const result = readiness({ ...base, scoreSource: 'manual', statsSource: null, lineupSource: null, standingsSource: null });
  const items = byKey(result);
  assert.equal(items.score.state, 'ok');
  assert.equal(items.score.detail, 'Manual');
  assert.deepEqual([items.stats.state, items.lineup.state, items.standings.state], ['off', 'off', 'off']);
  assert.equal(items.standings.detail, 'Tanpa klasemen');
  assert.deepEqual([result.ready, result.total], [4, 4]);
});

test('missing logos, artwork and hosts are warnings', () => {
  const result = readiness({ ...base, awayLogoUpdatedAt: null, artworkUpdatedAt: null, hosts: [] });
  const items = byKey(result);
  assert.deepEqual([items.logo.state, items.logo.detail], ['warn', '1 dari 2']);
  assert.deepEqual([items.artwork.state, items.artwork.detail], ['warn', 'Statistik belum ada']);
  assert.deepEqual([items.host.state, items.host.detail], ['warn', 'Belum diisi']);
  assert.deepEqual([result.ready, result.total], [4, 7]);

  const bare = byKey(readiness({ ...base, homeLogoUpdatedAt: null, awayLogoUpdatedAt: null, scoreArtworkUpdatedAt: null, artworkUpdatedAt: null }));
  assert.equal(bare.logo.detail, 'Belum ada');
  assert.equal(bare.artwork.detail, 'Skor dan statistik belum ada');
});

test('matches are grouped by WIB day: today, upcoming (soonest first), earlier (latest first)', () => {
  const now = new Date('2026-12-17T03:00:00.000Z'); // 17 Des 10.00 WIB
  const at = (id, kickoffAt) => ({ id, kickoffAt });
  const groups = groupMatches([
    at('old', '2026-11-25T12:15:00.000Z'),
    at('today-late', '2026-12-17T12:00:00.000Z'),
    at('yesterday', '2026-12-16T12:00:00.000Z'),
    at('next-week', '2026-12-24T12:00:00.000Z'),
    at('today-early', '2026-12-16T18:00:00.000Z'), // 17 Des 01.00 WIB
    at('tomorrow', '2026-12-18T12:00:00.000Z'),
  ], now);
  assert.deepEqual(groups.map((group) => [group.label, group.matches.map((match) => match.id)]), [
    ['Hari ini', ['today-early', 'today-late']],
    ['Akan datang', ['tomorrow', 'next-week']],
    ['Sebelumnya', ['yesterday', 'old']],
  ]);
  assert.deepEqual(groupMatches([at('old', '2026-11-25T12:15:00.000Z')], now).map((group) => group.label), ['Sebelumnya']);
});

test('the active match leads the list in its own group, out of its day group', () => {
  const now = new Date('2026-12-17T03:00:00.000Z'); // 17 Des 10.00 WIB
  const at = (id, kickoffAt) => ({ id, kickoffAt });
  const matches = [
    at('old', '2026-11-25T12:15:00.000Z'),
    at('yesterday', '2026-12-16T12:00:00.000Z'),
    at('tomorrow', '2026-12-18T12:00:00.000Z'),
  ];
  assert.deepEqual(groupMatches(matches, now, 'old').map((group) => [group.label, group.matches.map((match) => match.id)]), [
    ['Aktif', ['old']],
    ['Akan datang', ['tomorrow']],
    ['Sebelumnya', ['yesterday']],
  ]);
  assert.deepEqual(groupMatches(matches, now, 'missing').map((group) => group.label), ['Akan datang', 'Sebelumnya']);
});
