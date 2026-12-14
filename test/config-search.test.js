import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { searchBetsapi, toBetsapiResults } from '../src/modules/config/search/betsapi-search.js';
import { searchEspn, toEspnResults } from '../src/modules/config/search/espn-search.js';
import { searchSportApi, toSportApiResults } from '../src/modules/config/search/sportapi-search.js';

const milklifeId = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';
const otherId = '85041da9-3b71-4bb9-aa85-e44b376a390c';
const thirdId = 'ea76a59f-633e-4684-bffd-2c212cf89845';

const sportapiPayload = {
  success: true,
  data: [
    { id: 19234567, home_team: 'Indonesia W', away_team: 'Bhutan W', league_name: 'Internationals Women', kickoff_utc: '2026-11-29T12:00:00Z', status: 'Scheduled' },
    { id: 'bad', home_team: 'X', away_team: 'Y' },
  ],
};

const espnPayload = {
  events: [{
    id: '401936999',
    date: '2026-11-29T12:00Z',
    season: { slug: '2026-womens-international-friendly' },
    competitions: [{ competitors: [
      { homeAway: 'away', team: { displayName: 'Bhutan' } },
      { homeAway: 'home', team: { displayName: 'Indonesia' } },
    ] }],
  }],
};

test('maps SportAPI fixtures and drops invalid ids', () => {
  assert.deepEqual(toSportApiResults(sportapiPayload), [{
    id: '19234567', home: 'Indonesia W', away: 'Bhutan W', league: 'Internationals Women',
    kickoffUtc: '2026-11-29T12:00:00Z', status: 'Scheduled',
  }]);
  assert.equal(toSportApiResults({ success: false }), null);
});

test('maps ESPN events with home and away from the competitors', () => {
  assert.deepEqual(toEspnResults(espnPayload), [{
    id: '401936999', home: 'Indonesia', away: 'Bhutan', league: '2026-womens-international-friendly',
    kickoffUtc: '2026-11-29T12:00Z',
  }]);
  assert.equal(toEspnResults({}), null);
});

test('search results are cached for 60 seconds per date', async () => {
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return Response.json(String(url).includes('espn') ? espnPayload : sportapiPayload);
  };

  assert.equal((await searchSportApi('2026-11-29', 'key')).results.length, 1);
  assert.equal((await searchSportApi('2026-11-29', 'key')).results.length, 1);
  assert.equal((await searchEspn('2026-11-29')).results.length, 1);
  await searchEspn('2026-11-29');
  assert.equal(urls.length, 2);
  assert.ok(urls.some((url) => url.endsWith('/fixtures/date/2026-11-29')));
  assert.ok(urls.some((url) => url.endsWith('/scoreboard?dates=20261129')));

  assert.match((await searchSportApi('2026-11-30', null)).error, /SPORTAPI_KEY/);
});

test('search errors are reported and not cached', async () => {
  globalThis.fetch = async () => new Response('', { status: 429 });
  assert.match((await searchSportApi('2026-12-01', 'key')).error, /Kuota/);
  globalThis.fetch = async () => Response.json(sportapiPayload);
  assert.equal((await searchSportApi('2026-12-01', 'key')).results.length, 1);
});

test('maps a MilkLife match for the schedule step', async () => {
  const { toMilklifeResult } = await import('../src/modules/config/search/milklife-search.js');
  const payload = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8'));
  payload.data.lapangan = { nama: 'Supersoccer Arena' };
  assert.deepEqual(toMilklifeResult(payload, milklifeId), {
    id: milklifeId, home: 'Indonesia', away: 'Bhutan', kickoffAt: '2026-11-29T12:30:00.000Z',
    competition: "Fifa Match Day · Semi Final · Women's", venue: 'Supersoccer Arena', status: 'Scheduled',
  });
  assert.equal(toMilklifeResult({ status: 'error', code: 404 }, milklifeId), null);
});

test('looks up a MilkLife match by ID', async () => {
  const { searchMilklife } = await import('../src/modules/config/search/milklife-search.js');
  const payload = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8'));
  const original = globalThis.fetch;
  let requested;
  try {
    globalThis.fetch = async (url) => { requested = String(url); return Response.json(payload); };
    assert.equal((await searchMilklife(milklifeId.toUpperCase())).result.home, 'Indonesia');
    assert.match(requested, /vpertandingan\/4bbc36d4-78ac-4e26-9638-b2d87c5cb625\?collect=lapangan$/);
    globalThis.fetch = async () => Response.json({ status: 'error', code: 404 }, { status: 404 });
    assert.deepEqual(await searchMilklife(otherId), { notFound: true, error: 'Laga MilkLife tidak ditemukan.' });
    globalThis.fetch = async () => { throw new TypeError('fetch failed'); };
    assert.deepEqual(await searchMilklife(thirdId), { error: 'MilkLife belum bisa dihubungi.' });
  } finally {
    globalThis.fetch = original;
  }
});

test('ranks search results by team names', async () => {
  const { rankByTeams, teamTokens } = await import('../src/modules/config/lib/team-match.js');
  assert.deepEqual(teamTokens('Indonesia Women U-17'), ['indonesia']);
  assert.deepEqual(teamTokens('Atlético Madrid FC'), ['atletico', 'madrid']);
  const results = [
    { id: '1', home: 'Bhutan Women', away: 'Nepal Women' },
    { id: '2', home: 'Persib Bandung', away: 'FC Seoul' },
    { id: '3', home: 'Indonesia Women', away: 'Bhutan Women' },
    { id: '4', home: 'Arema', away: 'Persija' },
  ];
  const ranked = rankByTeams(results, 'Indonesia', 'Bhutan');
  assert.deepEqual(ranked.map((result) => result.id), ['3', '1', '2', '4']);
  assert.equal(ranked[0].best, true);
  assert.equal(ranked[1].best, undefined);
  assert.equal(results[2].best, undefined);
  assert.deepEqual(rankByTeams(results, '', '').map((result) => result.id), ['1', '2', '3', '4']);
  assert.equal(rankByTeams(results, 'Real Madrid', 'Barcelona').some((result) => result.best), false);
});

test('BetsAPI searches both teams on a required date, or reads a pasted ID directly', async (t) => {
  const payload = JSON.parse(readFileSync('test/fixtures/betsapi-search-lion-city-persib.json', 'utf8'));
  const detail = JSON.parse(readFileSync('test/fixtures/betsapi-view-lion-city-persib-ft.json', 'utf8'));
  const results = [{
    id: '13575567', home: 'Lion City Sailors FC', away: 'Persib Bandung',
    kickoffAt: '2026-12-10T11:30:00.000Z', competition: 'ASEAN Club Championship',
  }];
  assert.deepEqual(toBetsapiResults(payload), results);
  assert.equal(toBetsapiResults({ success: 0 }), null);
  const query = { home: 'Lion City', away: 'Persib', date: '2026-12-10' };
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(new URL(url));
    return Response.json(urls.length === 1 ? payload : detail);
  });
  delete process.env.BETSAPI_TOKEN;
  assert.deepEqual(await searchBetsapi(query), { error: 'Isi BETSAPI_TOKEN di environment server.' });
  assert.equal(urls.length, 0);
  process.env.BETSAPI_TOKEN = 'test-only';
  assert.deepEqual(await searchBetsapi(query), { results });
  assert.equal(urls[0].pathname, '/v1/events/search');
  assert.deepEqual(Object.fromEntries(urls[0].searchParams), {
    home: 'Lion City', away: 'Persib', sport_id: '1', time: '20261210', token: 'test-only',
  });
  assert.deepEqual(await searchBetsapi({ id: '13575567' }), { results });
  assert.equal(urls.length, 2);
  assert.equal(urls[1].pathname, '/v1/event/view');
  assert.equal(urls[1].searchParams.get('event_id'), '13575567');
});
