import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/db/schema.js';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { finalStep, savedFinal, settleMs } from '../src/modules/finals/lib/final-step.js';
import { includesMatch, playedBefore, playedOf } from '../src/modules/standings/lib/standings-final.js';
import { createFileFinalStore } from '../src/modules/finals/stores/file-store.js';
import { createPostgresFinalStore } from '../src/modules/finals/stores/postgres-store.js';
import { lineupHealth, scoreHealth, standingsHealth, statsHealth } from '../src/modules/score/lib/source-health.js';

const key = 'ileague:BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_';
const ft = Date.parse('2026-12-14T13:55:00.000Z');
const marked = { sourceKey: key, finishedAt: new Date(ft).toISOString(), data: null, savedAt: null };

test('a source is read until an hour after full-time, then saved', () => {
  const at = new Date(ft).toISOString();
  assert.equal(settleMs, 60 * 60 * 1000);
  assert.deepEqual(finalStep({ record: null, key, finished: false, now: ft }), {});
  assert.deepEqual(finalStep({ record: null, key, finished: true, now: ft }), { mark: true, at });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, now: ft + settleMs - 1 }), { at });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, now: ft + settleMs }), { save: true, at });
  const saved = { ...marked, data: { layers: [] }, savedAt: new Date(ft + settleMs).toISOString() };
  assert.deepEqual(finalStep({ record: saved, key, finished: true, now: ft + 2 * settleMs }), {});
  assert.equal(savedFinal(saved, key), saved);
  assert.equal(savedFinal(marked, key), null);
  assert.equal(savedFinal(saved, 'ileague:OTHER'), null);
});

test('a line-up not out yet says how often it is read, in seconds', () => {
  assert.equal(lineupHealth({ source: 'ileague', available: false, lineup: null }).detail, 'Biasanya rilis 30–60 menit sebelum kickoff. Dicek tiap 60 dtk.');
  assert.equal(lineupHealth({ source: 'ileague', available: false, lineup: null, intervalMs: 90_000 }).detail, 'Biasanya rilis 30–60 menit sebelum kickoff. Dicek tiap 90 dtk.');
});

test('the time after full-time follows the Polling setting', () => {
  const at = new Date(ft).toISOString();
  // 0 minutes: saved on the first read after full-time.
  assert.deepEqual(finalStep({ record: null, key, finished: true, now: ft, settleMs: 0 }), { mark: true, save: true, at });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, now: ft + 29 * 60_000, settleMs: 30 * 60_000 }), { at });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, now: ft + 30 * 60_000, settleMs: 30 * 60_000 }), { save: true, at });
});

test('a full-time read by mistake, or another source, starts over', () => {
  // The score said FT, then went back to live: the noted time is dropped.
  assert.deepEqual(finalStep({ record: marked, key, finished: false, now: ft + settleMs }), { clear: true });
  // The operator picked another match after full-time: its own hour starts now.
  assert.deepEqual(finalStep({ record: marked, key: 'ileague:OTHER', finished: true, now: ft + settleMs }), { mark: true, at: new Date(ft + settleMs).toISOString() });
});

test('the hour runs from the score source\'s full-time, so an old match is saved at once', () => {
  const scoreFt = new Date(ft - 10 * 60_000).toISOString();
  // Seen over only now, but the score source ended the match 10 minutes ago.
  assert.deepEqual(finalStep({ record: null, key, finished: true, finishedAt: scoreFt, now: ft }), { mark: true, at: scoreFt });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, finishedAt: scoreFt, now: ft + 50 * 60_000 }), { save: true, at: scoreFt });
  // A match that ended before full-time was recorded (the epoch): marked and saved on the first read.
  const epoch = new Date(0).toISOString();
  assert.deepEqual(finalStep({ record: null, key, finished: true, finishedAt: epoch, now: ft }), { mark: true, save: true, at: epoch });
});

test('the dashboard shows a saved final as stored', () => {
  const savedAt = new Date(ft + settleMs).toISOString();
  // A fixed time, not a growing "1 mnt lalu" that looks like polling. 14:55 UTC is 21.55 WIB.
  const stats = statsHealth({ source: 'ileague', available: true, final: true, successAt: savedAt, savedAt }, { status: 'FT' }, ft + 2 * settleMs);
  assert.deepEqual([stats.state, stats.label, stats.stamp, stats.age], ['final', 'Tersimpan', 'Disimpan 21.55', null]);
  const lineup = lineupHealth({ source: 'ileague', available: true, final: true, successAt: savedAt, savedAt, lineup: null }, ft + 2 * settleMs);
  assert.deepEqual([lineup.state, lineup.label, lineup.stamp], ['final', 'Tersimpan', 'Disimpan 21.55']);
  const score = scoreHealth({ source: 'betsapi', polling: true, error: null, checkedAt: savedAt, interval: 5, settled: true, score: { status: 'FT' } }, ft + 2 * settleMs);
  assert.deepEqual([score.state, score.label, score.stamp], ['final', 'Selesai', 'Terakhir dicek 21.55']);
  // Within the hour the score is still read, so the age stays.
  const reading = scoreHealth({ source: 'betsapi', polling: true, error: null, checkedAt: savedAt, interval: 5, settled: false, score: { status: 'FT' } }, ft + settleMs + 5000);
  assert.deepEqual([reading.label, reading.age, reading.stamp], ['Selesai', '5 dtk lalu', undefined]);
});

async function postgresStore() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  return createPostgresFinalStore(db);
}

const fileStore = async () => createFileFinalStore(mkdtempSync(join(tmpdir(), 'skorina-finals-')));

for (const [name, create] of [['postgres', postgresStore], ['file', fileStore]]) {
  test(`${name}: marks full-time, saves once, and replaces another source`, async () => {
    const store = await create();
    const id = seedMatch.id;
    assert.equal(await store.get(id, 'stats'), null);
    await store.mark(id, 'stats', key, new Date(ft));
    assert.deepEqual(await store.get(id, 'stats'), marked);
    // A save for another source does nothing.
    await store.save(id, 'stats', 'ileague:OTHER', { layers: [1] }, new Date(ft + settleMs));
    assert.equal((await store.get(id, 'stats')).savedAt, null);
    await store.save(id, 'stats', key, { layers: [1] }, new Date(ft + settleMs));
    assert.deepEqual(await store.get(id, 'stats'), { ...marked, data: { layers: [1] }, savedAt: new Date(ft + settleMs).toISOString() });
    // Stats and line-up are kept apart; a line-up that never came out is saved as null.
    assert.equal(await store.get(id, 'lineup'), null);
    await store.mark(id, 'lineup', key, new Date(ft));
    await store.save(id, 'lineup', key, null, new Date(ft + settleMs));
    assert.equal((await store.get(id, 'lineup')).data, null);
    await store.mark(id, 'stats', 'ileague:OTHER', new Date(ft + 2 * settleMs));
    assert.deepEqual(await store.get(id, 'stats'), { sourceKey: 'ileague:OTHER', finishedAt: new Date(ft + 2 * settleMs).toISOString(), data: null, savedAt: null });
    await store.clear(id, 'stats');
    assert.equal(await store.get(id, 'stats'), null);
    assert.ok(await store.get(id, 'lineup'));
  });
}

test('standings health names the table, keeps a stale one as a warning, and reports errors', () => {
  const standings = { group: 'B', rows: Array.from({ length: 7 }, () => ({})) };
  assert.equal(standingsHealth({ source: null }).state, 'off');
  assert.deepEqual([standingsHealth({ source: 'asean', available: true, standings }).state, standingsHealth({ source: 'asean', available: true, standings }).detail], ['ok', '7 tim · Grup B']);
  assert.equal(standingsHealth({ source: 'asean', available: true, standings, error: 'down' }).state, 'warn');
  assert.deepEqual([standingsHealth({ source: 'ileague', standings: null, error: 'I.League mengembalikan HTTP 500.' }).state], ['error']);
  assert.equal(standingsHealth({ source: 'betsapi', available: false, standings: null, error: null }).state, 'waiting');
});

test('a source that is ready is saved as soon as the match is over', () => {
  const at = new Date(ft).toISOString();
  assert.deepEqual(finalStep({ record: null, key, finished: false, ready: true, now: ft }), {});
  assert.deepEqual(finalStep({ record: null, key, finished: true, ready: true, now: ft }), { mark: true, save: true, at });
  assert.deepEqual(finalStep({ record: marked, key, finished: true, ready: true, now: ft + 1 }), { save: true, at });
});

test('the standings include the match once both teams have played one more', () => {
  const table = (persib, pss) => ({ rows: [
    { teamId: 'persib', team: 'PERSIB', played: persib, highlight: true },
    { teamId: 'dewa', team: 'DEWA', played: 15, highlight: false },
    { teamId: 'pss', team: 'PSS', played: pss, highlight: true },
  ] });
  const before = playedOf(table(13, 14));
  assert.deepEqual(before, { persib: 13, pss: 14 });
  assert.equal(includesMatch(before, table(13, 14)), false);
  assert.equal(includesMatch(before, table(14, 14)), false);
  assert.equal(includesMatch(before, table(14, 15)), true);
  // No count from before full-time, or not both teams in the table: unknown.
  assert.equal(includesMatch(null, table(14, 15)), false);
  assert.equal(playedOf({ rows: [{ teamId: 'persib', played: 13, highlight: true }] }), null);
  // A count from before full-time only goes down (a table that updates during the match keeps the lower count).
  assert.deepEqual(playedBefore({ persib: 13, pss: 14 }, { persib: 14, pss: 14 }), { persib: 13, pss: 14 });
  assert.deepEqual(playedBefore(null, { persib: 14, pss: 14 }), { persib: 14, pss: 14 });
  assert.deepEqual(playedBefore({ persib: 13, pss: 14 }, null), { persib: 13, pss: 14 });
});

test('saved standings stop, standings after full-time wait for the result', () => {
  const standings = { group: null, rows: Array.from({ length: 18 }, () => ({})) };
  const saved = standingsHealth({ source: 'ileague', available: true, standings, final: true, savedAt: '2026-12-14T15:00:00.000Z' });
  assert.deepEqual([saved.state, saved.label], ['final', 'Tersimpan']);
  const pending = standingsHealth({ source: 'ileague', available: true, standings, pending: true });
  assert.deepEqual([pending.state, pending.label, pending.detail], ['waiting', 'Menunggu update', 'Klasemen belum memuat hasil laga ini.']);
});
