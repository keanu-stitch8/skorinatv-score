# Klasemen (`/standings`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (user prefers inline, no subagents). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Halaman `/standings` dan `/api/standings` (+ `?format=vmix`) yang menampilkan klasemen liga laga aktif dari BetsAPI `/v2/league/table`, di atas artwork lineup.

**Architecture:** Modul baru `src/modules/standings/` dengan pola yang sama seperti lineup: mapper murni (`betsapi-standings.js`, `vmix-standings.js`), cache murni (`lib/standings-cache.js`), query server (`queries/standings-query.js`), grafik client (`components/`), section server (`sections/`). Client BetsAPI mendapat `fetchBetsTable`. Spec: `docs/superpowers/specs/2026-12-17-standings-design.md`.

**Tech Stack:** Next 16 (App Router, `params` berupa Promise), React Query, Tailwind, `node --test`.

**Aturan repo:** sebelum menulis route/page, baca panduan yang relevan di `node_modules/next/dist/docs/` (AGENTS.md). Jangan jalankan `next dev` (user punya dev server di 3030). Update `docs/superpowers/HANDOFF.md` di akhir.

---

## Peta file

| File | Tugas |
| --- | --- |
| `src/modules/score/api/betsapi.js` (ubah) | `fetchBetsTable(leagueId)` |
| `src/modules/standings/mappers/betsapi-standings.js` (baru) | `mapBetsapiStandings`, `standingsSubtitle`, `formatGoalDiff` |
| `src/modules/standings/mappers/vmix-standings.js` (baru) | `standingsColumns`, `toVmixStandingsRow` |
| `src/modules/standings/lib/standings-cache.js` (baru) | `readStandings` (10 menit, retry 1 menit, simpan data terakhir) |
| `src/modules/standings/lib/standings-layout.js` (baru) | Geometri 1920×1080 + `rowHeight` |
| `src/modules/standings/queries/standings-query.js` (baru) | `getStandings()` |
| `src/app/api/standings/route.js` (baru) | GET JSON / vMix |
| `src/components/output/squeeze-line.js` (baru) | `Line` dari lineup dipindah ke sini |
| `src/modules/lineup/components/lineup-graphic.js` (ubah) | Pakai `SqueezeLine` |
| `src/modules/standings/components/use-standings.js` (baru) | React Query, 60 dtk |
| `src/modules/standings/components/standings-graphic.js` (baru) | Grafik |
| `src/modules/standings/sections/standings-section.js` (baru) | Font + data awal |
| `src/app/standings/page.js` (baru) | Halaman |
| `src/app/pratinjau/[id]/[kind]/page.js` (ubah) | Kind `standings` |
| `src/components/shell/sidebar.jsx`, `src/modules/config/components/vmix-card.jsx` (ubah) | Tautan + URL + kolom GT |
| `test/standings.test.js` (baru) | Semua test |
| `README.md`, `docs/superpowers/HANDOFF.md` (ubah) | Dokumentasi |

---

### Task 1: `fetchBetsTable`

**Files:** Modify `src/modules/score/api/betsapi.js` (akhir file). Test: `test/standings.test.js`.

- [ ] **Step 1: Test gagal**

Buat `test/standings.test.js`:

```js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fetchBetsTable } from '../src/modules/score/api/betsapi.js';

const acc = JSON.parse(readFileSync('test/fixtures/betsapi-table-acc-26-27.json', 'utf8')).results;
const league = JSON.parse(readFileSync('test/fixtures/betsapi-table-super-league-26-27.json', 'utf8')).results;

test('fetchBetsTable asks v2 league/table and returns its results', async (t) => {
  process.env.BETSAPI_TOKEN = 'fixture-only';
  delete globalThis[Symbol.for('skorina-tv.betsapi')];
  let reply = () => Response.json({ success: 1, results: acc });
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(new URL(url).pathname, '/v2/league/table');
    assert.equal(new URL(url).searchParams.get('league_id'), '38026');
    return reply();
  });
  const ok = await fetchBetsTable('38026');
  assert.equal(ok.ok, true);
  assert.equal(ok.results.overall.tables.length, 2);
  reply = () => Response.json({ success: 1, results: [] });
  assert.equal((await fetchBetsTable('38026')).ok, false);
});
```

- [ ] **Step 2:** `node --conditions=react-server --test test/standings.test.js` → FAIL (`fetchBetsTable` tidak diekspor).

- [ ] **Step 3: Implementasi** di akhir `betsapi.js`:

```js
/** League table of a BetsAPI league: `results.overall.tables`, one table per group. */
export async function fetchBetsTable(leagueId) {
  const valid = (results) => Boolean(results) && !Array.isArray(results) && typeof results === 'object';
  const result = await request('/v2/league/table', { league_id: leagueId }, valid);
  return result.ok ? { ok: true, quota: result.quota, results: result.payload.results } : result;
}
```

- [ ] **Step 4:** jalankan lagi → PASS.

- [ ] **Step 5: Commit** `git add src/modules/score/api/betsapi.js test/standings.test.js && git commit -m "Read BetsAPI league tables"` (+ trailer Co-Authored-By).

---

### Task 2: Mapper klasemen

**Files:** Create `src/modules/standings/mappers/betsapi-standings.js`. Test: `test/standings.test.js`.

- [ ] **Step 1: Test gagal** — tambahkan import `formatGoalDiff, mapBetsapiStandings, standingsSubtitle` dari `../src/modules/standings/mappers/betsapi-standings.js`, lalu:

```js
test('the group holding a team of the active match is picked, both teams highlighted', () => {
  const b = mapBetsapiStandings(acc, { homeId: '12629', awayId: '9613' });
  assert.deepEqual([b.title, b.group, b.round], ['ASEAN Club Championship 26/27', 'B', { current: 4, max: 6 }]);
  assert.equal(b.rows.length, 7);
  assert.deepEqual(b.rows.filter((row) => row.highlight).map((row) => row.team), ['Johor Darul Takzim', 'Persib Bandung']);
  assert.deepEqual(b.rows.map((row) => row.zone), ['up', 'up', 'up', 'up', null, null, null]);
  const a = mapBetsapiStandings(acc, { homeId: 384693 });
  assert.equal(a.group, 'A');
  assert.deepEqual(a.rows.filter((row) => row.highlight).map((row) => row.team), ['Borneo FC']);
  assert.equal(mapBetsapiStandings(acc, { homeId: '1', awayId: '2' }), null);
});

test('a league with one table: every column, zones and the CDN logo', () => {
  const table = mapBetsapiStandings(league, { homeId: '12629' });
  assert.deepEqual(table.rows[0], {
    pos: 1, teamId: '395388', team: 'Dewa United FC', logoUrl: 'https://assets.b365api.com/images/team/b/800032.png',
    played: 15, win: 10, draw: 3, loss: 2, goalsFor: 31, goalsAgainst: 15, goalDiff: 16, points: 33, zone: 'up', highlight: false,
  });
  assert.deepEqual([table.rows[3].team, table.rows[3].highlight, table.rows[3].played], ['Persib Bandung', true, 13]);
  assert.deepEqual(table.rows.slice(14).map((row) => row.zone), [null, 'down', 'down', 'down']);
  assert.deepEqual([table.title, table.group, table.round], ['Super League 26/27', null, { current: 15, max: 34 }]);
  assert.equal(mapBetsapiStandings(league, {}).rows.length, 18);
});

test('subtitle and signed goal difference', () => {
  assert.equal(standingsSubtitle(mapBetsapiStandings(league, {})), 'Super League 26/27 · Pekan 15');
  assert.equal(standingsSubtitle(mapBetsapiStandings(acc, { homeId: '12629' })), 'ASEAN Club Championship 26/27 · Grup B · Pekan 4');
  assert.equal(standingsSubtitle(null), '');
  assert.deepEqual([formatGoalDiff(13), formatGoalDiff(0), formatGoalDiff(-3)], ['+13', '0', '-3']);
});

test('odd rows are dropped; nothing to show is null', () => {
  const row = { pos: '1', team: { id: '7', name: 'Solo FC', image_id: '' }, win: '1', draw: '0', loss: '0', goalsfor: '2', goalsagainst: '0', points: '3' };
  const one = mapBetsapiStandings({ overall: { tables: [{ name: 'Cup', rows: [row, { pos: 'x' }, null] }] } }, {});
  assert.deepEqual([one.title, one.group, one.round, one.rows.length, one.rows[0].logoUrl], ['Cup', null, null, 1, null]);
  assert.equal(mapBetsapiStandings(undefined, {}), null);
  assert.equal(mapBetsapiStandings({ overall: { tables: [{ name: 'Cup', rows: [] }] } }, {}), null);
});
```

- [ ] **Step 2:** jalankan → FAIL (modul tidak ada).

- [ ] **Step 3: Implementasi** `src/modules/standings/mappers/betsapi-standings.js`:

```js
const count = (value) => (/^\d+$/.test(String(value ?? '')) ? Number(value) : null);
const logo = (imageId) => (/^\d+$/.test(String(imageId ?? '')) ? `https://assets.b365api.com/images/team/b/${imageId}.png` : null);

/** "Relegation…" goes down; any other promotion label (Champions League, Playoffs, …) goes up. */
function zoneOf(promotion) {
  if (typeof promotion?.name !== 'string' || !promotion.name) return null;
  return /relegation/i.test(promotion.name) ? 'down' : 'up';
}

function mapRow(row, ids) {
  const [pos, win, draw, loss, goalsFor, goalsAgainst, points] = [
    row?.pos, row?.win, row?.draw, row?.loss, row?.goalsfor, row?.goalsagainst, row?.points,
  ].map(count);
  if ([pos, win, draw, loss, goalsFor, goalsAgainst, points].includes(null) || !row.team?.name) return null;
  const teamId = String(row.team.id ?? '');
  return {
    pos, teamId, team: row.team.name, logoUrl: logo(row.team.image_id), played: win + draw + loss, win, draw, loss,
    goalsFor, goalsAgainst, goalDiff: goalsFor - goalsAgainst, points, zone: zoneOf(row.promotion), highlight: ids.includes(teamId),
  };
}

/**
 * @typedef {{pos: number, teamId: string, team: string, logoUrl: string | null, played: number, win: number, draw: number,
 *   loss: number, goalsFor: number, goalsAgainst: number, goalDiff: number, points: number, zone: 'up' | 'down' | null,
 *   highlight: boolean}} StandingRow
 * @typedef {{title: string, group: string | null, round: {current: number, max: number | null} | null, rows: StandingRow[]}} Standings
 */

/**
 * BetsAPI v2 league/table → the table holding a team of the active match (one group of a cup), or the only table.
 * @param {any} results `results` of league/table
 * @param {{homeId?: string | number, awayId?: string | number}} teams BetsAPI team ids of the active match
 * @returns {Standings | null}
 */
export function mapBetsapiStandings(results, { homeId, awayId } = {}) {
  const tables = Array.isArray(results?.overall?.tables) ? results.overall.tables : [];
  const ids = [homeId, awayId].filter((id) => id !== undefined && id !== null && id !== '').map(String);
  const holds = (table) => Array.isArray(table?.rows) && table.rows.some((row) => ids.includes(String(row?.team?.id)));
  const table = tables.find(holds) ?? (tables.length === 1 ? tables[0] : null);
  if (!table) return null;
  const rows = (Array.isArray(table.rows) ? table.rows : []).map((row) => mapRow(row, ids)).filter(Boolean)
    .sort((a, b) => a.pos - b.pos);
  if (!rows.length) return null;
  const current = count(table.currentround);
  return {
    title: String(table.name ?? '').replace(/,\s*Group\s+\S+$/i, '').trim(),
    group: typeof table.groupname === 'string' && table.groupname ? table.groupname : null,
    round: current ? { current, max: count(table.maxrounds) } : null,
    rows,
  };
}

/** "Super League 26/27 · Pekan 15", "ASEAN Club Championship 26/27 · Grup B · Pekan 4". */
export function standingsSubtitle(standings) {
  if (!standings) return '';
  return [standings.title, standings.group && `Grup ${standings.group}`, standings.round && `Pekan ${standings.round.current}`]
    .filter(Boolean).join(' · ');
}

/** +13, 0, -3 */
export function formatGoalDiff(value) {
  return value > 0 ? `+${value}` : String(value);
}
```

- [ ] **Step 4:** jalankan → PASS.
- [ ] **Step 5: Commit** "Map BetsAPI league tables to the active match's standings".

---

### Task 3: Baris vMix

**Files:** Create `src/modules/standings/mappers/vmix-standings.js`. Test: `test/standings.test.js`.

- [ ] **Step 1: Test gagal** (import `standingsColumns, toVmixStandingsRow`):

```js
test('the vMix row always has 222 columns', () => {
  const standings = mapBetsapiStandings(acc, { homeId: '12629' });
  const row = toVmixStandingsRow({ standings });
  assert.deepEqual(Object.keys(row), standingsColumns);
  assert.equal(standingsColumns.length, 2 + 20 * 11);
  assert.deepEqual([row['title.Text'], row['subtitle.Text']], ['KLASEMEN', 'ASEAN Club Championship 26/27 · Grup B · Pekan 4']);
  assert.deepEqual(
    ['pos', 'team', 'played', 'win', 'draw', 'loss', 'gf', 'ga', 'gd', 'points'].map((name) => row[`row1-${name}.Text`]),
    ['1', 'Johor Darul Takzim', '3', '3', '0', '0', '14', '1', '+13', '9'],
  );
  assert.equal(row['row1-logo.Source'], 'https://assets.b365api.com/images/team/b/3327.png');
  assert.deepEqual([row['row7-points.Text'], row['row7-gd.Text'], row['row8-team.Text']], ['0', '-13', '']);

  const empty = toVmixStandingsRow({ standings: null });
  assert.deepEqual(Object.keys(empty), standingsColumns);
  assert.deepEqual(Object.entries(empty).filter(([, value]) => value !== ''), [['title.Text', 'KLASEMEN']]);
});
```

- [ ] **Step 2:** jalankan → FAIL.

- [ ] **Step 3: Implementasi**:

```js
import { formatGoalDiff, standingsSubtitle } from './betsapi-standings.js';

/** Fixed so the columns never change between leagues: 20 covers an 18-team league and every cup group. */
const slots = Array.from({ length: 20 }, (_, i) => i + 1);
const fields = [
  ['pos', 'Text', (row) => row.pos],
  ['logo', 'Source', (row) => row.logoUrl],
  ['team', 'Text', (row) => row.team],
  ['played', 'Text', (row) => row.played],
  ['win', 'Text', (row) => row.win],
  ['draw', 'Text', (row) => row.draw],
  ['loss', 'Text', (row) => row.loss],
  ['gf', 'Text', (row) => row.goalsFor],
  ['ga', 'Text', (row) => row.goalsAgainst],
  ['gd', 'Text', (row) => formatGoalDiff(row.goalDiff)],
  ['points', 'Text', (row) => row.points],
];

export const standingsColumns = ['title.Text', 'subtitle.Text', ...slots.flatMap((n) => fields.map(([name, kind]) => `row${n}-${name}.${kind}`))];

/**
 * One row for the standings GT title. Columns are GT field names (layer + ".Text", or ".Source" for images) so vMix
 * Auto mapping binds by name. Empty slots are "". Logos are absolute BetsAPI CDN URLs.
 * @param {{standings: import('./betsapi-standings.js').Standings | null}} snapshot
 */
export function toVmixStandingsRow({ standings }) {
  const values = { 'title.Text': 'KLASEMEN', 'subtitle.Text': standingsSubtitle(standings) };
  for (const n of slots) {
    const row = standings?.rows[n - 1];
    for (const [name, kind, read] of fields) values[`row${n}-${name}.${kind}`] = row ? String(read(row) ?? '') : '';
  }
  return values;
}
```

- [ ] **Step 4:** PASS. **Step 5: Commit** "Add the standings vMix row".

---

### Task 4: Cache, query, dan `/api/standings`

**Files:** Create `src/modules/standings/lib/standings-cache.js`, `src/modules/standings/queries/standings-query.js`, `src/app/api/standings/route.js`. Test: `test/standings.test.js`.

- [ ] **Step 1: Test gagal** (import `readStandings` dari `../src/modules/standings/lib/standings-cache.js`):

```js
test('standings are read once per 10 minutes; a failure keeps the last table and retries after a minute', async () => {
  delete globalThis[Symbol.for('skorina-tv.standings')];
  let calls = 0;
  let next = { standings: { rows: [1] }, error: null };
  const load = async () => { calls += 1; return next; };
  assert.deepEqual(await readStandings('e1', load, { now: 0 }), next);
  await readStandings('e1', load, { now: 599_999 });
  assert.equal(calls, 1);
  next = { standings: null, error: 'down' };
  assert.deepEqual(await readStandings('e1', load, { now: 600_000 }), { standings: { rows: [1] }, error: 'down' });
  await readStandings('e1', load, { now: 659_999 });
  assert.equal(calls, 2);
  next = { standings: { rows: [2] }, error: null };
  assert.deepEqual(await readStandings('e1', load, { now: 660_000 }), next);
  assert.equal(calls, 3);
  const thrown = await readStandings('e2', async () => { throw new Error('x'); }, { now: 0 });
  assert.deepEqual(thrown, { standings: null, error: 'BetsAPI belum bisa dihubungi.' });
});
```

- [ ] **Step 2:** FAIL.

- [ ] **Step 3: Cache** `src/modules/standings/lib/standings-cache.js`:

```js
const cacheKey = Symbol.for('skorina-tv.standings');
export const standingsTtlMs = 10 * 60_000;
const retryMs = 60_000;

/**
 * One read per key (a BetsAPI event) per 10 minutes and server instance, shared by concurrent callers: a table only
 * changes after full-time. A failed read keeps the last standings that worked, with the error, and is retried after a minute.
 * @param {string} key
 * @param {() => Promise<{standings: any, error: string | null}>} load
 */
export function readStandings(key, load, { ttlMs = standingsTtlMs, now = Date.now() } = {}) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const previous = cache.get(key);
  if (previous && now - previous.at < ttlMs) return previous.result;
  const entry = { at: now, result: null };
  entry.result = (async () => {
    const value = await load().catch(() => ({ standings: null, error: 'BetsAPI belum bisa dihubungi.' }));
    if (!value.error) return value;
    entry.at = now - ttlMs + retryMs;
    return { standings: previous ? (await previous.result).standings : null, error: value.error };
  })();
  cache.set(key, entry);
  return entry.result;
}
```

- [ ] **Step 4:** PASS.

- [ ] **Step 5: Query** `src/modules/standings/queries/standings-query.js`:

```js
import 'server-only';

import { publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchBetsEvent, fetchBetsTable, hasBetsToken } from '../../score/api/betsapi';
import { readStandings } from '../lib/standings-cache';
import { mapBetsapiStandings } from '../mappers/betsapi-standings';

/** The event (shared 4 s cache with the score poll) names the league and both teams; the table comes from league/table. */
async function loadStandings(eventId) {
  const event = await fetchBetsEvent(eventId);
  if (!event.ok) return { standings: null, error: event.error };
  const leagueId = event.event.league?.id;
  if (!leagueId) return { standings: null, error: 'Laga BetsAPI ini tidak punya liga.' };
  const table = await fetchBetsTable(String(leagueId));
  if (!table.ok) return { standings: null, error: table.error };
  const standings = mapBetsapiStandings(table.results, { homeId: event.event.home?.id, awayId: event.event.away?.id });
  return { standings, error: standings ? null : 'Liga ini belum punya klasemen di BetsAPI.' };
}

/**
 * Standings of the active match's league (its group in a cup), from its BetsAPI event. Without an event or token: empty.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, available: boolean,
 *   standings: import('../mappers/betsapi-standings.js').Standings | null, error: string | null}>}
 */
export async function getStandings() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const eventId = active?.betsapiEventId;
  if (!eventId || !hasBetsToken()) return { match, available: false, standings: null, error: null };
  const { standings, error } = await readStandings(eventId, () => loadStandings(eventId));
  return { match, available: Boolean(standings), standings, error };
}
```

- [ ] **Step 6:** Baca panduan route handler di `node_modules/next/dist/docs/` (cari `route.js` / Route Handlers), pastikan pola `src/app/api/lineup/route.js` masih berlaku.

- [ ] **Step 7: Route** `src/app/api/standings/route.js`:

```js
import { json, requireReader } from '../../../modules/auth/route-guard';
import { toVmixStandingsRow } from '../../../modules/standings/mappers/vmix-standings';
import { getStandings } from '../../../modules/standings/queries/standings-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** Standings of the active match's league. `?format=vmix` returns one row for the GT title. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getStandings();
  if (new URL(request.url).searchParams.get('format') === 'vmix') return json([toVmixStandingsRow(snapshot)]);
  return json(snapshot);
}
```

- [ ] **Step 8:** `npm test` → semua PASS. **Commit** "Serve the active match's standings at /api/standings".

---

### Task 5: Layout, `SqueezeLine`, grafik, halaman

**Files:** Create `src/components/output/squeeze-line.js`, `src/modules/standings/lib/standings-layout.js`, `src/modules/standings/components/use-standings.js`, `src/modules/standings/components/standings-graphic.js`, `src/modules/standings/sections/standings-section.js`, `src/app/standings/page.js`. Modify `src/modules/lineup/components/lineup-graphic.js`, `src/app/pratinjau/[id]/[kind]/page.js`.

- [ ] **Step 1: Test gagal** (import `rowHeight` dari `../src/modules/standings/lib/standings-layout.js` sebagai `standingsRowHeight`):

```js
test('rows share the panel, at most 56 px', () => {
  // 864 panel − 4 border − 2×10 padding − 44 column header = 796.
  assert.deepEqual([18, 7, 20, 0].map(standingsRowHeight), [44, 56, 39, 56]);
});
```

- [ ] **Step 2:** FAIL. **Step 3: Layout** `src/modules/standings/lib/standings-layout.js`:

```js
/** Geometry of /standings in artwork pixels, on the line-up artwork: title and panel edges match /lineup. */
export const artwork = { width: 1920, height: 1080 };
export const title = { top: 72, size: 56 };
export const subtitle = { top: 136, size: 22 };
export const panel = { top: 168, bottom: 48, side: 80, radius: 36, border: 2, padding: 24, paddingY: 10 };
export const header = { height: 44 };
/** `inset` leaves room for the 6 px zone bar at the left of a row. */
export const columns = { gap: 18, inset: 22, zone: 6, pos: 48, logo: 48, stat: 76, points: 96 };
export const type = { header: 18, team: 26, number: 34, points: 38 };
export const zoneColors = { up: '#22c55e', down: '#ef4444' };
/** Height left for rows: 864 panel − 4 border − 2×10 padding − 44 column header. */
export const rows = { area: 796, max: 56 };

/** Rows split the panel: 44 px for 18 teams, 56 px (the most) for a cup group of 7. */
export function rowHeight(count) {
  return count ? Math.min(rows.max, Math.floor(rows.area / count)) : rows.max;
}
```

- [ ] **Step 4:** PASS.

- [ ] **Step 5: `SqueezeLine`.** Pindahkan fungsi `Line` dari `lineup-graphic.js` (baris 16–41, beserta komentarnya) ke `src/components/output/squeeze-line.js` sebagai `export default function SqueezeLine({ size, className = '', children })` dengan isi identik, diawali `'use client';` dan `import { useLayoutEffect, useRef, useState } from 'react';`. Di `lineup-graphic.js`: hapus `Line`, hapus import React yang tidak terpakai lagi, tambah `import SqueezeLine from '@/components/output/squeeze-line';`, ganti `<Line ` → `<SqueezeLine ` dan `</Line>` → `</SqueezeLine>`.

- [ ] **Step 6: Hook** `src/modules/standings/components/use-standings.js`:

```js
'use client';

import { useQuery } from '@tanstack/react-query';
import { usePreview } from '@/components/output/preview-context';

async function fetchStandings({ signal }) {
  const response = await fetch('/api/standings', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Klasemen tidak tersedia.');
  return response.json();
}

/** Standings of the active match, refreshed every minute (the server asks BetsAPI at most every 10 minutes). */
export function useStandings(initial) {
  const preview = usePreview();
  return useQuery({
    enabled: !preview,
    queryKey: ['standings'],
    queryFn: fetchStandings,
    initialData: initial,
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  }).data;
}
```

- [ ] **Step 7: Grafik** `src/modules/standings/components/standings-graphic.js`:

```jsx
'use client';

import { useState } from 'react';
import Crest from '@/components/output/crest';
import EventName from '@/components/output/event-name';
import SqueezeLine from '@/components/output/squeeze-line';
import { useCanvasScale } from '@/components/output/use-canvas-scale';
import { artwork as canvas, columns, header, panel, rowHeight, subtitle, title, type, zoneColors } from '../lib/standings-layout';
import { formatGoalDiff, standingsSubtitle } from '../mappers/betsapi-standings';
import { useStandings } from './use-standings';

const stats = [['Main', 'played'], ['M', 'win'], ['S', 'draw'], ['K', 'loss'], ['SG', 'goalDiff']];
const bebas = { fontFamily: 'var(--font-bebas)', lineHeight: 1 };

/** BetsAPI CDN logo in a fixed-width cell; when it fails to load, the initials shield. */
function TeamLogo({ url, name, size }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="relative shrink-0" style={{ width: columns.logo, height: size }}>
      {url && !failed
        ? <img src={url} alt="" className="absolute inset-0 size-full object-contain" onError={() => setFailed(true)} />
        : <Crest url={null} name={name} x={columns.logo / 2} y={size / 2} width={size} height={size} />}
    </span>
  );
}

function Row({ row, height }) {
  return (
    <li
      className="relative flex items-center"
      style={{
        height, gap: columns.gap, paddingLeft: columns.inset,
        background: row.highlight ? 'rgba(255, 255, 255, .18)' : undefined, boxShadow: 'inset 0 1px rgba(255, 255, 255, .16)',
      }}
    >
      {row.zone && <span className="absolute inset-y-0 left-0" style={{ width: columns.zone, background: zoneColors[row.zone] }} />}
      <span className="shrink-0 text-right tabular-nums" style={{ ...bebas, width: columns.pos, fontSize: type.number }}>{row.pos}</span>
      <TeamLogo key={row.logoUrl} url={row.logoUrl} name={row.team} size={Math.min(columns.logo, height - 8)} />
      <SqueezeLine size={type.team} className={row.highlight ? 'font-black' : 'font-extrabold'}>{row.team}</SqueezeLine>
      {stats.map(([, key]) => (
        <span key={key} className="shrink-0 text-center tabular-nums" style={{ ...bebas, width: columns.stat, fontSize: type.number }}>
          {key === 'goalDiff' ? formatGoalDiff(row[key]) : row[key]}
        </span>
      ))}
      <span className="shrink-0 text-center tabular-nums" style={{ ...bebas, width: columns.points, fontSize: type.points }}>{row.points}</span>
    </li>
  );
}

/**
 * League table of the active match over its line-up artwork (score artwork without one): one panel, both teams of
 * the match highlighted, a green or red bar for promotion and relegation places.
 * @param {{initial: Awaited<ReturnType<typeof import('../queries/standings-query.js').getStandings>>}} props
 */
export default function StandingsGraphic({ initial }) {
  const { match, standings } = useStandings(initial);
  const scale = useCanvasScale(canvas);
  const list = standings?.rows ?? [];
  const height = rowHeight(list.length);
  const artworkUrl = match?.lineupArtworkUrl ?? match?.scoreArtworkUrl;

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden font-display text-white"
          style={{
            width: canvas.width,
            height: canvas.height,
            transform: `scale(${scale})`,
            background: `radial-gradient(ellipse at 15% 50%, ${match.homeColor}55, transparent 55%),
              radial-gradient(ellipse at 85% 50%, ${match.awayColor}55, transparent 55%),
              linear-gradient(180deg, #0b0f1c, #05070d)`,
          }}
          aria-label="Klasemen"
        >
          {artworkUrl && <img src={artworkUrl} alt="" className="absolute inset-0 size-full" />}
          <EventName text={match.competition} />
          <h1 className="absolute inset-x-0 m-0 text-center leading-none font-black uppercase" style={{ top: title.top, fontSize: title.size }}>Klasemen</h1>
          {standings && (
            <p className="absolute inset-x-0 m-0 text-center font-semibold text-[#e5dcdc] uppercase" style={{ top: subtitle.top, fontSize: subtitle.size, lineHeight: 1 }}>
              {standingsSubtitle(standings)}
            </p>
          )}
          <section
            className="absolute flex flex-col overflow-hidden border-solid border-white/85 bg-[#110407]/74"
            style={{
              top: panel.top, bottom: panel.bottom, left: panel.side, right: panel.side, padding: `${panel.paddingY}px ${panel.padding}px`,
              borderRadius: panel.radius, borderWidth: panel.border, boxShadow: '0 0 36px rgba(255, 255, 255, .22)',
            }}
          >
            {list.length
              ? (
                <>
                  <div className="flex shrink-0 items-center font-extrabold text-[#ffd8d8] uppercase" style={{ height: header.height, gap: columns.gap, paddingLeft: columns.inset, fontSize: type.header }}>
                    <span className="shrink-0 text-right" style={{ width: columns.pos }}>#</span>
                    <span className="shrink-0" style={{ width: columns.logo }} />
                    <span className="min-w-0 flex-1">Tim</span>
                    {stats.map(([label, key]) => <span key={key} className="shrink-0 text-center" style={{ width: columns.stat }}>{label}</span>)}
                    <span className="shrink-0 text-center" style={{ width: columns.points }}>Poin</span>
                  </div>
                  <ul className="m-0 list-none p-0">
                    {list.map((row) => <Row key={row.teamId || row.pos} row={row} height={height} />)}
                  </ul>
                </>
              )
              : <p className="m-0 grid flex-1 place-items-center text-center font-semibold text-white/80" style={{ fontSize: type.team }}>Klasemen belum tersedia</p>}
          </section>
        </main>
      )}
    </div>
  );
}
```

- [ ] **Step 8: Section + page.** Baca panduan page di `node_modules/next/dist/docs/` dulu.

`src/modules/standings/sections/standings-section.js`:

```js
import { Bebas_Neue, Montserrat } from 'next/font/google';
import { connection } from 'next/server';
import StandingsGraphic from '../components/standings-graphic';
import { getStandings } from '../queries/standings-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['600', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });

export default async function StandingsSection() {
  await connection();
  const initial = await getStandings();
  return (
    <div className={`${bebas.variable} ${montserrat.variable}`}>
      <StandingsGraphic initial={initial} />
    </div>
  );
}
```

`src/app/standings/page.js`:

```js
import StandingsSection from '../../modules/standings/sections/standings-section';

export const metadata = { title: 'Klasemen | Skorina TV' };

export default function StandingsPage() {
  return <StandingsSection />;
}
```

- [ ] **Step 9: Pratinjau.** Di `src/app/pratinjau/[id]/[kind]/page.js`: import `StandingsGraphic from '../../../../modules/standings/components/standings-graphic'`; tambahkan ke `graphics`: `standings: <StandingsGraphic initial={{ match, available: false, standings: null, error: null }} />,`; tambahkan `standings` ke daftar kind di komentar JSDoc.

- [ ] **Step 10:** `npm test` PASS, `npx eslint src/modules/standings src/components/output/squeeze-line.js src/modules/lineup/components/lineup-graphic.js src/app/standings src/app/api/standings` bersih. **Commit** "Draw the standings at /standings over the line-up artwork".

---

### Task 6: Sidebar dan kartu URL vMix

**Files:** Modify `src/components/shell/sidebar.jsx`, `src/modules/config/components/vmix-card.jsx`.

- [ ] **Step 1: Sidebar.** Tambah `ListOrderedIcon` ke import lucide, dan setelah item `lineup`:

```js
  { key: 'standings', href: '/standings', label: 'Klasemen (tab baru)', icon: ListOrderedIcon, external: true },
```

- [ ] **Step 2: Kartu vMix.** Tambah `ListOrderedIcon` ke import lucide dan `import { standingsColumns } from '@/modules/standings/mappers/vmix-standings';`. Setelah grup `Lineup` di `groups`:

```js
    {
      title: 'Klasemen', icon: ListOrderedIcon,
      outputs: [
        { label: 'Grafik klasemen', path: '/standings' },
        { label: 'Klasemen GT', path: '/api/standings?format=vmix', json: true },
      ],
    },
```

dan di `columns` setelah Lineup GT: `{ title: \`Klasemen GT (${standingsColumns.length})\`, columns: standingsColumns },`.

- [ ] **Step 3:** `npm test` dan eslint pada dua file itu. **Commit** "Link the standings from the sidebar and the vMix URL card".

---

### Task 7: Verifikasi, README, HANDOFF

- [ ] **Step 1: Render grup Shopee Cup (dev server user, 3030).** Laga aktif lokal Persib vs JDT (event `12169692`). Pakai 2 request BetsAPI.

```bash
curl -s http://127.0.0.1:3030/api/standings | python3 -m json.tool | head -40
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1920,1080 \
  --screenshot=<scratchpad>/standings-acc.png http://127.0.0.1:3030/standings
```

Bila `/api/standings` butuh token reader, cek `requireReader` dan pakai header yang sama seperti cek `/api/lineup` sebelumnya. Lihat PNG: judul, subjudul "… · Grup B · Pekan 4", 7 baris 56 px, Persib dan JDT tersorot, garis hijau 4 baris atas, logo tampil, artwork lineup di belakang.

- [ ] **Step 2: Render 18 tim (build terpisah 3033).** `npm run build`; `mkdir -p <scratchpad>/run3033 && cp -R .scoreboard <scratchpad>/run3033/`; di salinan itu, ubah `betsapiEventId` laga aktif ke event Super League dari `test/fixtures/betsapi-view-psim-arema-1h.json` (`results[0].id`). Dari `<scratchpad>/run3033` jalankan `node_modules/.bin/next start --port 3033 /Users/riski/Repo/skorina-tv` (path absolut ke binary repo) di background, screenshot `/standings` seperti di atas, lalu hentikan servernya. Cek: 18 baris 44 px muat tanpa terpotong, zona hijau 1–2 dan merah 16–18, nama panjang ("Isenmulang Kalteng FC") tidak meluber.

- [ ] **Step 3: README.** Setelah bagian "## Lineup" (sebelum heading berikutnya) tambahkan bagian "## Klasemen": URL `http://127.0.0.1:3030/standings` (Web Browser input 1920×1080 / 3840×2160), sumber BetsAPI `league/table` dari event BetsAPI laga aktif (grup tim laga aktif untuk turnamen bergrup), logo dari CDN BetsAPI, cache 10 menit, "Klasemen belum tersedia" bila laga tanpa event BetsAPI; Data Source JSON `/api/standings?format=vmix` dengan tabel kolom (`title.Text`, `subtitle.Text`, `row1-pos.Text`, `row1-logo.Source`, `row1-team.Text`, `row1-played/win/draw/loss/gf/ga/gd/points.Text` … `row20-…`), 222 kolom tetap. Di baris README tentang pratinjau, tambahkan `standings` ke daftar kind.

- [ ] **Step 4: HANDOFF.** Ringkasan atas + "Langkah berikutnya": `/standings` selesai di branch (belum deploy, butuh persetujuan user); tambahkan baris peta kode `standings/`; entri Log 17 Des.

- [ ] **Step 5: Commit** "Document the standings page" (README + HANDOFF).
