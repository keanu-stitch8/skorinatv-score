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
import { applyControl, emptyState, noMatchSnapshot, pollFixture, readQuota, toSnapshot } from '../src/modules/score/services/score-service.js';
import { createFileStore } from '../src/modules/score/stores/file-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

process.env.SPORTAPI_KEY = 'test-key';

const manualMatch = { ...seedMatch, id: '00000000-0000-4000-8000-0000000000aa', sportapiFixtureId: null, sportapiLabel: null, scoreSource: 'manual' };
const finished = { id: 18612737, home_team: 'Persib Bandung', away_team: 'FC Seoul', status: 'FT', home_score: 2, away_score: 1, minute: null };

let served = finished;
let calls = 0;
globalThis.fetch = async () => {
  calls += 1;
  return Response.json({ success: true, fixture: served });
};

beforeEach(() => {
  served = finished;
  calls = 0;
});

test('a match without a fixture is always manual and never polls', async () => {
  const state = { ...emptyState(), instance: 'i', mode: 'auto', manual: { home: 2, away: 0, status: 'LIVE', minute: null } };
  const snapshot = toSnapshot(state, manualMatch);
  assert.equal(snapshot.mode, 'manual');
  assert.equal(snapshot.canAuto, false);
  assert.equal(snapshot.error, null);
  assert.deepEqual(snapshot.score, state.manual);
  assert.equal(snapshot.match.sportapi, false);
  assert.match(applyControl(state, { type: 'auto' }, manualMatch).error, /SportAPI/);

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
    const claimed = await store.claimPoll(seedMatch.sportapiFixtureId, now);
    await store.savePoll(await pollFixture(claimed, seedMatch));
    assert.equal(await store.claimPoll(seedMatch.sportapiFixtureId, now + 3_600_000), null);

    const switched = { ...seedMatch, sportapiFixtureId: '19234567' };
    const claims = await Promise.all([store.claimPoll('19234567', now + 1000), store.claimPoll('19234567', now + 1000)]);
    assert.equal(claims.filter(Boolean).length, 1);
    assert.equal(toSnapshot(claims.find(Boolean), switched).live, null);
    assert.equal(await store.claimPoll(null, now + 1000), null);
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
