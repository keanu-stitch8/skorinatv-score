import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchEspn, toEspnResults } from '../src/modules/config/search/espn-search.js';
import { searchSportApi, toSportApiResults } from '../src/modules/config/search/sportapi-search.js';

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
