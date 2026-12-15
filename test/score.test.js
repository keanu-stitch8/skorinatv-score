import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/db/schema.js';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { createPostgresConfigStore } from '../src/modules/config/stores/postgres-store.js';
import { readFileSync } from 'node:fs';
import {
  applyControl, emptyState, matchFinished, noMatchSnapshot, pollFixture, readQuota, recheckDue, scoreSource, sourceKey, toSnapshot,
} from '../src/modules/score/services/score-service.js';
import { createFileStore } from '../src/modules/score/stores/file-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

process.env.SPORTAPI_KEY = 'test-key';

const manualMatch = { ...seedMatch, id: '00000000-0000-4000-8000-0000000000aa', sportapiFixtureId: null, sportapiLabel: null, scoreSource: 'manual' };
const finished = { id: 18612737, home_team: 'Persib Bandung', away_team: 'FC Seoul', status: 'FT', home_score: 2, away_score: 1, minute: null };

const espnSummary = JSON.parse(readFileSync('test/fixtures/espn-summary-persib-ft.json', 'utf8'));
const milklifePayload = JSON.parse(readFileSync('test/fixtures/milklife-match-indonesia-bhutan.json', 'utf8'));
const milklifeId = '4bbc36d4-78ac-4e26-9638-b2d87c5cb625';
const espnMatch = { ...seedMatch, scoreSource: 'espn', sportapiFixtureId: null };
const milklifeMatch = { ...manualMatch, scoreSource: 'milklife', milklifeMatchId: milklifeId };

const sportApi = () => Response.json({ success: true, fixture: served });
let served = finished;
let calls = 0;
let respond = sportApi;
globalThis.fetch = async (url) => {
  calls += 1;
  return respond(String(url));
};

beforeEach(() => {
  served = finished;
  calls = 0;
  respond = sportApi;
});

test('reads the score source of a match', () => {
  assert.deepEqual(scoreSource(espnMatch), { kind: 'espn', id: '401912753' });
  assert.deepEqual(scoreSource(seedMatch), { kind: 'sportapi', id: '18612737' });
  assert.equal(scoreSource(manualMatch), null);
  assert.equal(sourceKey(milklifeMatch), `milklife:${milklifeId}`);
  assert.equal(sourceKey(manualMatch), null);
});

test('a match is over after its source reports a final result for the current fixture', () => {
  const state = { ...emptyState(), finished: true, fixtureId: sourceKey(seedMatch) };
  assert.equal(matchFinished(state, seedMatch), true);
  assert.equal(matchFinished({ ...state, finished: false }, seedMatch), false);
  assert.equal(matchFinished({ ...state, fixtureId: 'sportapi:1' }, seedMatch), false);
});

test('a match without a score source is over once the operator sets FT', () => {
  const state = emptyState();
  assert.equal(matchFinished(state, manualMatch), false);
  assert.equal(matchFinished({ ...state, manual: { ...state.manual, status: 'FT' } }, manualMatch), true);
  assert.equal(matchFinished({ ...state, finished: true, fixtureId: sourceKey(seedMatch) }, manualMatch), false);
});

test('a manual match never fetches', async () => {
  const poll = await pollFixture(emptyState(), manualMatch);
  assert.equal(calls, 0);
  assert.equal(poll.error, null);
});

test('polls ESPN for an ESPN match', async () => {
  let requested;
  respond = (url) => { requested = url; return Response.json(espnSummary); };
  const before = Date.now();
  const poll = await pollFixture(emptyState(), espnMatch);
  assert.match(requested, /espn\.com.*summary\?event=401912753/);
  assert.equal(poll.fixtureId, 'espn:401912753');
  assert.equal(poll.live.status, 'FT');
  assert.deepEqual([poll.live.home, poll.live.away], [3, 1]);
  assert.equal(poll.finished, true);
  assert.equal(poll.error, null);
  assert.ok(Math.abs(poll.nextCheckAt - (before + 30_000)) < 2000);

  const snapshot = toSnapshot({ ...emptyState(), ...poll, instance: 'i' }, espnMatch);
  assert.equal(snapshot.source, 'espn');
  assert.equal(snapshot.live.homeTeam, 'Persib Bandung');
});

test('polls MilkLife every 5 seconds while live', async () => {
  respond = () => Response.json({ ...milklifePayload, data: { ...milklifePayload.data, status: 5, team1score: 1 } });
  const before = Date.now();
  const poll = await pollFixture(emptyState(), milklifeMatch);
  assert.equal(poll.live.status, 'LIVE');
  assert.equal(poll.live.home, 1);
  assert.equal(poll.finished, false);
  assert.ok(Math.abs(poll.nextCheckAt - (before + 5_000)) < 1000);
});

test('reports errors per source', async () => {
  respond = () => new Response('nope', { status: 500 });
  assert.equal((await pollFixture(emptyState(), espnMatch)).error, 'ESPN mengembalikan HTTP 500.');
  respond = () => { throw new TypeError('fetch failed'); };
  assert.equal(
    (await pollFixture(emptyState(), milklifeMatch)).error,
    'MilkLife belum bisa dihubungi. Skor terakhir tetap tampil.',
  );
  respond = () => Response.json({ status: 'success', data: { uid: 'other' } });
  assert.match((await pollFixture(emptyState(), milklifeMatch)).error, /MilkLife/);
});

test('ESPN and MilkLife need no SportAPI key', async () => {
  const key = process.env.SPORTAPI_KEY;
  delete process.env.SPORTAPI_KEY;
  try {
    respond = () => Response.json(espnSummary);
    const poll = await pollFixture(emptyState(), espnMatch);
    const snapshot = toSnapshot({ ...emptyState(), ...poll, instance: 'i' }, espnMatch);
    assert.equal(snapshot.canAuto, true);
    assert.equal(snapshot.error, null);
    assert.match(toSnapshot(emptyState(), seedMatch).error, /SPORTAPI_KEY/);
  } finally {
    process.env.SPORTAPI_KEY = key;
  }
});

test('a match without a fixture is always manual and never polls', async () => {
  const state = { ...emptyState(), instance: 'i', mode: 'auto', manual: { home: 2, away: 0, status: 'LIVE', minute: null } };
  const snapshot = toSnapshot(state, manualMatch);
  assert.equal(snapshot.mode, 'manual');
  assert.equal(snapshot.canAuto, false);
  assert.equal(snapshot.error, null);
  assert.deepEqual(snapshot.score, state.manual);
  assert.equal(snapshot.match.sportapi, false);
  assert.equal(snapshot.source, null);
  assert.equal(applyControl(state, { type: 'auto' }, manualMatch).error, 'Laga ini tidak punya sumber skor otomatis.');

  // Adjusting keeps the stored manual score instead of copying an absent feed.
  const result = applyControl(state, { type: 'adjust', side: 'home', delta: 1 }, manualMatch);
  assert.equal(result.manual.home, 3);
});

test('live data from another fixture is ignored', () => {
  const state = { ...emptyState(), live: { id: 1, home: 5, away: 5, status: 'LIVE', minute: '80' } };
  assert.equal(toSnapshot(state, seedMatch).live, null);
});

test('poll keeps the team names and rejects a different fixture', async () => {
  const poll = await pollFixture(emptyState(), seedMatch);
  assert.deepEqual(poll.live, { id: 18612737, home: 2, away: 1, status: 'FT', minute: null, homeTeam: 'Persib Bandung', awayTeam: 'FC Seoul' });
  assert.equal(poll.finished, true);

  served = { ...finished, id: 999 };
  assert.match((await pollFixture(emptyState(), seedMatch)).error, /fixture ID/);
});

test('without a match the snapshot is empty', () => {
  const snapshot = noMatchSnapshot();
  assert.equal(snapshot.match, null);
  assert.deepEqual(snapshot.score, { home: null, away: null, status: 'Scheduled', minute: null });
});

async function database() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  return db;
}

const scoreStores = {
  postgres: async () => createPostgresStore(await database(), seedMatch.id),
  file: async () => createFileStore(seedMatch.id, mkdtempSync(join(tmpdir(), 'skorina-score-'))),
};

for (const [name, create] of Object.entries(scoreStores)) {
  test(`${name}: a new fixture polls at once even after the old one finished`, async () => {
    const store = await create();
    const now = Date.now();
    const claimed = await store.claimPoll(sourceKey(seedMatch), now);
    await store.savePoll(await pollFixture(claimed, seedMatch));
    assert.equal(await store.claimPoll(sourceKey(seedMatch), now + 2 * 3_600_000), null);

    const switched = { ...seedMatch, sportapiFixtureId: '19234567' };
    const key = sourceKey(switched);
    const claims = await Promise.all([store.claimPoll(key, now + 1000), store.claimPoll(key, now + 1000)]);
    assert.equal(claims.filter(Boolean).length, 1);
    assert.equal(toSnapshot(claims.find(Boolean), switched).live, null);
    assert.equal(await store.claimPoll(null, now + 1000), null);
  });

  test(`${name}: every source is checked until an hour after the final result`, () => {
    const now = Date.parse('2026-12-14T14:00:00.000Z');
    assert.equal(recheckDue({ finished: false, finishedAt: null }, now), true);
    assert.equal(recheckDue({ finished: true, finishedAt: new Date(now - 59 * 60_000).toISOString() }, now), true);
    assert.equal(recheckDue({ finished: true, finishedAt: new Date(now - 60 * 60_000).toISOString() }, now), false);
    // Finished before this rule: no time, no more checks.
    assert.equal(recheckDue({ finished: true, finishedAt: null }, now), false);
  });

  test(`${name}: a finished source is checked again for an hour, so a mistaken final status recovers`, async () => {
    const store = await create();
    const now = Date.now();
    const key = sourceKey(seedMatch);
    const claimed = await store.claimPoll(key, now);
    const finishedAt = new Date(now).toISOString();
    await store.savePoll({ ...claimed, live: { id: claimed.fixtureId, home: 0, away: 0, status: 'FT', minute: null }, finished: true, finishedAt, nextCheckAt: now + 30_000, error: null });
    assert.equal((await store.load()).finishedAt, finishedAt);
    assert.equal(await store.claimPoll(key, now + 10_000), null);
    const again = await store.claimPoll(key, now + 60_000);
    assert.ok(again);
    assert.equal(again.finished, true);
    await store.savePoll({ ...again, nextCheckAt: now + 60 * 60_000 });
    // An hour after the final result the fixture is no longer checked.
    assert.equal(await store.claimPoll(key, now + 61 * 60_000), null);
    // A longer Polling setting keeps it checked.
    assert.ok(await store.claimPoll(key, now + 61 * 60_000, { settleMs: 90 * 60_000 }));
    await store.savePoll({ ...again, finished: false, finishedAt: null, nextCheckAt: now + 65_000 });
    assert.equal(matchFinished(await store.load(), seedMatch), false);
  });
}

test('postgres: two matches keep separate scores', async () => {
  const db = await database();
  const other = await createPostgresConfigStore(db).create({ ...manualMatch, id: undefined });
  await createPostgresStore(db, seedMatch.id).control({ type: 'adjust', side: 'home', delta: 1 }, seedMatch);
  await createPostgresStore(db, other.id).control({ type: 'adjust', side: 'away', delta: 1 }, other);
  const persib = toSnapshot(await createPostgresStore(db, seedMatch.id).load(), seedMatch);
  const indonesia = toSnapshot(await createPostgresStore(db, other.id).load(), other);
  assert.deepEqual([persib.score.home, persib.score.away], [1, 0]);
  assert.deepEqual([indonesia.score.home, indonesia.score.away], [0, 1]);
});

test('quota without monthly headers (paid plan) leaves the month empty', () => {
  const headers = new Headers({ 'x-ratelimit-limit': '10000', 'x-ratelimit-remaining': '9876' });
  assert.deepEqual(readQuota(headers, null), {
    limit: 10000, remaining: 9876, monthLimit: null, monthRemaining: null, monthResetAt: null,
  });
});

test('a response without quota headers keeps the last quota', () => {
  const last = { limit: 2000, remaining: 1998, monthLimit: null, monthRemaining: null, monthResetAt: null };
  assert.equal(readQuota(new Headers(), last), last);
  assert.equal(readQuota(new Headers({ 'x-ratelimit-remaining': 'abc', 'x-ratelimit-limit': '2000' }), last), last);
});

test('taking over from the feed keeps a running clock until the operator changes the status', () => {
  const clockStart = '2026-12-17T12:00:00.000Z';
  const state = { ...emptyState(), mode: 'auto', polling: true, live: { id: 18612737, home: 1, away: 0, status: 'LIVE', minute: '67', clockStart } };

  const held = applyControl(state, { type: 'hold' }, seedMatch);
  assert.deepEqual(held.manual, { home: 1, away: 0, status: 'LIVE', minute: '67', clockStart });

  // Picking LIVE again, or a goal, keeps the clock; another status stops it.
  assert.equal(applyControl(state, { type: 'period', status: 'LIVE' }, seedMatch).manual.clockStart, clockStart);
  const goal = applyControl({ ...state, mode: 'manual', manual: held.manual }, { type: 'adjust', side: 'away', delta: 1 }, seedMatch);
  assert.equal(goal.manual.clockStart, clockStart);
  const ht = applyControl(state, { type: 'period', status: 'HT' }, seedMatch);
  assert.deepEqual([ht.manual.minute, ht.manual.clockStart], [null, null]);
  const resumed = applyControl({ ...state, mode: 'manual', manual: ht.manual }, { type: 'period', status: 'LIVE' }, seedMatch);
  assert.deepEqual([resumed.manual.minute, resumed.manual.clockStart], [null, null]);
});

test('a feed minute without a clock is not frozen into the manual score', () => {
  const state = { ...emptyState(), mode: 'auto', polling: true, live: { id: 18612737, home: 0, away: 0, status: 'LIVE', minute: '67' } };
  const held = applyControl(state, { type: 'hold' }, seedMatch);
  assert.equal(held.manual.minute, null);
  assert.equal(held.manual.clockStart, null);
});
