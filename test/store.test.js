import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/db/schema.js';
import { pollFixture, toSnapshot } from '../src/modules/score/services/score-service.js';
import { createFileStore } from '../src/modules/score/stores/file-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

import { seedMatch } from '../src/modules/config/lib/match.js';

const matchId = seedMatch.id;
const match = seedMatch;
const date = '2026-11-25';
const fixture = {
  id: 18612737, home_team: 'Persib Bandung', away_team: 'FC Seoul', date,
  status: 'LIVE', home_score: 1, away_score: 0, minute: '12',
};

process.env.SPORTAPI_KEY = 'test-key';

let calls = 0;
globalThis.fetch = async () => {
  calls += 1;
  return Response.json({ success: true, fixture }, { headers: {
    'x-ratelimit-limit': '2000',
    'x-ratelimit-remaining': '99',
    'x-ratelimit-month-limit': '14000',
    'x-ratelimit-month-remaining': '12983',
    'x-ratelimit-month-reset': '1796083200',
  } });
};

async function postgresStore() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  return createPostgresStore(db, matchId);
}

const stores = {
  postgres: postgresStore,
  file: async () => createFileStore(matchId, mkdtempSync(join(tmpdir(), 'skorina-'))),
};

beforeEach(() => {
  calls = 0;
});

for (const [name, create] of Object.entries(stores)) {
  test(`${name}: only one caller gets the poll lease`, async () => {
    const store = await create();
    const now = Date.now();
    const claims = await Promise.all([store.claimPoll(match.sportapiFixtureId, now), store.claimPoll(match.sportapiFixtureId, now), store.claimPoll(match.sportapiFixtureId, now)]);
    assert.equal(claims.filter(Boolean).length, 1);
    assert.equal(await store.claimPoll(match.sportapiFixtureId, now + 1000), null);
  });

  test(`${name}: poll result is saved and keeps the manual score`, async () => {
    const store = await create();
    const claimed = await store.claimPoll(match.sportapiFixtureId);
    await store.control({ type: 'adjust', side: 'away', delta: 1 }, match);
    await store.savePoll(await pollFixture(claimed, match));

    const snapshot = toSnapshot(await store.load(), match);
    assert.equal(calls, 1);
    assert.equal(snapshot.mode, 'manual');
    assert.deepEqual(snapshot.score, { home: 0, away: 1, status: 'LIVE', minute: null });
    assert.deepEqual(snapshot.live, { id: fixture.id, home: 1, away: 0, status: 'LIVE', minute: '12', homeTeam: 'Persib Bandung', awayTeam: 'FC Seoul' });
    assert.deepEqual(snapshot.quota, {
      limit: 2000, remaining: 99, monthLimit: 14000, monthRemaining: 12983, monthResetAt: '2026-12-01T00:00:00.000Z',
    });
    assert.equal(snapshot.canAuto, true);
    assert.equal(snapshot.revision, 2);

    const back = await store.control({ type: 'auto' }, match);
    assert.deepEqual(toSnapshot(back.state, match).score, snapshot.live);
  });

  test(`${name}: concurrent goals are all counted`, async () => {
    const store = await create();
    await Promise.all(Array.from({ length: 5 }, () => store.control({ type: 'adjust', side: 'home', delta: 1 }, match)));
    const snapshot = toSnapshot(await store.load(), match);
    assert.equal(snapshot.score.home, 5);
    assert.equal(snapshot.revision, 5);
  });

  test(`${name}: invalid actions are rejected`, async () => {
    const store = await create();
    assert.ok((await store.control({ type: 'adjust', side: 'home', delta: 2 }, match)).error);
    assert.ok((await store.control({ type: 'period', status: 'PENS' }, match)).error);
    assert.equal(toSnapshot(await store.load(), match).revision, 0);
  });
}

test('postgres: state survives a new store instance (redeploy)', async () => {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  await createPostgresStore(db, matchId).control({ type: 'adjust', side: 'home', delta: 1 }, match);
  const snapshot = toSnapshot(await createPostgresStore(db, matchId).load(), match);
  assert.equal(snapshot.score.home, 1);
  assert.equal(snapshot.mode, 'manual');
});

for (const [name, create] of Object.entries(stores)) {
  test(`${name}: stopping polling blocks SportAPI and holds the score`, async () => {
    const store = await create();
    const stopped = await store.control({ type: 'polling', enabled: false }, match);
    assert.equal(stopped.state.polling, false);
    assert.equal(stopped.state.mode, 'manual');
    assert.equal(await store.claimPoll(match.sportapiFixtureId, Date.now() + 3_600_000), null);
    assert.match((await store.control({ type: 'auto' }, match)).error, /Mulai polling/);
    assert.ok((await store.control({ type: 'polling', enabled: 'yes' }, match)).error);

    const started = await store.control({ type: 'polling', enabled: true }, match);
    assert.equal(started.state.polling, true);
    assert.ok(await store.claimPoll(match.sportapiFixtureId));
    assert.equal(toSnapshot((await store.load()), match).polling, true);
  });
}
