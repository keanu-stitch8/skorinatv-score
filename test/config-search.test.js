import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { searchBetsapi } from '../src/modules/config/search/betsapi-search.js';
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

const betsEvent = JSON.parse(readFileSync('test/fixtures/betsapi-search-lion-city-persib.json', 'utf8')).results[0];

function event(id, kickoff, status) {
  return { ...betsEvent, id, time: String(Date.parse(kickoff) / 1000), time_status: status };
}

function betsPage(results = [], page = 1, total = results.length) {
  return Response.json({ success: 1, results, pager: { page, per_page: 50, total } });
}

function mockBetsapi(t, reply = () => betsPage(), now = '2026-12-18T09:00:00Z') {
  const token = process.env.BETSAPI_TOKEN;
  process.env.BETSAPI_TOKEN = 'test-only';
  t.after(() => {
    if (token === undefined) delete process.env.BETSAPI_TOKEN;
    else process.env.BETSAPI_TOKEN = token;
    delete globalThis[Symbol.for('skorina-tv.search.betsapi')];
  });
  const calls = [];
  t.mock.method(Date, 'now', () => Date.parse(now));
  t.mock.method(globalThis, 'fetch', async (url) => {
    const kind = url.pathname.split('/').pop();
    const day = url.searchParams.get('day');
    const page = url.searchParams.get('page');
    calls.push({ kind, day, page, url });
    return reply(kind, day, Number(page));
  });
  return calls;
}

test('BetsAPI selects UTC days by endpoint and calls inplay only for today in WIB', async (t) => {
  const calls = mockBetsapi(t);
  for (const [date, expected] of [
    ['2026-12-17', ['ended/20261216', 'ended/20261217']],
    ['2026-12-18', ['ended/20261217', 'ended/20261218', 'inplay', 'upcoming/20261218']],
    ['2026-12-19', ['ended/20261218', 'upcoming/20261218', 'upcoming/20261219']],
    ['2026-12-20', ['upcoming/20261219', 'upcoming/20261220']],
  ]) {
    assert.deepEqual(await searchBetsapi(date), { results: [] });
    assert.deepEqual(calls.map(({ kind, day }) => day ? `${kind}/${day}` : kind).sort(), expected);
    for (const { kind, day, url } of calls) {
      assert.equal(url.origin + url.pathname, `https://api.b365api.com/v1/events/${kind}`);
      assert.deepEqual(Object.fromEntries(url.searchParams), {
        sport_id: '1', skip_esports: '1', token: 'test-only', ...(kind === 'inplay' ? {} : { day, page: '1' }),
      });
    }
    calls.length = 0;
  }
});

test('BetsAPI filters both UTC days at midnight WIB, sorts, maps statuses and prefers live over upcoming', async (t) => {
  const calls = mockBetsapi(t, (kind, day) => {
    if (kind === 'inplay') return betsPage([event('2', '2026-12-17T20:00Z', '1'), event(9, '2026-12-17T16:59:59Z', 1)]);
    if (kind === 'ended') return betsPage([
      event(1, '2026-12-17T17:00Z', '3'), event(8, '2026-12-17T10:00Z', 3),
    ]);
    if (day === '20261217') return betsPage([event(2, '2026-12-17T20:00Z', 0)]);
    return betsPage([
      event(7, '2026-12-18T17:00Z', 0), event(6, '2026-12-18T16:59:59Z', 99),
      event(4, '2026-12-18T04:30Z', '4'), event(5, '2026-12-18T05:00Z', 5),
      event(3, '2026-12-18T00:00Z', '0'), event('bad', '2026-12-18T10:00Z', 0),
    ]);
  }, '2026-12-17T20:10Z');
  const { results } = await searchBetsapi('2026-12-18');
  assert.deepEqual(calls.map(({ kind }) => kind).sort(), ['ended', 'inplay', 'upcoming', 'upcoming']);
  assert.deepEqual(results.map(({ id, status }) => [id, status]), [
    ['1', 'Selesai'], ['2', 'Live'], ['3', 'Belum mulai'], ['4', 'Ditunda'], ['5', 'Dibatalkan'], ['6', ''],
  ]);
  assert.deepEqual(results[1], {
    id: '2', home: 'Lion City Sailors FC', away: 'Persib Bandung', league: 'ASEAN Club Championship',
    kickoffUtc: '2026-12-17T20:00:00.000Z', status: 'Live',
  });
  const previous = await searchBetsapi('2026-12-17');
  assert.deepEqual(previous.results.map(({ id }) => id), ['8']);
});

test('BetsAPI fetches page two and caps each UTC day at eight pages', async (t) => {
  const calls = mockBetsapi(t, (kind, day, page) => {
    if (day === '20261217') return betsPage(page === 2 ? [event(2, '2026-12-17T10:00Z', 3)] : [], page, 51);
    return betsPage(page === 8 ? [event(1, '2026-12-16T20:00Z', 3)] : [], page, 999);
  });
  const { results } = await searchBetsapi('2026-12-17');
  assert.deepEqual(results.map(({ id }) => id), ['1', '2']);
  const pages = (day) => calls.filter((call) => call.day === day).map((call) => Number(call.page)).sort();
  assert.deepEqual(pages('20261216'), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(pages('20261217'), [1, 2]);
});

test('BetsAPI shares a whole date for 60 seconds and checks the token even on cache hits', async (t) => {
  const calls = mockBetsapi(t);
  const now = Date.now();
  const search = () => searchBetsapi('2026-12-17');
  await Promise.all([search(), search()]);
  assert.equal(calls.length, 2);
  Date.now.mock.mockImplementation(() => now + 59_999);
  await search();
  assert.equal(calls.length, 2);
  Date.now.mock.mockImplementation(() => now + 60_000);
  await search();
  assert.equal(calls.length, 4);
  delete process.env.BETSAPI_TOKEN;
  assert.deepEqual(await search(), { error: 'Isi BETSAPI_TOKEN di environment server dulu.' });
  assert.equal(calls.length, 4);
});

test('BetsAPI returns a later page error without partial or cached results', async (t) => {
  let fail = true;
  const calls = mockBetsapi(t, (kind, day, page) => {
    if (day === '20261209') return betsPage();
    if (page === 1) return betsPage([betsEvent], page, 51);
    return fail ? new Response('', { status: 503 }) : betsPage([], page, 51);
  });
  assert.deepEqual(await searchBetsapi('2026-12-10'), { error: 'BetsAPI mengembalikan HTTP 503.' });
  fail = false;
  assert.equal((await searchBetsapi('2026-12-10')).results[0].id, '13575567');
  assert.equal(calls.length, 6);
});
