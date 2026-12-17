import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { fetchBetsEvent, readBetsQuota } from '../src/modules/score/api/betsapi.js';
import { liveClock, reactionClock } from '../src/modules/score/lib/periods.js';
import { mapBetsapiMatch } from '../src/modules/score/mappers/betsapi-match.js';
import { emptyState, pollableKey, pollFixture, recheckDue, toSnapshot } from '../src/modules/score/services/score-service.js';
import { mapBetsapiStats } from '../src/modules/stats/mappers/betsapi-stats.js';

const fixture = (name) => JSON.parse(readFileSync(`test/fixtures/betsapi-view-${name}.json`, 'utf8')).results[0];
const ft = fixture('lion-city-persib-ft');
const first = fixture('psim-arema-1h');
const added = fixture('psim-arema-1h-added');
const ht = fixture('psim-arema-ht');
const match = { ...seedMatch, scoreSource: 'betsapi', statsSource: 'betsapi', betsapiEventId: first.id };
const now = Date.parse('2026-12-14T09:12:35Z');
const map = (event) => mapBetsapiMatch(event, event.id, null, now);
const timer = (tm, ts, tt = '1', md = 1) => map({ ...first, timer: { tm, ts, tt, md } });
const headers = {
  'x-ratelimit-limit': '3600', 'x-ratelimit-remaining': '3241', 'x-ratelimit-reset': String(now / 1000 + 600),
};
const respond = (event) => Response.json({ success: 1, results: [event] }, { headers });

let time;
let reply;
let requests;
beforeEach((t) => {
  process.env.BETSAPI_TOKEN = 'fixture-only+secret';
  delete process.env.BETSAPI_POLL_SECONDS;
  delete globalThis[Symbol.for('skorina-tv.betsapi')];
  time = now;
  requests = [];
  reply = () => respond(first);
  t.mock.method(Date, 'now', () => time);
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url: new URL(url), options });
    return reply();
  });
});

test('FT comes from ss and time_status, with both team names', () => {
  assert.deepEqual(map(ft), {
    id: '13575567', home: 3, away: 0, homeTeam: 'Lion City Sailors FC', awayTeam: 'Persib Bandung',
    status: 'FT', minute: null, clockStart: null, clockSeconds: null, lineup: false,
  });
  assert.equal(mapBetsapiMatch(ft, first.id), null);
  for (const ss of [null, '', '3:0', '3-0 (1-0)']) {
    const live = map({ ...ft, ss });
    assert.deepEqual([live.home, live.away], [null, null]);
  }
});

test('first-half seconds and added time stay in the first half', () => {
  const live = map(first);
  assert.equal(live.status, 'LIVE');
  assert.equal(live.minute, '42');
  assert.equal(Date.parse(live.clockStart), now - 2_555_000);
  assert.deepEqual(liveClock(live, now), { half: '1ST', time: '42:35', added: null });
  const stoppage = map(added);
  assert.equal(stoppage.minute, '45+2');
  assert.deepEqual(liveClock(stoppage, now), { half: '1ST', time: '45:00', added: '+2:19' });
});

test('the timer switches halves at HT, before the clock starts running again', () => {
  const half = map(ht);
  assert.deepEqual([half.status, half.clockStart, half.home, half.away], ['HT', null, 1, 0]);
  const second = timer(45, 20);
  assert.equal(second.minute, '46');
  assert.deepEqual(liveClock(second, now), { half: '2ND', time: '45:20', added: null });
  assert.deepEqual(reactionClock(second, now + 1000), { period: 'second half', clock: '45 : 21', additionalTime: '' });
  assert.equal(timer(67, 30).minute, '67');
  const stopped = timer(90, 0, '0');
  assert.deepEqual([stopped.status, stopped.minute, stopped.clockStart], ['LIVE', '90', null]);
  // A stopped clock keeps its minutes and seconds, like a running one.
  assert.equal(liveClock(stopped, now + 5000).time, '90:00');
  const late = timer(93, 10);
  assert.equal(late.minute, '90+3');
  assert.deepEqual(liveClock(late, now), { half: '2ND', time: '90:00', added: '+3:10' });
  assert.equal(timer(42, 0, '0', 0).clockStart, null);
  assert.equal(liveClock(timer(90, 10, '1', 2), now).half, 'ET1');
  assert.equal(liveClock(timer(106, 10, '1', 3), now).half, 'ET2');
});

test('BetsAPI maps non-live statuses and keeps the previous period for unknown codes', () => {
  const statuses = { 0: 'Scheduled', 3: 'FT', 4: 'Postponed', 5: 'Cancelled', 7: 'Suspended', 8: 'Cancelled', 10: 'Suspended', 99: 'Cancelled' };
  for (const [time_status, status] of Object.entries(statuses)) {
    const live = map({ ...first, time_status });
    assert.deepEqual([live.status, live.clockStart, live.minute], [status, null, null]);
  }
  const unknown = { ...first, time_status: '11' };
  assert.equal(map(unknown).status, 'Scheduled');
  assert.equal(mapBetsapiMatch(unknown, first.id, map(ht)).status, 'HT');
});

test('a missing token disables automatic score and makes no requests', async () => {
  delete process.env.BETSAPI_TOKEN;
  assert.equal(pollableKey(match), null);
  const snapshot = toSnapshot({ ...emptyState(), live: map(first), checkedAt: new Date(now).toISOString() }, match);
  assert.equal(snapshot.error, 'Isi BETSAPI_TOKEN di environment server untuk mengaktifkan skor otomatis.');
  assert.equal(snapshot.canAuto, false);
  assert.equal((await fetchBetsEvent(first.id)).ok, false);
  assert.equal(requests.length, 0);
});

test('score and stats share one in-flight event and reuse it for four seconds with the original clock', async () => {
  assert.equal(pollableKey(match), `betsapi:${first.id}`);
  const [poll, result] = await Promise.all([pollFixture(emptyState(), match), fetchBetsEvent(first.id)]);
  assert.equal(mapBetsapiStats(result.event).home.PenguasaanBola, 61);
  assert.equal(poll.nextCheckAt, now + 5000);
  assert.deepEqual(poll.quota, { limit: 3600, remaining: 3241, resetAt: new Date(now + 600_000).toISOString(), period: 'hour' });
  assert.deepEqual(readBetsQuota(new Headers(headers)), poll.quota);
  assert.equal(toSnapshot({ ...emptyState(), ...poll }, match).canAuto, true);
  assert.equal(toSnapshot({ ...emptyState(), ...poll }, seedMatch).quota, null);
  time += 3999;
  const cached = await pollFixture(emptyState(), match);
  assert.equal(cached.live.clockStart, poll.live.clockStart);
  assert.equal(requests.length, 1);
  const { url, options } = requests[0];
  assert.equal(url.origin + url.pathname, 'https://api.b365api.com/v1/event/view');
  assert.equal(url.searchParams.get('event_id'), first.id);
  assert.equal(url.searchParams.get('token'), process.env.BETSAPI_TOKEN);
  assert.equal(options.cache, 'no-store');
  assert.ok(options.signal instanceof AbortSignal);
  time += 1;
  process.env.BETSAPI_POLL_SECONDS = '8';
  reply = () => respond(ht);
  const half = await pollFixture(emptyState(), match);
  assert.equal(requests.length, 2);
  assert.equal(half.nextCheckAt, time + 8000);
  assert.equal(half.live.status, 'HT');
  // The global Polling setting wins over the source's own interval.
  time += 5000;
  const set = await pollFixture(emptyState(), match, undefined, { scoreSeconds: 12, scheduledSeconds: 45 });
  assert.equal(set.nextCheckAt, time + 12_000);
  delete process.env.BETSAPI_POLL_SECONDS;
});

test('BetsAPI keeps rechecking after FT, every 30 seconds, for an hour', async () => {
  reply = () => respond(ft);
  const ended = { ...match, betsapiEventId: ft.id };
  const poll = await pollFixture(emptyState(), ended);
  assert.equal(poll.finished, true);
  assert.equal(poll.finishedAt, new Date(now).toISOString());
  assert.equal(recheckDue(poll, now + 59 * 60_000), true);
  assert.equal(recheckDue(poll, now + 60 * 60_000), false);
  assert.equal(poll.nextCheckAt, now + 30_000);
  // After full-time the "Jadwal" setting applies.
  assert.equal((await pollFixture(emptyState(), ended, undefined, { scheduledSeconds: 45 })).nextCheckAt, now + 45_000);
  // A later read keeps the first time.
  const later = await pollFixture({ ...poll }, ended);
  assert.equal(later.finishedAt, poll.finishedAt);
});

test('quota exhaustion on HTTP 429 or remaining zero pauses score and stats until reset', async () => {
  for (const status of [429, 200]) {
    const reset = time + 600_000;
    reply = () => Response.json({ success: 1, results: [first] }, { status, headers: {
      ...headers, 'x-ratelimit-remaining': status === 429 ? '1' : '0', 'x-ratelimit-reset': String(reset / 1000),
    } });
    const count = requests.length;
    const poll = await pollFixture(emptyState(), match);
    assert.match(poll.error, /Kuota BetsAPI habis/);
    assert.equal(poll.nextCheckAt, reset);
    assert.equal(Date.parse(poll.quota.resetAt), reset);
    time = reset - 1;
    assert.equal((await fetchBetsEvent(first.id)).ok, false);
    assert.equal(requests.length, count + 1);
    time = reset;
  }
});

test('HTTP and JSON authorization failures wait 60 seconds', async () => {
  for (const error of [401, 403, 'AUTHORIZE_FAILED', 'TOKEN_INVALID']) {
    reply = () => typeof error === 'number' ? new Response(null, { status: error }) : Response.json({ success: 0, error });
    const poll = await pollFixture(emptyState(), match);
    assert.match(poll.error, /BetsAPI menolak token\. Cek BETSAPI_TOKEN/);
    assert.equal(poll.nextCheckAt, time + 60_000);
    time = poll.nextCheckAt;
  }
  assert.equal(requests.length, 4);
});

test('failed reads are discarded and provider diagnostics cannot leak the token', async () => {
  reply = () => Response.json({ success: 0, error: 'PARAM_INVALID', error_detail: `event_id ${process.env.BETSAPI_TOKEN}` });
  const poll = await pollFixture(emptyState(), match);
  assert.match(poll.error, /PARAM_INVALID.*event_id/);
  assert.ok(!JSON.stringify(poll).includes(process.env.BETSAPI_TOKEN));
  reply = () => { throw new Error(process.env.BETSAPI_TOKEN); };
  assert.equal((await fetchBetsEvent(first.id)).error, 'BetsAPI belum bisa dihubungi.');
  reply = () => respond(ft);
  assert.equal((await fetchBetsEvent(first.id)).ok, false);
  reply = () => respond(first);
  assert.equal((await fetchBetsEvent(first.id)).ok, true);
  assert.equal(requests.length, 4);
});

test('has_lineup tells whether the line-ups are out', () => {
  assert.equal(map(ft).lineup, false);
  assert.equal(map(first).lineup, true);
  assert.equal(map({ ...first, has_lineup: undefined }).lineup, null);
});

const liveEvent = (timer, ss = null) => ({ id: '12169692', time_status: '1', ss, timer, home: { name: 'Persib' }, away: { name: 'JDT' } });

test('in play at the scheduled time with the timer not started is still before kickoff', () => {
  const fixture = mapBetsapiMatch(liveEvent({ tm: 0, ts: 0, tt: '0', ta: 0, md: 0 }), '12169692', null, 0);
  assert.equal(fixture.status, 'Scheduled');
  assert.equal(fixture.minute, null);
  assert.deepEqual(reactionClock(fixture, 0), { period: '', clock: '', additionalTime: '' });
});

test('a stopped timer shows its minutes and seconds, not only the minute', () => {
  const fixture = mapBetsapiMatch(liveEvent({ tm: 67, ts: 12, tt: '0', ta: 0, md: 1 }, '1-0'), '12169692', null, 0);
  assert.equal(fixture.status, 'LIVE');
  assert.equal(fixture.clockStart, null);
  assert.deepEqual(reactionClock(fixture, 5000), { period: 'second half', clock: '67 : 12', additionalTime: '' });
});

test('a running timer from 00:00 counts seconds once BetsAPI starts it', () => {
  const fixture = mapBetsapiMatch(liveEvent({ tm: 0, ts: 5, tt: '1', ta: 0, md: 0 }, '0-0'), '12169692', null, 100_000);
  assert.equal(fixture.status, 'LIVE');
  assert.equal(reactionClock(fixture, 160_000).clock, '01 : 05');
});
