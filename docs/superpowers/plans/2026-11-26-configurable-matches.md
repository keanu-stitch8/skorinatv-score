# Configurable Matches Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the Persib-vs-Seoul scoreboard into a reusable app: operators create matches in `/config`, pick one active match, and `/`, `/scoreboard`, `/stats` and the vMix JSON endpoints follow it.

**Architecture:** Three modules. `config` owns matches, the active match, artwork and API search. `score` (the current scoreboard module, keyed by match ID) owns the SportAPI feed, operator controls and the videotron output. `stats` owns ESPN statistics and the statistics graphic and reads the score through `score`'s public API. Dependencies point one way: `stats → score → config`. Postgres (Neon) in production, JSON files in `.scoreboard/` locally.

**Tech Stack:** Next.js 16.4 (App Router, `params` is a Promise), React 19, TanStack Query 5, Drizzle ORM 0.45 + drizzle-kit, Postgres/PGlite, Tailwind 4, shadcn (new-york, JSX) on `radix-ui`, lucide-react, `node --test`.

**Spec:** `docs/superpowers/specs/2026-11-26-configurable-matches-design.md`

## Conventions

- Run tests with `npm test` (`node --conditions=react-server --test`). One file: `npm test -- test/<file>.test.js`.
- Code comments and identifiers in English, operator-facing text in Indonesian (as today).
- Relative imports inside `src/modules`, `@/…` alias allowed in components.
- Before writing a route or page, check `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md` / `page.md` (AGENTS.md). Dynamic `params` and `searchParams` are Promises.
- Commit after every task. Messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## File map

| Path | Responsibility |
| --- | --- |
| `src/modules/config/lib/match.js` | Match input parsing, WIB kickoff format, public match shape, Persib seed |
| `src/modules/config/lib/artwork.js` | PNG/JPEG sniffing, size and ratio checks |
| `src/modules/config/stores/postgres-store.js` | Matches, active match, artwork in Postgres |
| `src/modules/config/stores/file-store.js` | Same interface on `.scoreboard/config.json` + `.scoreboard/artwork/` |
| `src/modules/config/services/config-service.js` | Validation + store calls (create, update, duplicate, artwork) |
| `src/modules/config/queries/config-query.js` | Server-only: picks store, caches active match 2 s |
| `src/modules/config/search/sportapi-search.js`, `espn-search.js` | Fixture search per date, 60 s cache |
| `src/modules/config/components/*` | `/config` page, form, search dialog, artwork card, vMix card, `use-matches.js` |
| `src/modules/score/…` | Moved from `src/modules/scoreboard`, keyed by match ID |
| `src/modules/score/components/score-controller.jsx` | New operator dashboard for `/` |
| `src/modules/stats/…` | ESPN client, stats mappers, stats query, stats graphic, generic background |
| `src/modules/auth/route-guard.js`, `page-guard.js` | Shared auth checks for routes and pages |
| `src/components/shell/*` | Havena-style operator shell: top bar, sidebar, match pills, theme, notifications, search |
| `src/components/shadcn/{input,label,switch,dialog,popover}.jsx` | Missing shadcn primitives |
| `src/app/(operator)/…` | `/` and `/config` pages with the shell |
| `src/app/api/config/…` | Config endpoints |
| `src/app/api/score/route.js` | Score endpoint (`/api/sportapi` re-exports it) |

---

### Task 1: Split `scoreboard` into `score` and `stats` (pure move)

**Files:**
- Move: `src/modules/scoreboard/**` → `src/modules/score/**`
- Move to `src/modules/stats/`: `api/espn.js`, `lib/stats.js`, `lib/stats-layout.js`, `mappers/espn-stats.js`, `mappers/vmix-stats.js`, `queries/stats-query.js`, `components/stats-graphic.js`
- Modify imports in: `src/app/**`, `test/*.test.js`, `scripts/gt-psd/build.mjs`, `src/modules/stats/components/stats-graphic.js`, `src/modules/stats/queries/stats-query.js`

- [ ] **Step 1: Move the files**

```bash
git mv src/modules/scoreboard src/modules/score
mkdir -p src/modules/stats/api src/modules/stats/lib src/modules/stats/mappers src/modules/stats/queries src/modules/stats/components
git mv src/modules/score/api/espn.js src/modules/stats/api/espn.js
git mv src/modules/score/lib/stats.js src/modules/stats/lib/stats.js
git mv src/modules/score/lib/stats-layout.js src/modules/stats/lib/stats-layout.js
git mv src/modules/score/mappers/espn-stats.js src/modules/stats/mappers/espn-stats.js
git mv src/modules/score/mappers/vmix-stats.js src/modules/stats/mappers/vmix-stats.js
git mv src/modules/score/queries/stats-query.js src/modules/stats/queries/stats-query.js
git mv src/modules/score/components/stats-graphic.js src/modules/stats/components/stats-graphic.js
```

- [ ] **Step 2: Rewrite import paths**

```bash
grep -rl "modules/scoreboard" src test scripts | xargs sed -i '' 's#modules/scoreboard#modules/score#g'
grep -rlE "modules/score/(lib/stats|mappers/(espn|vmix)-stats|queries/stats-query|components/stats-graphic|api/espn)" src test scripts \
  | xargs sed -E -i '' 's#modules/score/(lib/stats-layout|lib/stats|mappers/espn-stats|mappers/vmix-stats|queries/stats-query|components/stats-graphic|api/espn)#modules/stats/\1#g'
sed -i '' "s#from './use-scoreboard'#from '../../score/components/use-scoreboard'#" src/modules/stats/components/stats-graphic.js
sed -i '' "s#from '../lib/match'#from '../../score/lib/match'#" src/modules/stats/queries/stats-query.js
```

- [ ] **Step 3: Verify nothing still points at the old paths**

Run: `grep -rn "modules/scoreboard\|scoreboard/lib/stats" src test scripts; npm test`
Expected: grep prints nothing; all tests PASS (same count as before the move).

- [ ] **Step 4: Verify the app still builds**

Run: `npm run build`
Expected: build succeeds (routes `/`, `/scoreboard`, `/stats`, `/api/sportapi`, `/api/stats`, `/login`).

- [ ] **Step 5: Commit**

```bash
git add -A src test scripts
git commit -m "Split scoreboard module into score and stats

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 2: Match input, kickoff format and public match (`config/lib/match.js`)

**Files:**
- Create: `src/modules/config/lib/match.js`
- Test: `test/config-match.test.js`

- [ ] **Step 1: Write the failing test**

```js
// test/config-match.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  kickoffLabel, kickoffParts, matchTitle, parseMatchInput, publicMatch, seedMatch, shortKickoff,
} from '../src/modules/config/lib/match.js';

const valid = {
  homeName: ' Indonesia Putri ', awayName: 'Bhutan Putri', homeColor: '#e11d2e', awayColor: '',
  competition: 'FIFA Matchday', date: '2026-11-29', time: '19:00', sportapiFixtureId: '', espnEventId: '',
};

test('parses a manual match and stores kickoff as WIB', () => {
  const { value, errors } = parseMatchInput(valid);
  assert.equal(errors, undefined);
  assert.deepEqual(value, {
    homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', homeColor: '#E11D2E', awayColor: '#E5364D',
    competition: 'FIFA Matchday', kickoffAt: '2026-11-29T12:00:00.000Z',
    sportapiFixtureId: null, sportapiLabel: null, espnEventId: null, espnLabel: null,
  });
});

test('reports each invalid field', () => {
  const { errors, value } = parseMatchInput({
    ...valid, homeName: '', awayColor: 'red', date: '2026-02-31', sportapiFixtureId: 'abc', espnEventId: '12x',
  });
  assert.equal(value, undefined);
  assert.deepEqual(Object.keys(errors).sort(), ['awayColor', 'espnEventId', 'homeName', 'kickoff', 'sportapiFixtureId']);
  assert.ok(parseMatchInput({ ...valid, awayName: 'x'.repeat(41) }).errors.awayName);
  assert.ok(parseMatchInput({ ...valid, time: '7pm' }).errors.kickoff);
  assert.ok(parseMatchInput(null).errors.homeName);
});

test('keeps API labels only together with an ID', () => {
  const { value } = parseMatchInput({
    ...valid, sportapiFixtureId: ' 19234567 ', sportapiLabel: 'Indonesia W vs Bhutan W', espnLabel: 'stale',
  });
  assert.equal(value.sportapiFixtureId, '19234567');
  assert.equal(value.sportapiLabel, 'Indonesia W vs Bhutan W');
  assert.equal(value.espnEventId, null);
  assert.equal(value.espnLabel, null);
});

test('formats kickoff in WIB', () => {
  assert.equal(kickoffLabel('2026-11-29T12:00:00.000Z'), '29 November 2026 · 19.00 WIB');
  assert.deepEqual(kickoffParts('2026-11-29T17:30:00.000Z'), { date: '2026-11-30', time: '00:30' });
  assert.equal(shortKickoff('2026-12-02T12:00:00.000Z'), '02/12');
});

test('public match carries what the outputs need', () => {
  const match = {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: '2026-11-29T12:00:00.000Z', sportapiFixtureId: '1', sportapiLabel: 'A vs B', espnEventId: null,
    espnLabel: null, artworkUpdatedAt: '2026-11-26T10:00:00.000Z',
  };
  assert.deepEqual(publicMatch(match), {
    id: 'm1', homeName: 'A', awayName: 'B', homeColor: '#111111', awayColor: '#222222', competition: 'C',
    kickoffAt: match.kickoffAt, kickoffLabel: '29 November 2026 · 19.00 WIB', sportapi: true, espn: false,
    artworkUrl: `/api/config/matches/m1/artwork?v=${Date.parse(match.artworkUpdatedAt)}`,
  });
  assert.equal(publicMatch({ ...match, artworkUpdatedAt: null }).artworkUrl, null);
  assert.equal(publicMatch(null), null);
  assert.equal(matchTitle(match), 'A vs B');
});

test('seed is the Persib match that the migration inserts', () => {
  assert.equal(seedMatch.id, '00000000-0000-4000-8000-000000002511');
  assert.equal(kickoffLabel(seedMatch.kickoffAt), '25 November 2026 · 19.15 WIB');
  assert.equal(seedMatch.sportapiFixtureId, '18612737');
  assert.equal(seedMatch.espnEventId, '401912753');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- test/config-match.test.js`
Expected: FAIL with `Cannot find module '.../src/modules/config/lib/match.js'`

- [ ] **Step 3: Write the implementation**

```js
// src/modules/config/lib/match.js
const zone = 'Asia/Jakarta';
export const defaultColors = { home: '#2F6BFF', away: '#E5364D' };

/** Persib vs FC Seoul, 25 November 2026. Migration 0002 and the local file store insert exactly this. */
export const seedMatch = {
  id: '00000000-0000-4000-8000-000000002511',
  homeName: 'Persib Bandung',
  awayName: 'FC Seoul',
  homeColor: '#1A5FF0',
  awayColor: '#D8182C',
  competition: 'AFC Champions League Two',
  kickoffAt: '2026-11-25T12:15:00.000Z',
  sportapiFixtureId: '18612737',
  sportapiLabel: 'Persib Bandung vs FC Seoul',
  espnEventId: '401912753',
  espnLabel: 'Persib Bandung vs FC Seoul',
};

const hexColor = /^#[0-9a-f]{6}$/i;
const numericId = /^\d{1,15}$/;
const partsFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const dateLabel = new Intl.DateTimeFormat('id-ID', { timeZone: zone, day: 'numeric', month: 'long', year: 'numeric' });
const timeLabel = new Intl.DateTimeFormat('id-ID', { timeZone: zone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function clean(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/** WIB date and time of a kickoff, as the form shows them. */
export function kickoffParts(kickoffAt) {
  const parts = Object.fromEntries(partsFormat.formatToParts(new Date(kickoffAt)).map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

/** "29 November 2026 · 19.00 WIB" */
export function kickoffLabel(kickoffAt) {
  const date = new Date(kickoffAt);
  return `${dateLabel.format(date)} · ${timeLabel.format(date)} WIB`;
}

/** "29/11", for the match pills. */
export function shortKickoff(kickoffAt) {
  const { date } = kickoffParts(kickoffAt);
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

export function matchTitle(match) {
  return `${match.homeName} vs ${match.awayName}`;
}

/**
 * Validates the match form. Kickoff arrives as a WIB date (YYYY-MM-DD) and time (HH:MM).
 * @returns {{value: object} | {errors: Record<string, string>}}
 */
export function parseMatchInput(input) {
  const source = input && typeof input === 'object' ? input : {};
  const errors = {};

  const homeName = clean(source.homeName);
  const awayName = clean(source.awayName);
  if (!homeName || homeName.length > 40) errors.homeName = 'Isi nama tim kandang, maksimal 40 karakter.';
  if (!awayName || awayName.length > 40) errors.awayName = 'Isi nama tim tamu, maksimal 40 karakter.';

  const competition = clean(source.competition);
  if (competition.length > 60) errors.competition = 'Nama kompetisi maksimal 60 karakter.';

  const color = (side) => {
    const value = clean(source[`${side}Color`]);
    if (!value) return defaultColors[side];
    if (!hexColor.test(value)) {
      errors[`${side}Color`] = 'Gunakan warna format #RRGGBB.';
      return null;
    }
    return value.toUpperCase();
  };
  const homeColor = color('home');
  const awayColor = color('away');

  const date = clean(source.date);
  const time = clean(source.time);
  let kickoffAt = null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(time)) {
    const parsed = new Date(`${date}T${time}:00+07:00`);
    // Round trip rejects dates that JavaScript would roll over, such as 31 February.
    if (!Number.isNaN(parsed.getTime())) {
      const back = kickoffParts(parsed);
      if (back.date === date && back.time === time) kickoffAt = parsed.toISOString();
    }
  }
  if (!kickoffAt) errors.kickoff = 'Isi tanggal dan jam kickoff yang valid.';

  const sportapiFixtureId = clean(source.sportapiFixtureId) || null;
  if (sportapiFixtureId && !numericId.test(sportapiFixtureId)) errors.sportapiFixtureId = 'Fixture ID SportAPI harus angka.';
  const espnEventId = clean(source.espnEventId) || null;
  if (espnEventId && !numericId.test(espnEventId)) errors.espnEventId = 'Event ID ESPN harus angka.';
  const label = (value, id) => (id ? clean(value).slice(0, 120) || null : null);

  if (Object.keys(errors).length) return { errors };
  return {
    value: {
      homeName, awayName, homeColor, awayColor, competition, kickoffAt,
      sportapiFixtureId, sportapiLabel: label(source.sportapiLabel, sportapiFixtureId),
      espnEventId, espnLabel: label(source.espnLabel, espnEventId),
    },
  };
}

/** The part of a match that every score snapshot carries to the outputs. */
export function publicMatch(match) {
  if (!match) return null;
  return {
    id: match.id,
    homeName: match.homeName,
    awayName: match.awayName,
    homeColor: match.homeColor,
    awayColor: match.awayColor,
    competition: match.competition,
    kickoffAt: match.kickoffAt,
    kickoffLabel: kickoffLabel(match.kickoffAt),
    sportapi: Boolean(match.sportapiFixtureId),
    espn: Boolean(match.espnEventId),
    artworkUrl: match.artworkUpdatedAt
      ? `/api/config/matches/${match.id}/artwork?v=${Date.parse(match.artworkUpdatedAt)}`
      : null,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- test/config-match.test.js`
Expected: PASS (6 tests)

- [ ] **Step 5: Commit**

```bash
git add src/modules/config/lib/match.js test/config-match.test.js
git commit -m "Add match input parsing and WIB kickoff format

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Artwork validation (`config/lib/artwork.js`)

**Files:**
- Create: `src/modules/config/lib/artwork.js`
- Test: `test/config-artwork.test.js`

- [ ] **Step 1: Write the failing test**

```js
// test/config-artwork.test.js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectArtwork, maxArtworkBytes } from '../src/modules/config/lib/artwork.js';

function png(width, height, padding = 0) {
  const bytes = new Uint8Array(33 + padding);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function jpeg(width, height) {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, // APP0, skipped
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03,
    0, 0, 0, 0, 0, 0, 0, 0, 0,
    0xff, 0xd9,
  ]);
}

test('accepts PNG and JPEG with the artwork ratio, including 2x exports', () => {
  assert.deepEqual(inspectArtwork(png(1670, 941)), { contentType: 'image/png', width: 1670, height: 941 });
  assert.deepEqual(inspectArtwork(jpeg(3340, 1882)), { contentType: 'image/jpeg', width: 3340, height: 1882 });
  assert.equal(inspectArtwork(png(1920, 1080)).contentType, 'image/png'); // 0.2% off, still fits
});

test('rejects other ratios, other formats, empty and oversized files', () => {
  assert.match(inspectArtwork(png(1080, 1080)).error, /1080×1080.*1670×941/);
  assert.match(inspectArtwork(new TextEncoder().encode('<svg></svg>')).error, /PNG atau JPEG/);
  assert.match(inspectArtwork(new Uint8Array()).error, /kosong/);
  assert.match(inspectArtwork(png(1670, 941, maxArtworkBytes)).error, /4 MB/);
  assert.match(inspectArtwork(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])).error, /ukuran/);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- test/config-artwork.test.js`
Expected: FAIL with `Cannot find module`

- [ ] **Step 3: Write the implementation**

```js
// src/modules/config/lib/artwork.js
import { artwork } from '../../stats/lib/stats-layout.js';

/** Under Vercel's 4.5 MB request body limit. */
export const maxArtworkBytes = 4 * 1024 * 1024;
const ratioTolerance = 0.01;
const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(bytes) {
  if (bytes.length < 24 || !pngSignature.every((value, i) => bytes[i] === value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { contentType: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
}

/** Reads the frame size from the first SOF marker. */
function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 8 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2;
      continue;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return {
        contentType: 'image/jpeg',
        height: (bytes[i + 5] << 8) | bytes[i + 6],
        width: (bytes[i + 7] << 8) | bytes[i + 8],
      };
    }
    i += 2 + length;
  }
  return { contentType: 'image/jpeg', width: 0, height: 0 };
}

/**
 * Checks an uploaded statistics artwork by its bytes, never by the declared type.
 * @param {Uint8Array} bytes
 * @returns {{contentType: string, width: number, height: number} | {error: string}}
 */
export function inspectArtwork(bytes) {
  if (!bytes?.length) return { error: 'File artwork kosong.' };
  if (bytes.length > maxArtworkBytes) {
    return { error: `File ${(bytes.length / 1024 / 1024).toFixed(1)} MB. Maksimal 4 MB.` };
  }

  const image = pngSize(bytes) ?? jpegSize(bytes);
  if (!image) return { error: 'Gunakan file PNG atau JPEG.' };
  if (!image.width || !image.height) return { error: 'Tidak bisa membaca ukuran gambar.' };

  const expected = artwork.width / artwork.height;
  if (Math.abs(image.width / image.height - expected) / expected > ratioTolerance) {
    return {
      error: `Ukuran ${image.width}×${image.height}. Rasio harus sama dengan ${artwork.width}×${artwork.height}, misalnya ${artwork.width}×${artwork.height} atau ${artwork.width * 2}×${artwork.height * 2}.`,
    };
  }
  return image;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- test/config-artwork.test.js`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add src/modules/config/lib/artwork.js test/config-artwork.test.js
git commit -m "Validate statistics artwork by its bytes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Schema and migrations 0002/0003, score stores keyed by match ID

**Files:**
- Modify: `src/db/schema.js`
- Create (generated): `src/db/migrations/0002_matches.sql`, `src/db/migrations/0003_scoreboards_by_match.sql`, snapshots, journal
- Modify: `src/modules/score/stores/postgres-store.js`, `src/modules/score/stores/file-store.js` (parameter name only), `src/modules/score/queries/scoreboard-query.js`
- Modify: `test/store.test.js`
- Test: `test/migration.test.js`

- [ ] **Step 1: First schema step (new tables, nullable `match_id`)**

Replace `src/db/schema.js` with:

```js
import { boolean, customType, integer, jsonb, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

const bytea = customType({ dataType: () => 'bytea' });

/** One row per configured match. API IDs are optional; without them the match runs manually. */
export const matches = pgTable('matches', {
  id: uuid().primaryKey().defaultRandom(),
  homeName: text().notNull(),
  awayName: text().notNull(),
  homeColor: text().notNull().default('#2F6BFF'),
  awayColor: text().notNull().default('#E5364D'),
  competition: text().notNull().default(''),
  kickoffAt: timestamp({ withTimezone: true }).notNull(),
  sportapiFixtureId: text(),
  sportapiLabel: text(),
  espnEventId: text(),
  espnLabel: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Kept apart from `matches` so listing matches never loads image bytes. */
export const matchArtwork = pgTable('match_artwork', {
  matchId: uuid().primaryKey().references(() => matches.id, { onDelete: 'cascade' }),
  content: bytea().notNull(),
  contentType: text().notNull(),
  width: integer().notNull(),
  height: integer().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

/** Single row (id = 1). RESTRICT keeps the active match from being deleted. */
export const activeMatch = pgTable('active_match', {
  id: integer().primaryKey().default(1),
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'restrict' }),
});

/** One row per match. Feed columns belong to the poller, `mode` and `manual` to the operator. */
export const scoreboards = pgTable('scoreboards', {
  matchDate: text().primaryKey(),
  matchId: uuid().references(() => matches.id, { onDelete: 'cascade' }),
  instance: uuid().notNull().defaultRandom(),
  revision: integer().notNull().default(0),
  polling: boolean().notNull().default(true),
  mode: text().notNull().default('auto'),
  manual: jsonb().notNull().default({ home: 0, away: 0, status: 'Scheduled', minute: null }),
  live: jsonb(),
  fixtureId: text(),
  checkedAt: timestamp({ withTimezone: true }),
  finished: boolean().notNull().default(false),
  nextCheckAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  error: text(),
  remaining: integer(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});
```

- [ ] **Step 2: Generate migration 0002**

Run: `npx drizzle-kit generate --name matches`
Expected: creates `src/db/migrations/0002_matches.sql` with `CREATE TABLE "matches"`, `"match_artwork"`, `"active_match"`, `ALTER TABLE "scoreboards" ADD COLUMN "match_id" uuid` and the three foreign keys. No interactive prompt (only additions).

- [ ] **Step 3: Append the data migration to 0002**

Append to the end of `src/db/migrations/0002_matches.sql`:

```sql
--> statement-breakpoint
INSERT INTO "matches" ("id", "home_name", "away_name", "home_color", "away_color", "competition", "kickoff_at", "sportapi_fixture_id", "sportapi_label", "espn_event_id", "espn_label")
VALUES ('00000000-0000-4000-8000-000000002511', 'Persib Bandung', 'FC Seoul', '#1A5FF0', '#D8182C', 'AFC Champions League Two', '2026-11-25T12:15:00Z', '18612737', 'Persib Bandung vs FC Seoul', '401912753', 'Persib Bandung vs FC Seoul');
--> statement-breakpoint
INSERT INTO "active_match" ("id", "match_id") VALUES (1, '00000000-0000-4000-8000-000000002511');
--> statement-breakpoint
UPDATE "scoreboards" SET "match_id" = '00000000-0000-4000-8000-000000002511' WHERE "match_date" = '2026-11-25';
--> statement-breakpoint
DELETE FROM "scoreboards" WHERE "match_id" IS NULL;
```

The values must equal `seedMatch` in `src/modules/config/lib/match.js`.

- [ ] **Step 4: Second schema step (key scoreboards by match)**

In `src/db/schema.js`, change the first two columns of `scoreboards` to:

```js
export const scoreboards = pgTable('scoreboards', {
  matchId: uuid().primaryKey().references(() => matches.id, { onDelete: 'cascade' }),
  instance: uuid().notNull().defaultRandom(),
```

(`matchDate` is removed.)

Run: `npx drizzle-kit generate --name scoreboards_by_match`
Expected: creates `0003_scoreboards_by_match.sql` that drops `match_date` (and its primary key), sets `match_id` NOT NULL and adds the primary key on `match_id`. Only a column drop, so drizzle-kit does not ask about renames. Open the file and check those statements are there; if the `SET NOT NULL` is missing, add `ALTER TABLE "scoreboards" ALTER COLUMN "match_id" SET NOT NULL;--> statement-breakpoint` before the primary key statement.

- [ ] **Step 5: Write the migration upgrade test**

```js
// test/migration.test.js
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { seedMatch } from '../src/modules/config/lib/match.js';

const folder = 'src/db/migrations';

/** Applies only the first `count` migrations, like a database deployed before this change. */
async function migrateUpTo(db, count) {
  const dir = mkdtempSync(join(tmpdir(), 'skorina-migrations-'));
  const journal = JSON.parse(readFileSync(join(folder, 'meta/_journal.json'), 'utf8'));
  const entries = journal.entries.slice(0, count);
  mkdirSync(join(dir, 'meta'));
  writeFileSync(join(dir, 'meta/_journal.json'), JSON.stringify({ ...journal, entries }));
  for (const entry of entries) copyFileSync(join(folder, `${entry.tag}.sql`), join(dir, `${entry.tag}.sql`));
  await migrate(db, { migrationsFolder: dir });
}

test('upgrades the Persib scoreboard row to the seeded, active match', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrateUpTo(db, 2);
  await db.execute(sql`insert into scoreboards (match_date, mode, manual) values
    ('2026-11-25', 'manual', '{"home":3,"away":1,"status":"FT","minute":null}'),
    ('2026-09-16', 'auto', '{"home":0,"away":0,"status":"Scheduled","minute":null}')`);

  await migrate(db, { migrationsFolder: folder });

  const scores = (await db.execute(sql`select match_id, mode, manual from scoreboards`)).rows;
  assert.deepEqual(scores, [{ match_id: seedMatch.id, mode: 'manual', manual: { home: 3, away: 1, status: 'FT', minute: null } }]);
  const active = (await db.execute(sql`select match_id from active_match`)).rows;
  assert.deepEqual(active, [{ match_id: seedMatch.id }]);
  const [persib] = (await db.execute(sql`select home_name, kickoff_at from matches`)).rows;
  assert.equal(persib.home_name, 'Persib Bandung');
  assert.equal(new Date(persib.kickoff_at).toISOString(), seedMatch.kickoffAt);
});

test('a fresh database starts with Persib active', async () => {
  const db = drizzle({ client: new PGlite(), casing: 'snake_case' });
  await migrate(db, { migrationsFolder: folder });
  const rows = (await db.execute(sql`select match_id from active_match`)).rows;
  assert.deepEqual(rows, [{ match_id: seedMatch.id }]);
});
```

- [ ] **Step 6: Key the score stores by match ID**

In `src/modules/score/stores/postgres-store.js` change the factory head:

```js
/** Postgres store shared by every Vercel instance. `db` is a Drizzle handle (node-postgres or PGlite). */
export function createPostgresStore(db, matchId) {
  const where = eq(scoreboards.matchId, matchId);
  let ready;

  function ensureRow() {
    ready ??= db.insert(scoreboards).values({ matchId, nextCheckAt: new Date(0) }).onConflictDoNothing().catch((error) => {
      ready = undefined;
      throw error;
    });
    return ready;
  }
```

In `src/modules/score/stores/file-store.js` rename the first parameter and the path:

```js
export function createFileStore(matchId, directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, `${matchId}.json`);
```

In `src/modules/score/queries/scoreboard-query.js` key both stores by the seed ID for now (Task 8 switches to the active match):

```js
import { seedMatch } from '../../config/lib/match';
// …
      globalThis[storeKey] = createPostgresStore(getDb(), seedMatch.id);
// …
      globalThis[storeKey] = createFileStore(seedMatch.id);
```

and remove the now unused `import { match } from '../lib/match';` line.

In `test/store.test.js` replace `const date = '2026-11-25';` with:

```js
import { seedMatch } from '../src/modules/config/lib/match.js';

const matchId = seedMatch.id;
const date = '2026-11-25';
```

and replace every `createPostgresStore(db, date)` and `createFileStore(date, …)` with `createPostgresStore(db, matchId)` and `createFileStore(matchId, …)`. Keep `date` for the fixture object.

- [ ] **Step 7: Run all tests**

Run: `npm test`
Expected: PASS, including the two new migration tests.

- [ ] **Step 8: Commit**

```bash
git add src/db test/migration.test.js test/store.test.js src/modules/score
git commit -m "Add matches, artwork and active match tables

Scoreboards are keyed by match ID. Migration 0002 seeds Persib vs FC Seoul,
makes it active and moves its existing score row.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Config stores (Postgres and file)

**Files:**
- Create: `src/modules/config/stores/postgres-store.js`
- Create: `src/modules/config/stores/file-store.js`
- Test: `test/config-store.test.js`

Both stores return the same match record:

```js
{ id, homeName, awayName, homeColor, awayColor, competition, kickoffAt /* ISO */, sportapiFixtureId, sportapiLabel,
  espnEventId, espnLabel, artworkUpdatedAt /* ISO | null */ }
```

Interface: `list()`, `get(id)`, `activeId()`, `create(value)`, `update(id, value)`, `remove(id)`, `setActive(id)`, `artwork(id)`, `saveArtwork(id, art)`, `removeArtwork(id)`. Unknown IDs return `null`.

- [ ] **Step 1: Write the failing test**

```js
// test/config-store.test.js
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/db/schema.js';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { createFileConfigStore } from '../src/modules/config/stores/file-store.js';
import { createPostgresConfigStore } from '../src/modules/config/stores/postgres-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

async function database() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  return db;
}

const stores = {
  postgres: async () => createPostgresConfigStore(await database()),
  file: async () => createFileConfigStore(mkdtempSync(join(tmpdir(), 'skorina-config-'))),
};

const indonesia = {
  homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', homeColor: '#E11D2E', awayColor: '#F5A623',
  competition: 'FIFA Matchday', kickoffAt: '2026-11-29T12:00:00.000Z',
  sportapiFixtureId: null, sportapiLabel: null, espnEventId: null, espnLabel: null,
};

const art = { content: new Uint8Array([1, 2, 3, 4]), contentType: 'image/png', width: 1670, height: 941 };

for (const [name, create] of Object.entries(stores)) {
  test(`${name}: starts with Persib active`, async () => {
    const store = await create();
    const matches = await store.list();
    assert.equal(matches.length, 1);
    assert.equal(matches[0].id, seedMatch.id);
    assert.equal(matches[0].kickoffAt, seedMatch.kickoffAt);
    assert.equal(matches[0].artworkUpdatedAt, null);
    assert.equal(await store.activeId(), seedMatch.id);
  });

  test(`${name}: creates, updates and lists matches by kickoff`, async () => {
    const store = await create();
    const second = await store.create({ ...indonesia, kickoffAt: '2026-12-02T12:00:00.000Z' });
    const first = await store.create(indonesia);
    assert.match(first.id, /^[0-9a-f-]{36}$/);
    assert.deepEqual((await store.list()).map((m) => m.id), [seedMatch.id, first.id, second.id]);

    const updated = await store.update(first.id, { ...indonesia, competition: 'Laga Persahabatan', espnEventId: '1', espnLabel: 'x' });
    assert.equal(updated.competition, 'Laga Persahabatan');
    assert.equal(updated.espnEventId, '1');
    assert.deepEqual(await store.get(first.id), updated);
  });

  test(`${name}: switches the active match and refuses to delete it`, async () => {
    const store = await create();
    const other = await store.create(indonesia);
    assert.match((await store.remove(seedMatch.id)).error, /aktif/);
    assert.deepEqual(await store.setActive(other.id), { ok: true });
    assert.equal(await store.activeId(), other.id);
    assert.deepEqual(await store.remove(seedMatch.id), { ok: true });
    assert.equal(await store.get(seedMatch.id), null);
  });

  test(`${name}: stores, replaces and removes artwork`, async () => {
    const store = await create();
    const saved = await store.saveArtwork(seedMatch.id, art);
    assert.ok(saved.artworkUpdatedAt);
    const stored = await store.artwork(seedMatch.id);
    assert.deepEqual([...stored.content], [1, 2, 3, 4]);
    assert.equal(stored.contentType, 'image/png');

    await store.saveArtwork(seedMatch.id, { ...art, content: new Uint8Array([9]), contentType: 'image/jpeg' });
    assert.deepEqual([...(await store.artwork(seedMatch.id)).content], [9]);

    const removed = await store.removeArtwork(seedMatch.id);
    assert.equal(removed.artworkUpdatedAt, null);
    assert.equal(await store.artwork(seedMatch.id), null);
  });

  test(`${name}: unknown ids return null`, async () => {
    const store = await create();
    const unknown = randomUUID();
    assert.equal(await store.get('not-a-uuid'), null);
    assert.equal(await store.update(unknown, indonesia), null);
    assert.equal(await store.remove(unknown), null);
    assert.equal(await store.setActive(unknown), null);
    assert.equal(await store.saveArtwork(unknown, art), null);
    assert.equal(await store.artwork(unknown), null);
  });
}

test('postgres: deleting a match deletes its score row', async () => {
  const db = await database();
  const store = createPostgresConfigStore(db);
  const match = await store.create(indonesia);
  await createPostgresStore(db, match.id).control({ type: 'adjust', side: 'home', delta: 1 }, match);
  await store.remove(match.id);
  const rows = (await db.execute(sql`select count(*)::int as n from scoreboards where match_id = ${match.id}`)).rows;
  assert.equal(rows[0].n, 0);
});

test('file: moves the legacy Persib score file to the seed id', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  writeFileSync(join(directory, '2026-11-25.json'), '{"mode":"manual"}');
  createFileConfigStore(directory);
  assert.equal(existsSync(join(directory, '2026-11-25.json')), false);
  assert.equal(existsSync(join(directory, `${seedMatch.id}.json`)), true);
});

test('file: state survives a restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  const created = await createFileConfigStore(directory).create(indonesia);
  await createFileConfigStore(directory).setActive(created.id);
  const reopened = createFileConfigStore(directory);
  assert.equal(await reopened.activeId(), created.id);
  assert.equal((await reopened.list()).length, 2);
});
```

Note: `control(action, match)` takes the match from Task 7; until then the extra argument is ignored.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- test/config-store.test.js`
Expected: FAIL with `Cannot find module '.../config/stores/file-store.js'`

- [ ] **Step 3: Write the Postgres store**

```js
// src/modules/config/stores/postgres-store.js
import { asc, eq, getTableColumns } from 'drizzle-orm';
import { activeMatch, matchArtwork, matches } from '../../../db/schema.js';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isUuid = (id) => typeof id === 'string' && uuidPattern.test(id);
const columns = { ...getTableColumns(matches), artworkUpdatedAt: matchArtwork.updatedAt };

function toMatch(row) {
  return {
    id: row.id,
    homeName: row.homeName,
    awayName: row.awayName,
    homeColor: row.homeColor,
    awayColor: row.awayColor,
    competition: row.competition,
    kickoffAt: row.kickoffAt.toISOString(),
    sportapiFixtureId: row.sportapiFixtureId,
    sportapiLabel: row.sportapiLabel,
    espnEventId: row.espnEventId,
    espnLabel: row.espnLabel,
    artworkUpdatedAt: row.artworkUpdatedAt?.toISOString() ?? null,
  };
}

function toRow(value) {
  return { ...value, kickoffAt: new Date(value.kickoffAt) };
}

/** Matches, the active match and artwork in Postgres. `db` is a Drizzle handle (node-postgres or PGlite). */
export function createPostgresConfigStore(db) {
  const select = () => db.select(columns).from(matches).leftJoin(matchArtwork, eq(matchArtwork.matchId, matches.id));

  async function get(id) {
    if (!isUuid(id)) return null;
    const [row] = await select().where(eq(matches.id, id));
    return row ? toMatch(row) : null;
  }

  return {
    async list() {
      return (await select().orderBy(asc(matches.kickoffAt), asc(matches.createdAt))).map(toMatch);
    },

    get,

    async activeId() {
      const [row] = await db.select().from(activeMatch).where(eq(activeMatch.id, 1));
      return row?.matchId ?? null;
    },

    async create(value) {
      const [row] = await db.insert(matches).values(toRow(value)).returning({ id: matches.id });
      return get(row.id);
    },

    async update(id, value) {
      if (!isUuid(id)) return null;
      const rows = await db.update(matches).set({ ...toRow(value), updatedAt: new Date() })
        .where(eq(matches.id, id)).returning({ id: matches.id });
      return rows.length ? get(id) : null;
    },

    /** The row lock on active_match stops a concurrent switch from deleting the match that just became active. */
    async remove(id) {
      if (!isUuid(id)) return null;
      return db.transaction(async (tx) => {
        const [active] = await tx.select().from(activeMatch).where(eq(activeMatch.id, 1)).for('update');
        if (active?.matchId === id) return { error: 'Pilih laga lain sebagai aktif dulu.' };
        const rows = await tx.delete(matches).where(eq(matches.id, id)).returning({ id: matches.id });
        return rows.length ? { ok: true } : null;
      });
    },

    async setActive(id) {
      if (!(await get(id))) return null;
      await db.insert(activeMatch).values({ id: 1, matchId: id })
        .onConflictDoUpdate({ target: activeMatch.id, set: { matchId: id } });
      return { ok: true };
    },

    async artwork(id) {
      if (!isUuid(id)) return null;
      const [row] = await db.select().from(matchArtwork).where(eq(matchArtwork.matchId, id));
      return row
        ? { content: new Uint8Array(row.content), contentType: row.contentType, updatedAt: row.updatedAt.toISOString() }
        : null;
    },

    async saveArtwork(id, art) {
      if (!(await get(id))) return null;
      const values = {
        matchId: id, content: Buffer.from(art.content), contentType: art.contentType,
        width: art.width, height: art.height, updatedAt: new Date(),
      };
      await db.insert(matchArtwork).values(values).onConflictDoUpdate({ target: matchArtwork.matchId, set: values });
      return get(id);
    },

    async removeArtwork(id) {
      if (!isUuid(id)) return null;
      await db.delete(matchArtwork).where(eq(matchArtwork.matchId, id));
      return get(id);
    },
  };
}
```

- [ ] **Step 4: Write the file store**

```js
// src/modules/config/stores/file-store.js
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedMatch } from '../lib/match.js';

const publicFields = [
  'id', 'homeName', 'awayName', 'homeColor', 'awayColor', 'competition', 'kickoffAt',
  'sportapiFixtureId', 'sportapiLabel', 'espnEventId', 'espnLabel', 'artworkUpdatedAt',
];

function view(record) {
  return record ? Object.fromEntries(publicFields.map((key) => [key, record[key] ?? null])) : null;
}

/**
 * Config for the portable app on the vMix PC: `.scoreboard/config.json` plus one artwork file per match.
 * The first run seeds Persib vs FC Seoul and moves its old score file to the seed ID.
 */
export function createFileConfigStore(directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, 'config.json');
  const artworkDir = join(directory, 'artwork');

  function persist() {
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 2));
    renameSync(`${path}.tmp`, path);
  }

  let data = null;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    // No config yet.
  }

  if (!Array.isArray(data?.matches)) {
    const now = new Date().toISOString();
    data = {
      matches: [{ ...seedMatch, artworkUpdatedAt: null, artworkType: null, createdAt: now, updatedAt: now }],
      activeId: seedMatch.id,
    };
    const legacy = join(directory, '2026-11-25.json');
    const target = join(directory, `${seedMatch.id}.json`);
    if (existsSync(legacy) && !existsSync(target)) renameSync(legacy, target);
    persist();
  }

  const find = (id) => data.matches.find((match) => match.id === id);
  const artworkPath = (id) => join(artworkDir, id);

  return {
    async list() {
      return [...data.matches]
        .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.createdAt.localeCompare(b.createdAt))
        .map(view);
    },

    async get(id) {
      return view(find(id));
    },

    async activeId() {
      return data.activeId ?? null;
    },

    async create(value) {
      const now = new Date().toISOString();
      const record = { ...value, id: randomUUID(), artworkUpdatedAt: null, artworkType: null, createdAt: now, updatedAt: now };
      data.matches.push(record);
      persist();
      return view(record);
    },

    async update(id, value) {
      const record = find(id);
      if (!record) return null;
      Object.assign(record, value, { updatedAt: new Date().toISOString() });
      persist();
      return view(record);
    },

    async remove(id) {
      if (!find(id)) return null;
      if (data.activeId === id) return { error: 'Pilih laga lain sebagai aktif dulu.' };
      data.matches = data.matches.filter((match) => match.id !== id);
      persist();
      rmSync(artworkPath(id), { force: true });
      rmSync(join(directory, `${id}.json`), { force: true });
      return { ok: true };
    },

    async setActive(id) {
      if (!find(id)) return null;
      data.activeId = id;
      persist();
      return { ok: true };
    },

    async artwork(id) {
      const record = find(id);
      if (!record?.artworkUpdatedAt) return null;
      try {
        return { content: new Uint8Array(readFileSync(artworkPath(id))), contentType: record.artworkType, updatedAt: record.artworkUpdatedAt };
      } catch {
        return null;
      }
    },

    async saveArtwork(id, art) {
      const record = find(id);
      if (!record) return null;
      mkdirSync(artworkDir, { recursive: true });
      writeFileSync(`${artworkPath(id)}.tmp`, art.content);
      renameSync(`${artworkPath(id)}.tmp`, artworkPath(id));
      record.artworkType = art.contentType;
      record.artworkUpdatedAt = new Date().toISOString();
      persist();
      return view(record);
    },

    async removeArtwork(id) {
      const record = find(id);
      if (!record) return null;
      rmSync(artworkPath(id), { force: true });
      record.artworkType = null;
      record.artworkUpdatedAt = null;
      persist();
      return view(record);
    },
  };
}
```

- [ ] **Step 5: Run test to verify it passes**

Run: `npm test -- test/config-store.test.js`
Expected: PASS (13 tests). If the "artwork replaced" test fails on Postgres because both writes share one millisecond, it does not depend on timestamps; check the `onConflictDoUpdate` target instead.

- [ ] **Step 6: Commit**

```bash
git add src/modules/config/stores test/config-store.test.js
git commit -m "Add Postgres and file stores for matches

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Config service and server query

**Files:**
- Create: `src/modules/config/services/config-service.js`
- Create: `src/modules/config/queries/config-query.js`
- Test: `test/config-service.test.js`

- [ ] **Step 1: Write the failing test**

```js
// test/config-service.test.js
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { createMatch, duplicateMatch, saveArtwork, updateMatch } from '../src/modules/config/services/config-service.js';
import { createFileConfigStore } from '../src/modules/config/stores/file-store.js';

const store = () => createFileConfigStore(mkdtempSync(join(tmpdir(), 'skorina-service-')));
const form = { homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', date: '2026-11-29', time: '19:00' };

function png(width, height) {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

test('creates and updates through the form validation', async () => {
  const s = store();
  assert.ok((await createMatch(s, { ...form, homeName: '' })).errors.homeName);
  const { match } = await createMatch(s, form);
  assert.equal(match.kickoffAt, '2026-11-29T12:00:00.000Z');
  assert.equal((await updateMatch(s, match.id, { ...form, competition: 'FIFA Matchday' })).match.competition, 'FIFA Matchday');
  assert.ok((await updateMatch(s, match.id, { ...form, time: '' })).errors.kickoff);
  assert.equal(await updateMatch(s, '00000000-0000-4000-8000-000000000000', form), null);
});

test('duplicates names, colours, competition and kickoff without API ids or artwork', async () => {
  const s = store();
  await s.saveArtwork(seedMatch.id, { content: png(1670, 941), contentType: 'image/png', width: 1670, height: 941 });
  const { match } = await duplicateMatch(s, seedMatch.id);
  assert.notEqual(match.id, seedMatch.id);
  assert.equal(match.homeName, seedMatch.homeName);
  assert.equal(match.homeColor, seedMatch.homeColor);
  assert.equal(match.kickoffAt, seedMatch.kickoffAt);
  assert.equal(match.sportapiFixtureId, null);
  assert.equal(match.espnEventId, null);
  assert.equal(match.artworkUpdatedAt, null);
});

test('saves only valid artwork', async () => {
  const s = store();
  assert.match((await saveArtwork(s, seedMatch.id, png(1000, 1000))).error, /Rasio/);
  const { match } = await saveArtwork(s, seedMatch.id, png(1670, 941));
  assert.ok(match.artworkUpdatedAt);
  assert.equal((await s.artwork(seedMatch.id)).contentType, 'image/png');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- test/config-service.test.js`
Expected: FAIL with `Cannot find module`

- [ ] **Step 3: Write the service**

```js
// src/modules/config/services/config-service.js
import { inspectArtwork } from '../lib/artwork.js';
import { parseMatchInput } from '../lib/match.js';

/** @returns {Promise<{match: object} | {errors: object}>} */
export async function createMatch(store, input) {
  const { value, errors } = parseMatchInput(input);
  return errors ? { errors } : { match: await store.create(value) };
}

/** @returns {Promise<{match: object} | {errors: object} | null>} null when the match does not exist */
export async function updateMatch(store, id, input) {
  const { value, errors } = parseMatchInput(input);
  if (errors) return { errors };
  const match = await store.update(id, value);
  return match ? { match } : null;
}

/** Copy for the next leg: same teams, colours, competition and kickoff. API ids, artwork and score start empty. */
export async function duplicateMatch(store, id) {
  const source = await store.get(id);
  if (!source) return null;
  const match = await store.create({
    homeName: source.homeName,
    awayName: source.awayName,
    homeColor: source.homeColor,
    awayColor: source.awayColor,
    competition: source.competition,
    kickoffAt: source.kickoffAt,
    sportapiFixtureId: null,
    sportapiLabel: null,
    espnEventId: null,
    espnLabel: null,
  });
  return { match };
}

/** @returns {Promise<{match: object} | {error: string} | null>} */
export async function saveArtwork(store, id, bytes) {
  const image = inspectArtwork(bytes);
  if (image.error) return { error: image.error };
  const match = await store.saveArtwork(id, { content: bytes, ...image });
  return match ? { match } : null;
}
```

- [ ] **Step 4: Write the server query**

```js
// src/modules/config/queries/config-query.js
import 'server-only';

import { getDb } from '../../../db/client';
import * as service from '../services/config-service';
import { createFileConfigStore } from '../stores/file-store';
import { createPostgresConfigStore } from '../stores/postgres-store';

const storeKey = Symbol.for('skorina-tv.config-store');
const activeKey = Symbol.for('skorina-tv.active-match');
/** Every score poll reads the active match. Other instances see a switch within this time. */
const activeCacheMs = 2000;

export function getConfigStore() {
  if (!globalThis[storeKey]) {
    if (process.env.DATABASE_URL) {
      globalThis[storeKey] = createPostgresConfigStore(getDb());
    } else if (process.env.VERCEL) {
      throw new Error('DATABASE_URL wajib di Vercel. Filesystem Vercel tidak menyimpan konfigurasi.');
    } else {
      globalThis[storeKey] = createFileConfigStore();
    }
  }
  return globalThis[storeKey];
}

function forgetActive() {
  delete globalThis[activeKey];
}

/** The active match record, or null. Cached for 2 seconds per instance. */
export async function getActiveMatch() {
  const cached = globalThis[activeKey];
  if (cached && Date.now() - cached.at < activeCacheMs) return cached.match;
  const store = getConfigStore();
  const id = await store.activeId();
  const match = id ? await store.get(id) : null;
  globalThis[activeKey] = { at: Date.now(), match };
  return match;
}

export async function listMatches() {
  const store = getConfigStore();
  const [matches, activeId] = await Promise.all([store.list(), store.activeId()]);
  return { matches, activeId };
}

async function changing(work) {
  try {
    return await work;
  } finally {
    forgetActive();
  }
}

export const createMatch = (input) => changing(service.createMatch(getConfigStore(), input));
export const updateMatch = (id, input) => changing(service.updateMatch(getConfigStore(), id, input));
export const duplicateMatch = (id) => changing(service.duplicateMatch(getConfigStore(), id));
export const deleteMatch = (id) => changing(getConfigStore().remove(id));
export const setActiveMatch = (id) => changing(getConfigStore().setActive(id));
export const saveArtwork = (id, bytes) => changing(service.saveArtwork(getConfigStore(), id, bytes));
export const removeArtwork = (id) => changing(getConfigStore().removeArtwork(id));
export const getArtwork = (id) => getConfigStore().artwork(id);
```

- [ ] **Step 5: Run tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add src/modules/config/services src/modules/config/queries test/config-service.test.js
git commit -m "Add config service and active match query

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Score service per match (manual matches, fixture switch, team names)

**Files:**
- Modify: `src/modules/score/services/scoreboard-service.js` → rename to `src/modules/score/services/score-service.js`
- Modify: `src/modules/score/mappers/fixture.js`
- Modify: `src/modules/score/stores/postgres-store.js`, `src/modules/score/stores/file-store.js`
- Modify: `src/modules/score/types/scoreboard.js`
- Modify: `test/store.test.js`, `test/fixture.test.js`
- Test: `test/score.test.js`

- [ ] **Step 1: Rename the service**

```bash
git mv src/modules/score/services/scoreboard-service.js src/modules/score/services/score-service.js
grep -rl "scoreboard-service" src test | xargs sed -i '' 's#services/scoreboard-service#services/score-service#g'
```

- [ ] **Step 2: Write the failing tests**

Create `test/score.test.js`:

```js
// test/score.test.js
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
import { applyControl, emptyState, noMatchSnapshot, pollFixture, toSnapshot } from '../src/modules/score/services/score-service.js';
import { createFileStore } from '../src/modules/score/stores/file-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

process.env.SPORTAPI_KEY = 'test-key';

const manualMatch = { ...seedMatch, id: '00000000-0000-4000-8000-0000000000aa', sportapiFixtureId: null, sportapiLabel: null };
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
```

Update `test/store.test.js` to the new signatures (it currently relies on `SPORTAPI_FIXTURE_ID`):

1. Remove `process.env.SPORTAPI_FIXTURE_ID = String(fixture.id);`.
2. Add `const match = seedMatch;` after the `seedMatch` import (its fixture ID is `18612737`, the same as `fixture.id`).
3. Replace calls:
   - `store.claimPoll(now)` → `store.claimPoll(match.sportapiFixtureId, now)`; `store.claimPoll(now + 1000)` → `store.claimPoll(match.sportapiFixtureId, now + 1000)`; `store.claimPoll()` → `store.claimPoll(match.sportapiFixtureId)`; `store.claimPoll(Date.now() + 3_600_000)` → `store.claimPoll(match.sportapiFixtureId, Date.now() + 3_600_000)`
   - `pollFixture(claimed)` → `pollFixture(claimed, match)`
   - `toSnapshot(x)` → `toSnapshot(x, match)` (every occurrence, including `toSnapshot(back.state)` and `toSnapshot((await store.load()))`)
   - `store.control(action)` → `store.control(action, match)` and `createPostgresStore(db, matchId).control(...)` likewise
4. In "poll result is saved", the expected live becomes `{ id: fixture.id, home: 1, away: 0, status: 'LIVE', minute: '12', homeTeam: 'Persib Bandung', awayTeam: 'FC Seoul' }`.

Update `test/fixture.test.js`: delete the `isTarget` import and the first test (`matches the teams, sides and match date`). In "applies VAR corrections", the expected object becomes `{ id: fixture.id, home: 0, away: 0, status: 'HT', minute: 'HT', homeTeam: 'Persib Bandung', awayTeam: 'FC Seoul' }`.

- [ ] **Step 3: Run tests to verify they fail**

Run: `npm test -- test/score.test.js`
Expected: FAIL (`noMatchSnapshot` is not exported).

- [ ] **Step 4: Update the fixture mapper**

Replace `src/modules/score/mappers/fixture.js` with:

```js
import { periods } from '../lib/match.js';

function validScore(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function teamName(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** @returns {import('../types/scoreboard.js').LiveFixture | null} */
export function mapFixture(fixture, previous) {
  if (!Number.isSafeInteger(fixture.id) || fixture.id < 1) return null;

  const minute = typeof fixture.minute === 'string' || Number.isFinite(fixture.minute)
    ? String(fixture.minute)
    : null;
  const home = validScore(fixture.home_score);
  const away = validScore(fixture.away_score);
  const hasScore = home !== null && away !== null;
  const last = previous?.id === fixture.id ? previous : null;
  const status = typeof fixture.status === 'string' && Object.hasOwn(periods, fixture.status)
    ? fixture.status
    : (last?.status ?? 'Scheduled');

  return {
    id: fixture.id,
    home: hasScore ? home : (last?.home ?? null),
    away: hasScore ? away : (last?.away ?? null),
    status: status === 'LIVE' && minute === 'HT' ? 'HT' : status,
    minute,
    homeTeam: teamName(fixture.home_team) ?? last?.homeTeam ?? null,
    awayTeam: teamName(fixture.away_team) ?? last?.awayTeam ?? null,
  };
}
```

- [ ] **Step 5: Update the service**

Replace `src/modules/score/services/score-service.js` with:

```js
import { publicMatch } from '../../config/lib/match.js';
import { fetchFixture } from '../api/sportapi.js';
import { manualPeriods } from '../lib/match.js';
import { mapFixture } from '../mappers/fixture.js';

const terminalPeriods = ['FT', 'AET', 'PENS', 'Cancelled'];

/** Lease for one upstream check. Other instances skip SportAPI until it expires. */
export const pollLeaseMs = 30_000;

export function emptyState() {
  return {
    instance: null,
    revision: 0,
    polling: true,
    mode: 'auto',
    manual: { home: 0, away: 0, status: 'Scheduled', minute: null },
    live: null,
    fixtureId: null,
    checkedAt: null,
    finished: false,
    nextCheckAt: 0,
    error: null,
    remaining: null,
  };
}

export function sportApiKey() {
  return process.env.SPORTAPI_KEY?.trim() || null;
}

function fixtureOf(match) {
  return match?.sportapiFixtureId || null;
}

/** Live data belongs to one fixture. After the match points at another fixture it is stale. */
function currentLive(state, match) {
  const id = fixtureOf(match);
  return id && String(state.live?.id) === id ? state.live : null;
}

/** A match without a SportAPI fixture is always manual, whatever the stored mode says. */
export function effectiveMode(state, match) {
  return fixtureOf(match) ? state.mode : 'manual';
}

function liveInterval() {
  const seconds = Number(process.env.SPORTAPI_POLL_SECONDS || 6);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 6;
}

function retryTime(response) {
  const retryAfter = response.headers.get('retry-after');
  const seconds = Number(retryAfter);
  const time = retryAfter && Number.isFinite(seconds)
    ? Date.now() + seconds * 1000
    : Date.parse(retryAfter ?? '');

  return Math.max(Date.now() + 30_000, time || Date.now() + 60_000);
}

/**
 * Checks the match's SportAPI fixture once and returns the new feed fields. Mode and manual score are never
 * touched, so a store can save the result without overwriting an operator change made during the request.
 */
export async function pollFixture(state, match, key = sportApiKey()) {
  const fixtureId = fixtureOf(match);
  const poll = {
    live: currentLive(state, match),
    fixtureId,
    checkedAt: state.checkedAt,
    finished: state.finished,
    nextCheckAt: Date.now() + pollLeaseMs,
    error: state.error,
    remaining: state.remaining,
  };

  if (!fixtureId) return { ...poll, error: null };

  try {
    const response = await fetchFixture(fixtureId, key);

    const remaining = response.headers.get('x-ratelimit-remaining');
    if (remaining !== null && /^\d+$/.test(remaining)) {
      poll.remaining = Number(remaining);
    }

    if (response.status === 429) {
      return { ...poll, nextCheckAt: retryTime(response), error: 'Kuota SportAPI habis. Pakai kontrol manual sementara.' };
    }

    if (response.status === 401 || response.status === 403) {
      return { ...poll, nextCheckAt: Date.now() + 60_000, error: 'SportAPI menolak API key. Cek SPORTAPI_KEY di environment server.' };
    }

    if (!response.ok) {
      return { ...poll, error: `SportAPI mengembalikan HTTP ${response.status}.` };
    }

    const payload = await response.json();
    const fixture = payload?.success === true ? payload.fixture : null;
    if (!fixture || String(fixture.id) !== fixtureId) {
      return { ...poll, error: 'Respons SportAPI tidak cocok dengan fixture ID laga ini.' };
    }

    const live = mapFixture(fixture, poll.live);
    if (!live) return { ...poll, error: 'SportAPI mengirim fixture yang tidak valid.' };

    return {
      ...poll,
      live,
      checkedAt: new Date().toISOString(),
      finished: live.status === 'Cancelled' || (terminalPeriods.includes(live.status) &&
        Number.isSafeInteger(fixture.home_score) && fixture.home_score >= 0 &&
        Number.isSafeInteger(fixture.away_score) && fixture.away_score >= 0),
      error: null,
      nextCheckAt: Date.now() + (live.status === 'LIVE' ? liveInterval() : 30) * 1000,
    };
  } catch {
    return { ...poll, error: 'SportAPI belum bisa dihubungi. Skor terakhir tetap tampil.' };
  }
}

function autoAvailable(state, match) {
  const live = currentLive(state, match);
  return Boolean(fixtureOf(match) && sportApiKey() && state.polling && !state.error && state.checkedAt &&
    live && (live.status === 'Scheduled' || live.status === 'Cancelled' ||
      (live.home !== null && live.away !== null)));
}

const blankScore = () => ({ home: null, away: null, status: 'Scheduled', minute: null });

function feedError(state, match) {
  if (!fixtureOf(match)) return null;
  return sportApiKey() ? state.error : 'Isi SPORTAPI_KEY di environment server untuk mengaktifkan skor otomatis.';
}

/** @returns {import('../types/scoreboard.js').ScoreboardSnapshot} */
export function toSnapshot(state, match, storageError = null) {
  const live = currentLive(state, match);
  const mode = effectiveMode(state, match);
  return {
    instance: state.instance,
    mode,
    polling: state.polling,
    canAuto: autoAvailable(state, match),
    score: (mode === 'manual' ? state.manual : live) ?? blankScore(),
    live,
    checkedAt: state.checkedAt,
    remaining: state.remaining,
    interval: liveInterval(),
    error: feedError(state, match),
    storageError,
    revision: state.revision,
    match: publicMatch(match),
  };
}

/** Snapshot while no match is active. Outputs render an empty screen. */
export function noMatchSnapshot() {
  return {
    instance: null,
    mode: 'manual',
    polling: false,
    canAuto: false,
    score: blankScore(),
    live: null,
    checkedAt: null,
    remaining: null,
    interval: liveInterval(),
    error: null,
    storageError: null,
    revision: 0,
    match: null,
  };
}

/**
 * Applies one operator action to the mode, manual score and SportAPI polling switch.
 * @returns {{mode: string, manual: object, polling: boolean, changed: boolean} | {error: string}}
 */
export function applyControl(state, action, match) {
  const mode = effectiveMode(state, match);
  const unchanged = { mode: state.mode, manual: state.manual, polling: state.polling, changed: false };

  if (action?.type === 'polling') {
    if (typeof action.enabled !== 'boolean') return { error: 'Status polling tidak valid.' };
    if (action.enabled === state.polling) return unchanged;
    // Kembali ke manual saat polling dihentikan, agar skor di layar tidak membeku di data feed lama.
    if (!action.enabled && mode === 'auto') {
      return { ...applyControl(state, { type: 'hold' }, match), polling: false };
    }
    return { ...unchanged, polling: action.enabled, changed: true };
  }

  if (action?.type === 'auto') {
    if (!fixtureOf(match)) return { error: 'Laga ini tidak terhubung ke SportAPI.' };
    if (mode === 'auto') return unchanged;
    if (!state.polling) return { error: 'Mulai polling SportAPI dulu sebelum kembali ke otomatis.' };
    if (!autoAvailable(state, match)) return { error: 'Tunggu sampai SportAPI mengirim data laga yang valid.' };
    return { ...unchanged, mode: 'auto', changed: true };
  }

  if (action?.type !== 'hold' && action?.type !== 'adjust' && action?.type !== 'period') {
    return { error: 'Aksi tidak dikenal.' };
  }

  if (action.type === 'adjust' &&
    (!['home', 'away'].includes(action.side) || ![-1, 1].includes(action.delta))) {
    return { error: 'Perubahan skor tidak valid.' };
  }

  if (action.type === 'period' && !manualPeriods.includes(action.status)) {
    return { error: 'Status pertandingan tidak valid.' };
  }

  let manual = { ...state.manual };
  if (mode === 'auto') {
    const live = currentLive(state, match);
    manual = {
      home: live?.home ?? 0,
      away: live?.away ?? 0,
      status: manualPeriods.includes(live?.status) ? live.status : 'Scheduled',
      minute: null,
    };
  }

  if (action.type === 'adjust') {
    manual[action.side] = Math.max(0, manual[action.side] + action.delta);
    if (action.delta > 0 && manual.status === 'Scheduled') manual.status = 'LIVE';
  } else if (action.type === 'period') {
    manual.status = action.status;
  }

  return { mode: 'manual', manual, polling: state.polling, changed: true };
}
```

- [ ] **Step 6: Update the stores**

In `src/modules/score/stores/postgres-store.js`:

1. Import line becomes `import { and, eq, lte, or, sql } from 'drizzle-orm';`
2. Replace `claimPoll` with:

```js
    /**
     * Takes the poll lease atomically. Only one instance gets a row back per due check, none while polling is
     * stopped. A fixture that differs from the stored one is due at once, even if the old one had finished.
     */
    async claimPoll(fixtureId, now = Date.now()) {
      if (!fixtureId) return null;
      await ensureRow();
      const switched = sql`${scoreboards.fixtureId} is distinct from ${fixtureId}`;
      const [row] = await db.update(scoreboards)
        .set({
          nextCheckAt: new Date(now + pollLeaseMs),
          fixtureId,
          finished: sql`${scoreboards.finished} and ${scoreboards.fixtureId} is not distinct from ${fixtureId}`,
        })
        .where(and(where, eq(scoreboards.polling, true), or(
          switched,
          and(eq(scoreboards.finished, false), lte(scoreboards.nextCheckAt, new Date(now))),
        )))
        .returning();
      return row ? toState(row) : null;
    },
```

3. Replace `control(action)` with `control(action, match)` and the call inside with `applyControl(state, action, match)`.

In `src/modules/score/stores/file-store.js`:

1. Replace `claimPoll` with:

```js
    async claimPoll(fixtureId, now = Date.now()) {
      if (!fixtureId || !state.polling) return null;
      const switched = state.fixtureId !== fixtureId;
      if (!switched && (state.finished || now < state.nextCheckAt)) return null;
      if (switched) state.finished = false;
      state.fixtureId = fixtureId;
      state.nextCheckAt = now + pollLeaseMs;
      return { ...state };
    },
```

2. Replace `async control(action) {` with `async control(action, match) {` and `applyControl(state, action)` with `applyControl(state, action, match)`.

- [ ] **Step 7: Update the snapshot typedef**

In `src/modules/score/types/scoreboard.js` change the `LiveFixture` line and add the `match` property:

```js
 * @typedef {Score & {id: number, homeTeam: string | null, awayTeam: string | null}} LiveFixture
```

```js
 * @property {ReturnType<typeof import('../../config/lib/match.js').publicMatch>} match Active match, null when none.
```

- [ ] **Step 8: Keep the query compiling until Task 8**

In `src/modules/score/queries/scoreboard-query.js`, add `import { seedMatch } from '../../config/lib/match';` (already there) and pass `seedMatch` as the match:

```js
  const claimed = sportApiKey() ? await store.claimPoll(seedMatch.sportapiFixtureId) : null;
  // …
        await store.savePoll(await pollFixture(claimed, seedMatch));
// snapshotOf:
  return toSnapshot(state, seedMatch, store.storageError?.() ?? null);
// updateScoreboard:
  const result = await store.control(action, seedMatch);
```

- [ ] **Step 9: Run all tests**

Run: `npm test`
Expected: PASS (`store`, `fixture`, `score`, and everything else).

- [ ] **Step 10: Commit**

```bash
git add -A src/modules/score test
git commit -m "Run the score feed per match

Matches without a SportAPI fixture are manual. A changed fixture polls at once,
and the feed keeps SportAPI's team names for the operator to check.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 8: Score query on the active match, `/api/score`, shared route guard

**Files:**
- Rename: `src/modules/score/queries/scoreboard-query.js` → `src/modules/score/queries/score-query.js`
- Rename: `src/modules/score/components/use-scoreboard.js` → `src/modules/score/components/use-score.js`
- Create: `src/modules/auth/route-guard.js`, `src/modules/auth/page-guard.js`
- Create: `src/app/api/score/route.js`
- Modify: `src/app/api/sportapi/route.js`, `src/app/api/stats/route.js`, `src/app/stats/page.js`, `src/modules/score/sections/scoreboard-section.js`, `src/modules/score/components/*.js`, `src/modules/stats/components/stats-graphic.js`

- [ ] **Step 1: Rename files and identifiers**

```bash
git mv src/modules/score/queries/scoreboard-query.js src/modules/score/queries/score-query.js
git mv src/modules/score/components/use-scoreboard.js src/modules/score/components/use-score.js
grep -rl "scoreboard-query\|use-scoreboard" src | xargs sed -i '' -e 's#queries/scoreboard-query#queries/score-query#g' -e 's#use-scoreboard#use-score#g'
grep -rl "getScoreboard\|updateScoreboard\|useScoreboardControl\|useScoreboard" src | xargs sed -i '' \
  -e 's#useScoreboardControl#useScoreControl#g' -e 's#useScoreboard#useScore#g' \
  -e 's#getScoreboard#getScore#g' -e 's#updateScoreboard#updateScore#g'
```

The `updateScoreboard` inside `use-score.js` is a local fetch helper; after the rename it is `updateScore`. That is fine.

- [ ] **Step 2: Point the client hook at `/api/score`**

In `src/modules/score/components/use-score.js` change `const endpoint = '/api/sportapi';` to `const endpoint = '/api/score';`.

- [ ] **Step 3: Rewrite the score query**

Replace `src/modules/score/queries/score-query.js` with:

```js
import 'server-only';

import { after } from 'next/server';
import { getDb } from '../../../db/client';
import { getActiveMatch } from '../../config/queries/config-query';
import { noMatchSnapshot, pollFixture, sportApiKey, toSnapshot } from '../services/score-service';
import { createFileStore } from '../stores/file-store';
import { createPostgresStore } from '../stores/postgres-store';

const storesKey = Symbol.for('skorina-tv.score-stores');

function storeFor(matchId) {
  const stores = (globalThis[storesKey] ??= new Map());
  if (!stores.has(matchId)) {
    if (process.env.DATABASE_URL) {
      stores.set(matchId, createPostgresStore(getDb(), matchId));
    } else if (process.env.VERCEL) {
      throw new Error('DATABASE_URL wajib di Vercel. Filesystem Vercel tidak menyimpan skor.');
    } else {
      stores.set(matchId, createFileStore(matchId));
    }
  }
  return stores.get(matchId);
}

/**
 * Score of the active match. When a SportAPI check is due, this request takes the poll lease and runs
 * the check after the response, so vMix and browsers never wait on SportAPI.
 */
export async function getScore() {
  const match = await getActiveMatch();
  if (!match) return noMatchSnapshot();

  const store = storeFor(match.id);
  const claimed = sportApiKey() ? await store.claimPoll(match.sportapiFixtureId) : null;

  if (claimed) {
    after(async () => {
      try {
        await store.savePoll(await pollFixture(claimed, match));
      } catch (error) {
        console.error('Gagal menyimpan hasil SportAPI.', error);
      }
    });
  }

  return toSnapshot(claimed ?? await store.load(), match, store.storageError?.() ?? null);
}

export async function updateScore(action) {
  const match = await getActiveMatch();
  if (!match) return { error: 'Belum ada pertandingan aktif. Buat laga di menu Pertandingan.' };
  const store = storeFor(match.id);
  const result = await store.control(action, match);
  return result.error ? result : toSnapshot(result.state, match, store.storageError?.() ?? null);
}
```

- [ ] **Step 4: Add the shared guards**

```js
// src/modules/auth/route-guard.js
import 'server-only';

import { cookies } from 'next/headers';
import { canRead, isOperator, sameOrigin, sessionCookie } from './operator-auth';

export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** 401 unless a signed-in operator sent the request. Writes must also come from this origin. */
export async function requireOperator(request, { write = false } = {}) {
  const token = (await cookies()).get(sessionCookie)?.value;
  if ((write && !sameOrigin(request)) || !isOperator({ host: request.headers.get('host'), token })) {
    return json({ error: 'Sesi operator tidak valid. Login ulang di panel operator.' }, 401);
  }
  return null;
}

/** Public reads: anyone on a deployment with a password, otherwise localhost only. */
export function requireReader(request) {
  return canRead(request.headers.get('host')) ? null : json({ error: 'Endpoint ini hanya tersedia di localhost.' }, 403);
}

/** @returns {Promise<{data: any} | {response: Response}>} */
export async function readJson(request) {
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return { response: json({ error: 'Gunakan application/json.' }, 415) };
  }
  try {
    return { data: await request.json() };
  } catch {
    return { response: json({ error: 'JSON tidak valid.' }, 400) };
  }
}
```

```js
// src/modules/auth/page-guard.js
import 'server-only';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { isOperator, operatorPassword, sessionCookie } from './operator-auth';

/** Sends visitors who are not operators to the login page (or the read-only scoreboard locally). */
export async function requireOperatorPage() {
  const host = (await headers()).get('host');
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!isOperator({ host, token })) redirect(operatorPassword() ? '/login' : '/scoreboard');
}
```

- [ ] **Step 5: Add `/api/score` and alias `/api/sportapi`**

```js
// src/app/api/score/route.js
import { json, readJson, requireOperator, requireReader } from '../../../modules/auth/route-guard';
import { getScore, updateScore } from '../../../modules/score/queries/score-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getScore();
  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    const { home, away } = snapshot.score;
    return json([{ 'home-score': String(home ?? '–'), 'away-score': String(away ?? '–') }]);
  }
  return json(snapshot);
}

export async function POST(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;

  const body = await readJson(request);
  if (body.response) return body.response;

  const result = await updateScore(body.data);
  return json(result, result.score ? 200 : 400);
}
```

```js
// src/app/api/sportapi/route.js
// Old path of /api/score. vMix data sources set up before the rename keep working.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export { GET, POST } from '../score/route';
```

- [ ] **Step 6: Run tests and build**

Run: `npm test && npm run build`
Expected: tests PASS; build succeeds and lists `/api/score` and `/api/sportapi`.

- [ ] **Step 7: Smoke test the API locally**

Run: `npm run dev` in the background, then `curl -s http://127.0.0.1:3030/api/score | head -c 400` and `curl -s 'http://127.0.0.1:3030/api/sportapi?format=vmix'`
Expected: JSON with `"match":{"id":"00000000-0000-4000-8000-000000002511","homeName":"Persib Bandung",…}`, and `[{"home-score":…,"away-score":…}]`. (Uses `.scoreboard/` unless `.env.local` has `DATABASE_URL`.) Stop the dev server.

- [ ] **Step 8: Commit**

```bash
git add -A src
git commit -m "Serve the active match's score at /api/score

/api/sportapi stays as an alias for existing vMix data sources.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 9: Statistics for the active match

**Files:**
- Modify: `src/modules/stats/api/espn.js`
- Modify: `src/modules/stats/mappers/espn-stats.js`, `src/modules/stats/mappers/vmix-stats.js`
- Modify: `src/modules/stats/queries/stats-query.js`
- Modify: `src/app/api/stats/route.js`
- Modify: `test/espn-stats.test.js`

- [ ] **Step 1: Update the tests first**

In `test/espn-stats.test.js`:

1. Change the import to `import { espnTeams, mapEspnStats } from '../src/modules/stats/mappers/espn-stats.js';`
2. Replace the test `rejects an event that is not Persib at home vs FC Seoul` with:

```js
test('maps any event and reports ESPN team names', () => {
  assert.equal(mapEspnStats(leg1).home.possession, 60);
  assert.deepEqual(espnTeams(leg1), { home: 'FC Seoul', away: 'Persib Bandung' });
  assert.equal(mapEspnStats({}), null);
  assert.equal(espnTeams({}), null);
});
```

3. Replace the vMix test with:

```js
test('vMix row uses generic Home/Away layer names', async () => {
  const { toVmixStatsRow } = await import('../src/modules/stats/mappers/vmix-stats.js');
  const match = { homeName: 'Persib Bandung', awayName: 'FC Seoul' };
  const row = toVmixStatsRow({ home: 1, away: 0 }, mapEspnStats(swapped), match);
  assert.equal(row.Nama_Home, 'Persib Bandung');
  assert.equal(row.Nama_Away, 'FC Seoul');
  assert.equal(row.Skor_Home, '1');
  assert.equal(row.Skor_Away, '0');
  assert.equal(row.Home_PenguasaanBola, '40%');
  assert.equal(row.Away_Umpan, '552(474)');
  assert.equal(row.Home_KartuMerah, '0');
  assert.equal(Object.keys(row).length, 24);

  const empty = toVmixStatsRow({ home: null, away: null }, { home: {}, away: {} }, null);
  assert.equal(empty.Nama_Home, '–');
  assert.equal(empty.Skor_Home, '–');
  assert.equal(empty.Home_Umpan, '–');
});
```

The first test (`maps ESPN boxscore to graphic rows with Persib at home`) stays as it is.

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- test/espn-stats.test.js`
Expected: FAIL (`espnTeams` is not exported; `Nama_Home` undefined).

- [ ] **Step 3: ESPN client without league slug**

Replace `src/modules/stats/api/espn.js` with:

```js
import 'server-only';

/** ESPN's public site API. `soccer/all` resolves any league, so an event ID is enough. No key, no published quota. */
const base = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all';
const options = () => ({ cache: 'no-store', signal: AbortSignal.timeout(4500) });

export function fetchEspnSummary(eventId) {
  return fetch(`${base}/summary?event=${encodeURIComponent(eventId)}`, options());
}

/** @param {string} date YYYYMMDD */
export function fetchEspnScoreboard(date) {
  return fetch(`${base}/scoreboard?dates=${encodeURIComponent(date)}`, options());
}
```

- [ ] **Step 4: Mapper without the team check**

In `src/modules/stats/mappers/espn-stats.js`:

1. Replace the doc comment line `Sides follow ESPN's homeAway, and the home team must be Persib so a wrong event ID never shows.` with `Sides follow ESPN's homeAway. The operator checks the event by the team names in espnTeams().`
2. Delete the block:

```js
  if (!/\bpersib\b/i.test(home?.team?.displayName ?? '') || !/\bseoul\b/i.test(away?.team?.displayName ?? '')) {
    return null;
  }
```

and put this in its place:

```js
  if (!home || !away) return null;
```

3. Append:

```js
/** Team names as ESPN lists them, shown in /config so the operator can check the event. */
export function espnTeams(summary) {
  const teams = summary?.boxscore?.teams;
  if (!Array.isArray(teams)) return null;
  const name = (side) => teams.find((team) => team?.homeAway === side)?.team?.displayName ?? null;
  const home = name('home');
  const away = name('away');
  return home && away ? { home, away } : null;
}
```

- [ ] **Step 5: Generic vMix columns**

In `src/modules/stats/mappers/vmix-stats.js` replace `toVmixStatsRow` and its comment with:

```js
/**
 * One JSON row for the vMix GT title. Column names equal the PSD layer names
 * (Nama_Home, Skor_Home, Home_Tembakan, Away_Umpan, ...), so one title works for every match.
 */
export function toVmixStatsRow(score, stats, match) {
  const row = {
    Nama_Home: match?.homeName ?? dash,
    Nama_Away: match?.awayName ?? dash,
    Skor_Home: String(score.home ?? dash),
    Skor_Away: String(score.away ?? dash),
  };
  for (const [key, field] of Object.entries(gtFields)) {
    row[`Home_${field}`] = format(key, stats.home);
    row[`Away_${field}`] = format(key, stats.away);
  }
  return row;
}
```

- [ ] **Step 6: Stats query per event**

Replace `src/modules/stats/queries/stats-query.js` with:

```js
import 'server-only';

import { getActiveMatch } from '../../config/queries/config-query';
import { fetchEspnSummary } from '../api/espn';
import { emptyStats } from '../lib/stats';
import { espnTeams, mapEspnStats } from '../mappers/espn-stats';

const cacheKey = Symbol.for('skorina-tv.stats');
const cacheMs = 20_000;

function result(fields = {}) {
  return { stats: emptyStats(), available: false, connected: false, teams: null, error: null, ...fields };
}

/**
 * ESPN statistics of the active match, cached for 20 seconds per event and server instance.
 * Concurrent requests share one fetch. Without an ESPN event the graphic shows "–".
 * @returns {Promise<{stats: {home: object, away: object}, available: boolean, connected: boolean,
 *   teams: {home: string, away: string} | null, error: string | null}>}
 */
export async function getStats() {
  const eventId = (await getActiveMatch())?.espnEventId;
  if (!eventId) return result();

  const cache = (globalThis[cacheKey] ??= new Map());
  const cached = cache.get(eventId);
  if (cached && Date.now() - cached.at < cacheMs) return cached.result;

  const loading = loadStats(eventId);
  cache.set(eventId, { at: Date.now(), result: loading });
  // A failed load is retried on the next request instead of being kept for 20 seconds.
  loading.then((value) => {
    if (value.error && cache.get(eventId)?.result === loading) cache.delete(eventId);
  });
  return loading;
}

async function loadStats(eventId) {
  try {
    const response = await fetchEspnSummary(eventId);
    if (!response.ok) return result({ connected: true, error: `ESPN mengembalikan HTTP ${response.status}.` });

    const summary = await response.json();
    const stats = mapEspnStats(summary);
    if (!stats) return result({ connected: true, error: 'Respons ESPN tidak berisi statistik laga ini.' });

    const available = Object.values(stats.home).some((value) => value != null);
    return { stats, available, connected: true, teams: espnTeams(summary), error: null };
  } catch {
    return result({ connected: true, error: 'ESPN belum bisa dihubungi.' });
  }
}
```

- [ ] **Step 7: Route passes the match**

Replace `src/app/api/stats/route.js` with:

```js
import { json, requireReader } from '../../../modules/auth/route-guard';
import { getScore } from '../../../modules/score/queries/score-query';
import { toVmixStatsRow } from '../../../modules/stats/mappers/vmix-stats';
import { getStats } from '../../../modules/stats/queries/stats-query';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** `?format=vmix` returns one row whose columns match the GT title's PSD layer names. */
export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    const [snapshot, { stats }] = await Promise.all([getScore(), getStats()]);
    return json([toVmixStatsRow(snapshot.score, stats, snapshot.match)]);
  }
  return json(await getStats());
}
```

Note: `/api/stats` was public before. `requireReader` keeps it public on Vercel (password set) and localhost-only locally, the same rule as `/api/score`.

- [ ] **Step 8: Run tests**

Run: `npm test`
Expected: PASS

- [ ] **Step 9: Commit**

```bash
git add -A src test
git commit -m "Load ESPN statistics for the active match

The vMix statistics row uses generic Home/Away columns plus team names.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 10: Fixture search (SportAPI and ESPN)

**Files:**
- Create: `src/modules/config/search/sportapi-search.js`
- Create: `src/modules/config/search/espn-search.js`
- Create: `src/app/api/config/search/sportapi/route.js`, `src/app/api/config/search/espn/route.js`
- Test: `test/config-search.test.js`

- [ ] **Step 1: Write the failing test**

```js
// test/config-search.test.js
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
```

- [ ] **Step 2: Run to verify failure**

Run: `npm test -- test/config-search.test.js`
Expected: FAIL with `Cannot find module`

- [ ] **Step 3: Write the SportAPI search**

```js
// src/modules/config/search/sportapi-search.js
import { fetchFixtures } from '../../score/api/sportapi.js';

const cacheKey = Symbol.for('skorina-tv.search.sportapi');
const cacheMs = 60_000;

export function toSportApiResults(payload) {
  if (payload?.success !== true || !Array.isArray(payload.data)) return null;
  return payload.data
    .filter((fixture) => Number.isSafeInteger(fixture?.id) && fixture.id > 0)
    .map((fixture) => ({
      id: String(fixture.id),
      home: String(fixture.home_team ?? ''),
      away: String(fixture.away_team ?? ''),
      league: String(fixture.league_name ?? ''),
      kickoffUtc: typeof fixture.kickoff_utc === 'string' ? fixture.kickoff_utc : null,
      status: String(fixture.status ?? ''),
    }));
}

async function load(date, key) {
  try {
    const response = await fetchFixtures(date, key);
    if (response.status === 429) return { error: 'Kuota SportAPI habis.' };
    if (response.status === 401 || response.status === 403) return { error: 'SportAPI menolak API key.' };
    if (!response.ok) return { error: `SportAPI mengembalikan HTTP ${response.status}.` };
    const results = toSportApiResults(await response.json());
    return results ? { results } : { error: 'Format respons SportAPI tidak valid.' };
  } catch {
    return { error: 'SportAPI belum bisa dihubungi.' };
  }
}

/**
 * Fixtures on one date (YYYY-MM-DD). One request uses one quota unit, so results are kept for 60 seconds.
 * @returns {Promise<{results: object[]} | {error: string}>}
 */
export async function searchSportApi(date, key) {
  if (!key) return { error: 'Isi SPORTAPI_KEY di environment server dulu.' };
  const cache = (globalThis[cacheKey] ??= new Map());
  const hit = cache.get(date);
  if (hit && Date.now() - hit.at < cacheMs) return hit.result;
  const result = await load(date, key);
  if (!result.error) cache.set(date, { at: Date.now(), result });
  return result;
}
```

- [ ] **Step 4: Write the ESPN search**

```js
// src/modules/config/search/espn-search.js
import { fetchEspnScoreboard } from '../../stats/api/espn.js';

const cacheKey = Symbol.for('skorina-tv.search.espn');
const cacheMs = 60_000;

export function toEspnResults(payload) {
  if (!Array.isArray(payload?.events)) return null;
  return payload.events
    .map((event) => {
      const competitors = event?.competitions?.[0]?.competitors ?? [];
      const side = (homeAway) => competitors.find((c) => c?.homeAway === homeAway)?.team?.displayName ?? '';
      return {
        id: String(event?.id ?? ''),
        home: side('home'),
        away: side('away'),
        league: String(event?.season?.slug ?? ''),
        kickoffUtc: typeof event?.date === 'string' ? event.date : null,
      };
    })
    .filter((result) => /^\d+$/.test(result.id));
}

async function load(date) {
  try {
    const response = await fetchEspnScoreboard(date.replaceAll('-', ''));
    if (!response.ok) return { error: `ESPN mengembalikan HTTP ${response.status}.` };
    const results = toEspnResults(await response.json());
    return results ? { results } : { error: 'Format respons ESPN tidak valid.' };
  } catch {
    return { error: 'ESPN belum bisa dihubungi.' };
  }
}

/** Every soccer event ESPN lists on one date (YYYY-MM-DD). No quota; cached 60 seconds anyway. */
export async function searchEspn(date) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const hit = cache.get(date);
  if (hit && Date.now() - hit.at < cacheMs) return hit.result;
  const result = await load(date);
  if (!result.error) cache.set(date, { at: Date.now(), result });
  return result;
}
```

- [ ] **Step 5: Run to verify it passes**

Run: `npm test -- test/config-search.test.js`
Expected: PASS (4 tests)

- [ ] **Step 6: Add the routes**

```js
// src/app/api/config/search/sportapi/route.js
import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchSportApi } from '../../../../../modules/config/search/sportapi-search';
import { sportApiKey } from '../../../../../modules/score/services/score-service';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const date = new URL(request.url).searchParams.get('date') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Tanggal tidak valid.' }, 400);
  const result = await searchSportApi(date, sportApiKey());
  return json(result, result.error ? 502 : 200);
}
```

```js
// src/app/api/config/search/espn/route.js
import { json, requireOperator } from '../../../../../modules/auth/route-guard';
import { searchEspn } from '../../../../../modules/config/search/espn-search';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  const date = new URL(request.url).searchParams.get('date') ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: 'Tanggal tidak valid.' }, 400);
  const result = await searchEspn(date);
  return json(result, result.error ? 502 : 200);
}
```

- [ ] **Step 7: Commit**

```bash
git add src/modules/config/search src/app/api/config/search test/config-search.test.js
git commit -m "Search SportAPI and ESPN fixtures by date

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 11: Config API routes

**Files:**
- Create: `src/app/api/config/matches/route.js`
- Create: `src/app/api/config/matches/[id]/route.js`
- Create: `src/app/api/config/matches/[id]/duplicate/route.js`
- Create: `src/app/api/config/matches/[id]/artwork/route.js`
- Create: `src/app/api/config/active/route.js`

All write routes: `requireOperator(request, { write: true })`. Responses: `{ match }`, `{ matches, activeId }`, `{ errors }` (422), `{ error }` (400/404/409/413).

- [ ] **Step 1: List and create**

```js
// src/app/api/config/matches/route.js
import { json, readJson, requireOperator } from '../../../../modules/auth/route-guard';
import { createMatch, listMatches } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = await requireOperator(request);
  if (denied) return denied;
  return json(await listMatches());
}

export async function POST(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await createMatch(body.data);
  return result.errors ? json(result, 422) : json(result, 201);
}
```

- [ ] **Step 2: Update and delete**

```js
// src/app/api/config/matches/[id]/route.js
import { json, readJson, requireOperator } from '../../../../../modules/auth/route-guard';
import { deleteMatch, updateMatch } from '../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

export async function PATCH(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await updateMatch((await params).id, body.data);
  if (!result) return notFound();
  return json(result, result.errors ? 422 : 200);
}

export async function DELETE(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const result = await deleteMatch((await params).id);
  if (!result) return notFound();
  return json(result, result.error ? 409 : 200);
}
```

- [ ] **Step 3: Duplicate**

```js
// src/app/api/config/matches/[id]/duplicate/route.js
import { json, requireOperator } from '../../../../../../modules/auth/route-guard';
import { duplicateMatch } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const result = await duplicateMatch((await params).id);
  return result ? json(result, 201) : json({ error: 'Pertandingan tidak ditemukan.' }, 404);
}
```

- [ ] **Step 4: Artwork**

```js
// src/app/api/config/matches/[id]/artwork/route.js
import { json, requireOperator, requireReader } from '../../../../../../modules/auth/route-guard';
import { maxArtworkBytes } from '../../../../../../modules/config/lib/artwork';
import { getArtwork, removeArtwork, saveArtwork } from '../../../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const notFound = () => json({ error: 'Pertandingan tidak ditemukan.' }, 404);

/** Public: /stats in vMix loads it. The URL carries ?v=<updated>, so it can be cached forever. */
export async function GET(request, { params }) {
  const denied = requireReader(request);
  if (denied) return denied;
  const art = await getArtwork((await params).id);
  if (!art) return json({ error: 'Artwork tidak ada.' }, 404);
  return new Response(art.content, {
    headers: { 'Content-Type': art.contentType, 'Cache-Control': 'public, max-age=31536000, immutable' },
  });
}

/** Body is the raw image. The type is checked from the bytes, not from Content-Type. */
export async function PUT(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  if (Number(request.headers.get('content-length') ?? 0) > maxArtworkBytes) {
    return json({ error: 'File lebih dari 4 MB.' }, 413);
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const result = await saveArtwork((await params).id, bytes);
  if (!result) return notFound();
  return json(result, result.error ? 400 : 200);
}

export async function DELETE(request, { params }) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const match = await removeArtwork((await params).id);
  return match ? json({ match }) : notFound();
}
```

- [ ] **Step 5: Active match**

```js
// src/app/api/config/active/route.js
import { json, readJson, requireOperator } from '../../../../modules/auth/route-guard';
import { setActiveMatch } from '../../../../modules/config/queries/config-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function PUT(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;
  const body = await readJson(request);
  if (body.response) return body.response;
  const result = await setActiveMatch(body.data?.matchId);
  return result ? json(result) : json({ error: 'Pertandingan tidak ditemukan.' }, 404);
}
```

- [ ] **Step 6: Smoke test the API**

Run `npm run dev` in the background (local, no password, so 127.0.0.1 is the operator), then:

```bash
B=http://127.0.0.1:3030
curl -s -X POST $B/api/config/matches -H 'Content-Type: application/json' -H "Origin: $B" \
  -d '{"homeName":"Indonesia Putri","awayName":"Bhutan Putri","date":"2026-11-29","time":"19:00","competition":"FIFA Matchday"}'
# → 201 {"match":{"id":"<ID>",…,"kickoffAt":"2026-11-29T12:00:00.000Z",…}}
curl -s -X PUT $B/api/config/active -H 'Content-Type: application/json' -H "Origin: $B" -d '{"matchId":"<ID>"}'
# → {"ok":true}
curl -s $B/api/score | grep -o '"homeName":"[^"]*"'
# → "homeName":"Indonesia Putri"
curl -s -X PUT $B/api/config/matches/<ID>/artwork -H 'Content-Type: image/png' -H "Origin: $B" --data-binary @public/stats/background.png
# → {"match":{…,"artworkUpdatedAt":"…"}}
curl -s -o /dev/null -w '%{http_code} %{content_type}\n' "$B/api/config/matches/<ID>/artwork"
# → 200 image/png
curl -s -X DELETE $B/api/config/matches/<ID> -H "Origin: $B"
# → 409 {"error":"Pilih laga lain sebagai aktif dulu."}
curl -s $B/api/config/search/espn?date=2026-11-28 | head -c 300
# → {"results":[{"id":"…","home":"…",…
```

Afterwards set Persib active again (`PUT /api/config/active` with `00000000-0000-4000-8000-000000002511`) and delete the test match. Stop the dev server. Do not commit `.scoreboard/`.

- [ ] **Step 7: Commit**

```bash
git add src/app/api/config
git commit -m "Add config API for matches, active match and artwork

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---
### Task 12: Havena-style theme, shadcn primitives and operator shell

**Files:**
- Modify: `src/app/globals.css`, `src/app/layout.js`
- Create: `src/components/shadcn/input.jsx`, `label.jsx`, `switch.jsx`, `dialog.jsx`, `popover.jsx`
- Create: `src/components/shell/theme.js`, `theme-toggle.jsx`, `glass-card.jsx`, `sidebar.jsx`, `top-bar.jsx`, `command-search.jsx`, `notifications.jsx`, `match-pills.jsx`, `operator-shell.jsx`
- Create: `src/modules/config/components/use-matches.js`
- Create: `src/app/(operator)/layout.js`

Style reference: the Havena demo (warm brown glass in dark mode, cream in light mode, orange accent, Urbanist, 24 px radius, floating icon sidebar, pill tabs at the bottom). Rebuild it with Tailwind; copy no code or assets from the template.

- [ ] **Step 1: Theme tokens**

Replace the `@theme { … }` block in `src/app/globals.css` (keep the imports and `@custom-variant` above it) with:

```css
@theme inline {
  --font-sans: var(--font-urbanist), Inter, "Segoe UI", system-ui, sans-serif;
  --font-display: var(--font-montserrat), "Montserrat", "Segoe UI", sans-serif;
  --radius-sm: 0.5rem;
  --radius-md: 0.75rem;
  --radius-lg: 1rem;
  --radius-xl: 1.25rem;
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--foreground);
  --color-muted: var(--secondary);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--secondary);
  --color-accent-foreground: var(--foreground);
  --color-destructive: var(--destructive);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--primary);
}

/* Warm dark (default) and cream light, after the Havena dashboard. */
:root,
[data-theme=dark] {
  --background: #1c1713;
  --foreground: #f6efe7;
  --card: rgb(52 43 35 / 0.62);
  --popover: #2a221c;
  --primary: #f39c1f;
  --primary-foreground: #1c1713;
  --secondary: rgb(255 255 255 / 0.08);
  --muted-foreground: #b9aa99;
  --destructive: #ff7262;
  --border: rgb(255 255 255 / 0.1);
  --input: rgb(255 255 255 / 0.16);
}

[data-theme=light] {
  --background: #efe6dc;
  --foreground: #2b2118;
  --card: rgb(255 250 244 / 0.72);
  --popover: #fffaf4;
  --primary: #f39c1f;
  --primary-foreground: #ffffff;
  --secondary: rgb(43 33 24 / 0.06);
  --muted-foreground: #7d6d5d;
  --destructive: #d4402f;
  --border: rgb(43 33 24 / 0.1);
  --input: rgb(43 33 24 / 0.16);
}
```

- [ ] **Step 2: Root layout**

Replace `src/app/layout.js` with:

```js
import './globals.css';
import QueryProvider from './query-provider';

export const metadata = {
  title: 'Skorina TV',
  description: 'Scoreboard dan grafik statistik untuk podcast live reaction Skorina.',
};

export default function RootLayout({ children }) {
  return (
    // The operator shell may switch data-theme before hydration (stored light theme).
    <html lang="id" data-theme="dark" style={{ colorScheme: 'dark' }} className="bg-background font-sans text-foreground" suppressHydrationWarning>
      <body className="m-0"><QueryProvider>{children}</QueryProvider></body>
    </html>
  );
}
```

- [ ] **Step 3: shadcn primitives**

```jsx
// src/components/shadcn/input.jsx
import { cn } from 'cn';

function Input({ className, type = 'text', ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-10 w-full min-w-0 rounded-xl border border-input bg-transparent px-3 text-sm outline-none transition-colors',
        'placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/40',
        'disabled:opacity-50 aria-invalid:border-destructive',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
```

```jsx
// src/components/shadcn/label.jsx
'use client';

import { cn } from 'cn';
import { Label as LabelPrimitive } from 'radix-ui';

function Label({ className, ...props }) {
  return <LabelPrimitive.Root data-slot="label" className={cn('text-sm leading-none font-medium', className)} {...props} />;
}

export { Label };
```

```jsx
// src/components/shadcn/switch.jsx
'use client';

import { cn } from 'cn';
import { Switch as SwitchPrimitive } from 'radix-ui';

function Switch({ className, ...props }) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'inline-flex h-6 w-11 shrink-0 items-center rounded-full bg-input p-0.5 transition-colors outline-none',
        'focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50 data-[state=checked]:bg-[#3b7bf6]',
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5" />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
```

```jsx
// src/components/shadcn/dialog.jsx
'use client';

import { cn } from 'cn';
import { XIcon } from 'lucide-react';
import { Dialog as DialogPrimitive } from 'radix-ui';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

function DialogContent({ className, children, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <DialogPrimitive.Content
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto',
          'rounded-3xl border border-border bg-popover p-6 text-popover-foreground shadow-2xl',
          'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
          className,
        )}
        {...props}
      >
        {children}
        <DialogPrimitive.Close className="absolute top-4 right-4 rounded-full p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground" aria-label="Tutup">
          <XIcon className="size-4" />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

function DialogTitle({ className, ...props }) {
  return <DialogPrimitive.Title className={cn('m-0 pr-8 text-lg font-semibold', className)} {...props} />;
}

function DialogDescription({ className, ...props }) {
  return <DialogPrimitive.Description className={cn('m-0 text-sm text-muted-foreground', className)} {...props} />;
}

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger };
```

```jsx
// src/components/shadcn/popover.jsx
'use client';

import { cn } from 'cn';
import { Popover as PopoverPrimitive } from 'radix-ui';

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;

function PopoverContent({ className, align = 'end', sideOffset = 8, ...props }) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        className={cn('z-50 w-80 rounded-2xl border border-border bg-popover p-4 text-popover-foreground shadow-xl outline-none', className)}
        {...props}
      />
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverContent, PopoverTrigger };
```

- [ ] **Step 4: Match list hook**

```js
// src/modules/config/components/use-matches.js
'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const matchesKey = ['matches'];

async function request(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.error || (body?.errors ? 'Periksa isian yang ditandai.' : 'Permintaan gagal.'));
    error.fields = body?.errors ?? null;
    throw error;
  }
  return body;
}

export function getJson(url) {
  return request(url);
}

export function sendJson(url, method, data) {
  return request(url, {
    method,
    headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

/** `{ matches, activeId }`, refreshed every 10 seconds so other operators' changes show up. */
export function useMatches(initial) {
  return useQuery({
    queryKey: matchesKey,
    queryFn: () => getJson('/api/config/matches'),
    initialData: initial,
    refetchInterval: 10_000,
    retry: false,
  });
}

/** Runs one config change, then refreshes the match list and the score snapshot that carries the active match. */
export function useConfigAction(run) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess() {
      client.invalidateQueries({ queryKey: matchesKey });
      client.invalidateQueries({ queryKey: ['scoreboard'] });
    },
  });
}
```

- [ ] **Step 5: Theme script and toggle**

```js
// src/components/shell/theme.js
export const themeKey = 'skorina-theme';

/** Inline script: applies a stored theme before the operator page paints. */
export const themeScript = `try{var t=localStorage.getItem('${themeKey}');if(t==='light'||t==='dark'){var d=document.documentElement;d.dataset.theme=t;d.style.colorScheme=t}}catch(e){}`;
```

```jsx
// src/components/shell/theme-toggle.jsx
'use client';

import { cn } from 'cn';
import { MoonIcon, SunIcon } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { themeKey } from './theme';

function subscribe(callback) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

const currentTheme = () => document.documentElement.dataset.theme ?? 'dark';

const options = [
  { value: 'light', label: 'Light', icon: SunIcon },
  { value: 'dark', label: 'Dark', icon: MoonIcon },
];

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => 'dark');

  function choose(value) {
    const root = document.documentElement;
    root.dataset.theme = value;
    root.style.colorScheme = value;
    try {
      localStorage.setItem(themeKey, value);
    } catch {
      // Private mode: the theme just is not remembered.
    }
  }

  return (
    <div className="flex rounded-full border border-border bg-secondary p-1" role="group" aria-label="Tema tampilan">
      {options.map(({ value, label, icon: Icon }) => (
        <button
          key={value}
          type="button"
          aria-pressed={theme === value}
          onClick={() => choose(value)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors',
            theme === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          <span className="max-sm:sr-only">{label}</span>
        </button>
      ))}
    </div>
  );
}
```

- [ ] **Step 6: Glass card and sidebar**

```jsx
// src/components/shell/glass-card.jsx
import { cn } from 'cn';

export function GlassCard({ className, as: Tag = 'section', ...props }) {
  return (
    <Tag
      className={cn(
        'min-w-0 rounded-3xl border border-border bg-card p-5 text-card-foreground backdrop-blur-xl',
        'shadow-[0_24px_60px_-36px_rgba(0,0,0,.65)]',
        className,
      )}
      {...props}
    />
  );
}

export function CardHeading({ icon: Icon, title, level = 2, children }) {
  const Heading = `h${level}`;
  return (
    <div className="mb-4 flex min-w-0 items-center gap-3">
      {Icon && (
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
          <Icon className="size-4 text-primary" aria-hidden="true" />
        </span>
      )}
      <Heading className="m-0 min-w-0 truncate text-base font-semibold">{title}</Heading>
      {children && <div className="ml-auto flex shrink-0 items-center gap-2">{children}</div>}
    </div>
  );
}
```

```jsx
// src/components/shell/sidebar.jsx
import { cn } from 'cn';
import { ChartColumnIcon, LinkIcon, ListIcon, MonitorIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';

const items = [
  { key: 'score', href: '/', label: 'Skor', icon: TrophyIcon },
  { key: 'config', href: '/config', label: 'Pertandingan', icon: ListIcon },
  { key: 'stats', href: '/stats', label: 'Grafik statistik (tab baru)', icon: ChartColumnIcon, external: true },
  { key: 'scoreboard', href: '/scoreboard', label: 'Videotron (tab baru)', icon: MonitorIcon, external: true },
  { key: 'vmix', href: '/config#vmix', label: 'URL vMix', icon: LinkIcon },
];

export function Sidebar({ current }) {
  return (
    <nav
      aria-label="Navigasi operator"
      className="fixed top-1/2 left-4 z-40 hidden -translate-y-1/2 flex-col gap-2 rounded-full border border-border bg-card p-2 backdrop-blur-xl sm:flex"
    >
      {items.map(({ key, href, label, icon: Icon, external }) => {
        const className = cn(
          'grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground',
          current === key && 'bg-foreground text-background hover:bg-foreground hover:text-background',
        );
        return external ? (
          <a key={key} href={href} target="_blank" rel="noreferrer" title={label} aria-label={label} className={className}>
            <Icon className="size-5" aria-hidden="true" />
          </a>
        ) : (
          <Link key={key} href={href} title={label} aria-label={label} aria-current={current === key ? 'page' : undefined} className={className}>
            <Icon className="size-5" aria-hidden="true" />
          </Link>
        );
      })}
    </nav>
  );
}
```

- [ ] **Step 7: Command search (⌘K)**

```jsx
// src/components/shell/command-search.jsx
'use client';

import { SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { Kbd } from '@/components/shadcn/kbd';
import { kickoffLabel, matchTitle } from '@/modules/config/lib/match';

export function CommandSearch({ matches }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    function onKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const needle = query.trim().toLowerCase();
  const results = matches.filter((match) =>
    `${match.homeName} ${match.awayName} ${match.competition}`.toLowerCase().includes(needle));

  function go(id) {
    setOpen(false);
    setQuery('');
    router.push(`/config?match=${id}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          className="flex h-10 items-center gap-2 rounded-full border border-border bg-secondary px-4 text-sm text-muted-foreground md:w-72"
          aria-label="Cari pertandingan"
        >
          <SearchIcon className="size-4" aria-hidden="true" />
          <span className="hidden flex-1 text-left md:inline">Cari pertandingan</span>
          <Kbd className="hidden md:inline-flex">⌘K</Kbd>
        </button>
      </DialogTrigger>
      <DialogContent className="max-w-md gap-3">
        <DialogTitle>Cari pertandingan</DialogTitle>
        <DialogDescription className="sr-only">Ketik nama tim atau kompetisi, lalu pilih laga.</DialogDescription>
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && results[0]) go(results[0].id);
          }}
          placeholder="Nama tim atau kompetisi"
          aria-label="Kata kunci"
        />
        <ul className="m-0 grid list-none gap-1 p-0">
          {results.map((match) => (
            <li key={match.id}>
              <button type="button" onClick={() => go(match.id)} className="w-full rounded-xl px-3 py-2 text-left hover:bg-secondary">
                <span className="block text-sm font-medium">{matchTitle(match)}</span>
                <span className="block text-xs text-muted-foreground">{kickoffLabel(match.kickoffAt)}</span>
              </button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Tidak ada laga yang cocok.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 8: Notifications**

```jsx
// src/components/shell/notifications.jsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { BellIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';

const lowQuota = 200;

function warningsOf(snapshot, connectionError, stats) {
  const warnings = [];
  if (connectionError) warnings.push(connectionError);
  if (snapshot.match?.sportapi && snapshot.polling && snapshot.error) warnings.push(`SportAPI: ${snapshot.error}`);
  if (snapshot.match?.sportapi && snapshot.remaining != null && snapshot.remaining < lowQuota) {
    warnings.push(`Kuota SportAPI tinggal ${snapshot.remaining} request.`);
  }
  if (snapshot.storageError) warnings.push(snapshot.storageError);
  if (stats?.error) warnings.push(`ESPN: ${stats.error}`);
  return warnings;
}

export function Notifications({ snapshot, connectionError }) {
  const espn = Boolean(snapshot.match?.espn);
  const { data: stats } = useQuery({
    queryKey: ['stats'],
    queryFn: ({ signal }) => fetch('/api/stats', { cache: 'no-store', signal }).then((response) => response.json()),
    enabled: espn,
    refetchInterval: 30_000,
    retry: false,
  });
  const warnings = warningsOf(snapshot, connectionError, espn ? stats : null);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`Notifikasi, ${warnings.length} peringatan`}
          className="relative grid size-10 shrink-0 place-items-center rounded-full border border-border bg-secondary"
        >
          <BellIcon className="size-4" aria-hidden="true" />
          {warnings.length > 0 && (
            <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">
              {warnings.length}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent>
        <p className="m-0 mb-2 text-sm font-semibold">Notifikasi</p>
        {warnings.length ? (
          <ul className="m-0 grid list-none gap-2 p-0">
            {warnings.map((warning) => (
              <li key={warning} className="rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{warning}</li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-muted-foreground">Semua aman.</p>
        )}
      </PopoverContent>
    </Popover>
  );
}
```

- [ ] **Step 9: Top bar**

```jsx
// src/components/shell/top-bar.jsx
'use client';

import { Button } from '@/components/shadcn/button';
import { matchTitle } from '@/modules/config/lib/match';
import { CommandSearch } from './command-search';
import { Notifications } from './notifications';
import { ThemeToggle } from './theme-toggle';

export function TopBar({ snapshot, connectionError, matches, logout }) {
  const { match } = snapshot;
  return (
    <header className="flex items-center gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-2 backdrop-blur-xl">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/20 text-sm font-semibold text-primary" aria-hidden="true">SK</span>
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-semibold">Operator Skorina</p>
        <p className="m-0 truncate text-xs text-muted-foreground">
          {match ? `${matchTitle(match)} · ${match.kickoffLabel}` : 'Belum ada pertandingan aktif'}
        </p>
      </div>
      <CommandSearch matches={matches} />
      <ThemeToggle />
      <Notifications snapshot={snapshot} connectionError={connectionError} />
      {logout && (
        <form method="post" action="/api/logout">
          <Button type="submit" variant="ghost" size="sm" className="rounded-full">Keluar</Button>
        </form>
      )}
    </header>
  );
}
```

- [ ] **Step 10: Match pills with confirmation**

```jsx
// src/components/shell/match-pills.jsx
'use client';

import { cn } from 'cn';
import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { matchTitle, shortKickoff } from '@/modules/config/lib/match';
import { sendJson, useConfigAction } from '@/modules/config/components/use-matches';

export function ActivateDialog({ match, onClose }) {
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));
  return (
    <Dialog open={Boolean(match)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Pindah ke {match && matchTitle(match)}?</DialogTitle>
        <DialogDescription>Videotron dan grafik statistik langsung pindah ke laga ini.</DialogDescription>
        {activate.error && <p className="m-0 text-sm text-destructive" role="alert">{activate.error.message}</p>}
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Batal</Button></DialogClose>
          <Button className="rounded-full" disabled={activate.isPending} onClick={() => activate.mutate(match.id, { onSuccess: onClose })}>
            Pindah
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MatchPills({ matches, activeId }) {
  const [target, setTarget] = useState(null);

  return (
    <>
      <nav
        aria-label="Pilih pertandingan aktif"
        className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-border bg-card p-1.5 backdrop-blur-xl"
      >
        {matches.map((match) => {
          const active = match.id === activeId;
          return (
            <button
              key={match.id}
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => !active && setTarget(match)}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap transition-colors',
                active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {matchTitle(match)} <span className="opacity-70">{shortKickoff(match.kickoffAt)}</span>
            </button>
          );
        })}
        <Link
          href="/config?new=1"
          aria-label="Pertandingan baru"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background"
        >
          <PlusIcon className="size-4" aria-hidden="true" />
        </Link>
      </nav>
      <ActivateDialog match={target} onClose={() => setTarget(null)} />
    </>
  );
}
```

- [ ] **Step 11: Shell and operator layout**

```jsx
// src/components/shell/operator-shell.jsx
'use client';

import { useMatches } from '@/modules/config/components/use-matches';
import { useScore } from '@/modules/score/components/use-score';
import { MatchPills } from './match-pills';
import { Sidebar } from './sidebar';
import { TopBar } from './top-bar';

/** Havena-style frame: blurred artwork of the active match behind glass cards, sidebar, top bar and match pills. */
export function OperatorShell({ current, initialScore, initialMatches, logout = false, children }) {
  const { snapshot, connectionError } = useScore(initialScore, { pauseWhenHidden: true });
  const { data } = useMatches(initialMatches);
  const artwork = snapshot.match?.artworkUrl;

  return (
    <div className="relative min-h-screen">
      <div aria-hidden="true" className="fixed inset-0 -z-10 overflow-hidden bg-background">
        {artwork && <img src={artwork} alt="" className="size-full scale-110 object-cover opacity-35 blur-2xl" />}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,transparent_10%,var(--background)_78%)]" />
      </div>
      <Sidebar current={current} />
      <div className="mx-auto flex min-h-screen max-w-[88rem] flex-col gap-5 px-4 pt-4 pb-28 sm:pr-6 sm:pl-24">
        <TopBar snapshot={snapshot} connectionError={connectionError} matches={data.matches} logout={logout} />
        <main className="flex-1">{children}</main>
      </div>
      <MatchPills matches={data.matches} activeId={data.activeId} />
    </div>
  );
}
```

```jsx
// src/app/(operator)/layout.js
import { Urbanist } from 'next/font/google';
import { themeScript } from '@/components/shell/theme';

const urbanist = Urbanist({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-urbanist' });

export default function OperatorLayout({ children }) {
  return (
    <div className={`${urbanist.variable} font-sans`}>
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      {children}
    </div>
  );
}
```

- [ ] **Step 12: Build**

Run: `npm run build`
Expected: succeeds. (Nothing renders the shell yet; Task 13 moves `/` into `(operator)`.)

- [ ] **Step 13: Commit**

```bash
git add src/app/globals.css src/app/layout.js src/app/\(operator\) src/components src/modules/config/components/use-matches.js
git commit -m "Add Havena-style operator shell and theme

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 13: Score controller on `/`

**Files:**
- Move: `src/app/page.js` → `src/app/(operator)/page.js` (rewritten)
- Create: `src/modules/score/components/score-controller.jsx`
- Delete: `src/modules/score/components/scoreboard-operator.js`, `src/components/shadcn-extend/sport-api-panel.jsx`
- Modify: `src/modules/score/sections/scoreboard-section.js`, `src/modules/score/views/scoreboard-view.js`, `src/modules/score/index.js` (output only)

- [ ] **Step 1: Write the controller**

```jsx
// src/modules/score/components/score-controller.jsx
'use client';

import { cn } from 'cn';
import { CalendarDaysIcon, CircleAlertIcon, GaugeIcon, RadioIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Switch } from '@/components/shadcn/switch';
import { ScoreButton } from '@/components/shadcn-extend/operator-controls';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { manualPeriods, periods } from '../lib/match';
import { useScore, useScoreControl } from './use-score';

const sides = [
  { side: 'home', plus: '1', minus: '3' },
  { side: 'away', plus: '2', minus: '4' },
];

const quotaFormat = new Intl.NumberFormat('id-ID');
const timeFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function useShortcuts(send, enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    function handleKey(event) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="combobox"], [role="listbox"], [role="dialog"]')) return;
      const control = sides.find(({ plus, minus }) => event.key === plus || event.key === minus);
      if (!control) return;
      event.preventDefault();
      send({ type: 'adjust', side: control.side, delta: event.key === control.plus ? 1 : -1 });
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [send, enabled]);
}

function statusText(score) {
  const label = periods[score.status] ?? score.status;
  return score.status === 'LIVE' && score.minute ? `${label} · ${score.minute}'` : label;
}

function MatchCard({ match, score, className }) {
  return (
    <GlassCard className={cn('bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_22%,transparent),var(--card)_60%)]', className)}>
      <CardHeading icon={CalendarDaysIcon} title={match.competition || 'Pertandingan'} />
      <p className="m-0 text-sm text-muted-foreground">{match.kickoffLabel}</p>
      <p className="m-0 mt-3 text-3xl font-semibold tracking-tight">{statusText(score)}</p>
    </GlassCard>
  );
}

function FeedCard({ snapshot, connectionError, busy, send, className }) {
  const { match, live, polling, checkedAt, interval, error } = snapshot;

  if (!match.sportapi) {
    return (
      <GlassCard className={className}>
        <CardHeading icon={RadioIcon} title="Feed SportAPI" />
        <p className="m-0 text-sm text-muted-foreground">Laga ini manual. Hubungkan SportAPI di menu Pertandingan.</p>
        <Button asChild variant="outline" size="sm" className="mt-4 rounded-full">
          <Link href={`/config?match=${match.id}`}>Buka pengaturan laga</Link>
        </Button>
      </GlassCard>
    );
  }

  const feedError = connectionError || (polling ? error : null);
  const state = connectionError ? 'Offline' : !polling ? 'Berhenti' : error ? 'Perlu dicek' : checkedAt ? 'Tersambung' : 'Menunggu';

  return (
    <GlassCard className={className}>
      <CardHeading icon={RadioIcon} title="Feed SportAPI">
        <Switch checked={polling} disabled={busy} onCheckedChange={(enabled) => send({ type: 'polling', enabled })} aria-label="Polling SportAPI" />
      </CardHeading>
      <Badge variant="outline" className={cn('gap-1.5', feedError ? 'text-destructive' : polling && checkedAt && 'text-emerald-500')}>
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{state}
      </Badge>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div><dt className="text-xs text-muted-foreground">Laga di SportAPI</dt><dd className="m-0 mt-0.5 font-medium">{live?.homeTeam ? `${live.homeTeam} vs ${live.awayTeam}` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">ID fixture</dt><dd className="m-0 mt-0.5 font-medium tabular-nums">{live?.id ?? '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Cek terakhir</dt><dd className="m-0 mt-0.5 font-medium tabular-nums">{checkedAt ? `${timeFormat.format(new Date(checkedAt))} WIB` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Interval live</dt><dd className="m-0 mt-0.5 font-medium">{interval} detik</dd></div>
      </dl>
      {feedError && (
        <p className="m-0 mt-3 flex gap-2 text-sm text-destructive" role="status">
          <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{feedError}
        </p>
      )}
    </GlassCard>
  );
}

function QuotaCard({ snapshot, className }) {
  const { match, remaining, polling } = snapshot;
  return (
    <GlassCard className={className}>
      <CardHeading icon={GaugeIcon} title="Kuota" />
      <p className="m-0 text-4xl font-semibold tabular-nums">{match.sportapi && remaining != null ? quotaFormat.format(remaining) : '—'}</p>
      <p className="m-0 mt-1 text-sm text-muted-foreground">
        {match.sportapi ? (polling ? 'request tersisa hari ini' : 'polling berhenti, kuota tidak terpakai') : 'tidak dipakai laga manual'}
      </p>
    </GlassCard>
  );
}

function TeamCard({ name, color, value, plus, minus, side, busy, send, className }) {
  return (
    <GlassCard className={cn('border-l-[6px]', className)} style={{ borderLeftColor: color }}>
      <h2 className="m-0 truncate text-lg font-semibold">{name}</h2>
      <strong className="block py-4 text-center text-[clamp(3.5rem,9vw,6rem)] leading-none tabular-nums" aria-live="polite">{value ?? '–'}</strong>
      <div className="grid grid-cols-2 gap-2">
        <ScoreButton label={`Kurangi skor ${name}`} shortcut={minus} disabled={busy} onClick={() => send({ type: 'adjust', side, delta: -1 })} />
        <ScoreButton increment label={`Tambah gol ${name}`} shortcut={plus} disabled={busy} onClick={() => send({ type: 'adjust', side, delta: 1 })} />
      </div>
    </GlassCard>
  );
}

function StatusCard({ snapshot, busy, send, className }) {
  const { score, mode, canAuto, match } = snapshot;
  const selected = manualPeriods.includes(score.status) ? score.status : null;
  return (
    <GlassCard className={className}>
      <CardHeading icon={TrophyIcon} title="Status">
        <Badge variant={mode === 'manual' ? 'default' : 'secondary'}>{mode === 'manual' ? 'Manual' : 'Otomatis'}</Badge>
      </CardHeading>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1" role="group" aria-label="Status pertandingan">
        {manualPeriods.map((period) => (
          <button
            key={period}
            type="button"
            disabled={busy}
            aria-pressed={selected === period}
            onClick={() => send({ type: 'period', status: period })}
            className={cn('rounded-xl px-2 py-2 text-sm transition-colors', selected === period ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {periods[period]}
          </button>
        ))}
      </div>
      {match.sportapi && (
        mode === 'auto' ? (
          <Button type="button" variant="outline" className="mt-4 w-full rounded-full" disabled={busy} onClick={() => send({ type: 'hold' })}>Tahan skor</Button>
        ) : (
          <Button type="button" variant="outline" className="mt-4 w-full rounded-full" disabled={busy || !canAuto} onClick={() => send({ type: 'auto' })}>Kembali ke otomatis</Button>
        )
      )}
      <p className="m-0 mt-3 text-xs text-muted-foreground">Tombol skor dan status langsung mengaktifkan mode manual.</p>
    </GlassCard>
  );
}

function EmptyState() {
  return (
    <GlassCard className="mx-auto max-w-md text-center">
      <h1 className="m-0 text-xl font-semibold">Belum ada pertandingan aktif</h1>
      <p className="m-0 mt-2 text-sm text-muted-foreground">Buat laga, lalu jadikan aktif untuk mulai mengontrol skor.</p>
      <Button asChild className="mt-5 rounded-full"><Link href="/config?new=1">Buat pertandingan</Link></Button>
    </GlassCard>
  );
}

/** @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot}} props */
export function ScoreController({ initial }) {
  const { snapshot, connectionError } = useScore(initial, { pauseWhenHidden: true });
  const { send, busy, actionError } = useScoreControl();
  const { match, score, storageError } = snapshot;
  useShortcuts(send, Boolean(match));

  if (!match) return <EmptyState />;

  const teams = { home: { name: match.homeName, color: match.homeColor }, away: { name: match.awayName, color: match.awayColor } };
  const controlError = actionError || storageError;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <h1 className="sr-only">Kontrol skor {match.homeName} vs {match.awayName}</h1>
      <MatchCard className="lg:col-span-5" match={match} score={score} />
      <FeedCard className="lg:col-span-4" snapshot={snapshot} connectionError={connectionError} busy={busy} send={send} />
      <QuotaCard className="lg:col-span-3" snapshot={snapshot} />
      {sides.map(({ side, plus, minus }) => (
        <TeamCard key={side} className="lg:col-span-4" side={side} plus={plus} minus={minus} value={score[side]} busy={busy} send={send} {...teams[side]} />
      ))}
      <StatusCard className="lg:col-span-4" snapshot={snapshot} busy={busy} send={send} />
      {controlError && <p className="m-0 text-sm text-destructive lg:col-span-12" role="status">{controlError}</p>}
    </div>
  );
}
```

`GaugeIcon` must exist in lucide-react; check with `node --input-type=module -e "import {GaugeIcon} from 'lucide-react'; console.log(!!GaugeIcon)"`. If it prints `false`, use `ChartColumnIcon`.

- [ ] **Step 2: Move the operator page into the shell**

```bash
git mv src/app/page.js "src/app/(operator)/page.js"
```

Replace `src/app/(operator)/page.js` with:

```js
import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../modules/auth/page-guard';
import { listMatches } from '../../modules/config/queries/config-query';
import { ScoreController } from '../../modules/score/components/score-controller';
import { getScore } from '../../modules/score/queries/score-query';

export const metadata = { title: 'Skor | Skorina TV' };

export default async function ScorePage() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches] = await Promise.all([getScore(), listMatches()]);

  return (
    <OperatorShell current="score" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <ScoreController initial={initialScore} />
    </OperatorShell>
  );
}
```

- [ ] **Step 3: Reduce the scoreboard view to the output**

```bash
git rm src/modules/score/components/scoreboard-operator.js src/components/shadcn-extend/sport-api-panel.jsx
```

Replace `src/modules/score/sections/scoreboard-section.js` with:

```js
import { connection } from 'next/server';
import ScoreboardOutput from '../components/scoreboard-output';
import { getScore } from '../queries/score-query';

export default async function ScoreboardSection() {
  await connection();
  return <ScoreboardOutput initial={await getScore()} />;
}
```

Replace `src/modules/score/views/scoreboard-view.js` with:

```js
import { Suspense } from 'react';
import ScoreboardSection from '../sections/scoreboard-section';

export default function ScoreboardView() {
  return (
    <div className="min-h-screen overflow-hidden bg-[#101b37] bg-[linear-gradient(118deg,transparent_73%,#a91e3923_73%,#a91e3923_74%,transparent_74%),radial-gradient(ellipse_at_13%_28%,#143e88,transparent_64%),radial-gradient(ellipse_at_96%_53%,#54263d,transparent_57%)] leading-[normal] text-[#f5f7fb]">
      <Suspense fallback={<div className="min-h-screen" aria-busy="true" />}>
        <ScoreboardSection />
      </Suspense>
    </div>
  );
}
```

Replace `src/modules/score/index.js` with:

```js
import ScoreboardView from './views/scoreboard-view';

export default function Scoreboard() {
  return <ScoreboardView />;
}
```

In `src/app/scoreboard/page.js` change `<Scoreboard output />` to `<Scoreboard />`.

`OperatorSelect` in `operator-controls.jsx` is now unused; delete it and its `Select*` and `useId` imports. Keep `ScoreButton`.

- [ ] **Step 4: Build and check in the browser**

Run: `npm run build`, then `npm run dev` and open `http://127.0.0.1:3030/`.
Expected: shell with top bar (SK, "Operator Skorina", Persib vs FC Seoul), sidebar, grid of cards, pills at the bottom with Persib active. Keys 1–4 change the score. Light/Dark toggles the theme and survives a reload. ⌘K opens the search dialog.

- [ ] **Step 5: Commit**

```bash
git add -A src
git commit -m "Rebuild the score controller as a dashboard

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 14: `/config` page

**Files:**
- Create: `src/app/(operator)/config/page.js`
- Create: `src/modules/config/components/config-page.jsx`, `match-list.jsx`, `match-form.jsx`, `source-picker.jsx`, `artwork-card.jsx`, `vmix-card.jsx`, `confirm-button.jsx`

- [ ] **Step 1: Confirm button**

```jsx
// src/modules/config/components/confirm-button.jsx
'use client';

import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';

/** A button that asks first. `onConfirm` returns a promise; the dialog closes when it resolves. */
export function ConfirmButton({ children, title, description, confirmLabel, onConfirm, variant = 'outline', disabled }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState(false);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      await onConfirm();
      setOpen(false);
    } catch (reason) {
      setError(reason.message);
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant={variant} className="rounded-full" disabled={disabled}>{children}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
        {error && <p className="m-0 text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Batal</Button></DialogClose>
          <Button variant={variant === 'destructive' ? 'destructive' : 'default'} className="rounded-full" disabled={pending} onClick={confirm}>
            {confirmLabel}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Match list**

```jsx
// src/modules/config/components/match-list.jsx
'use client';

import { cn } from 'cn';
import { ListIcon, PlusIcon } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { kickoffLabel, matchTitle } from '../lib/match';

function sources(match) {
  const list = [match.sportapiFixtureId && 'SportAPI', match.espnEventId && 'ESPN'].filter(Boolean);
  return list.length ? list.join(' · ') : 'Manual';
}

export function MatchList({ matches, activeId, selectedId, onSelect }) {
  return (
    <GlassCard className="self-start">
      <CardHeading icon={ListIcon} title="Pertandingan">
        <Button type="button" size="sm" className="rounded-full" onClick={() => onSelect(null)}>
          <PlusIcon aria-hidden="true" />Baru
        </Button>
      </CardHeading>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {matches.map((match) => (
          <li key={match.id}>
            <button
              type="button"
              aria-current={match.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(match.id)}
              className={cn(
                'w-full rounded-2xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-secondary',
                match.id === selectedId && 'border-border bg-secondary',
              )}
            >
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{matchTitle(match)}</span>
                {match.id === activeId && <Badge className="shrink-0">Aktif</Badge>}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{kickoffLabel(match.kickoffAt)} · {sources(match)}</span>
            </button>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
```

- [ ] **Step 3: Source picker with search dialog**

```jsx
// src/modules/config/components/source-picker.jsx
'use client';

import { useQuery } from '@tanstack/react-query';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { kickoffLabel } from '../lib/match';
import { getJson } from './use-matches';

const copy = {
  sportapi: {
    title: 'Cari di SportAPI',
    description: 'Satu pencarian memakai satu request kuota SportAPI. Hasil disimpan 60 detik.',
  },
  espn: { title: 'Cari di ESPN', description: 'Tanpa kuota. Semua laga sepak bola ESPN di tanggal ini.' },
};

function shiftDate(date, days) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

function SearchBody({ kind, initialDate, onPick }) {
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState('');
  // SportAPI waits for a click so browsing dates does not spend quota. ESPN loads right away.
  const [requested, setRequested] = useState(kind === 'espn');
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);

  const query = useQuery({
    queryKey: ['search', kind, date],
    queryFn: () => getJson(`/api/config/search/${kind}?date=${date}`),
    enabled: valid && requested,
    staleTime: 60_000,
    retry: false,
  });

  function changeDate(value) {
    setDate(value);
    if (kind === 'sportapi') setRequested(false);
  }

  const needle = filter.trim().toLowerCase();
  const results = (query.data?.results ?? [])
    .filter((result) => `${result.home} ${result.away} ${result.league}`.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari sebelumnya" onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeftIcon /></Button>
        <Input type="date" value={date} onChange={(event) => changeDate(event.target.value)} className="w-auto" aria-label="Tanggal" />
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari berikutnya" onClick={() => changeDate(shiftDate(date, 1))}><ChevronRightIcon /></Button>
        {kind === 'sportapi' && (
          <Button type="button" size="sm" className="rounded-full" disabled={!valid || query.isFetching} onClick={() => setRequested(true)}>
            <SearchIcon aria-hidden="true" />Cari
          </Button>
        )}
      </div>
      <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter nama tim atau liga" aria-label="Filter" />
      <div className="max-h-80 overflow-y-auto" aria-live="polite">
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memuat…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {query.data && !query.isFetching && results.length === 0 && (
          <p className="m-0 text-sm text-muted-foreground">Tidak ada laga yang cocok di tanggal ini.</p>
        )}
        <ul className="m-0 grid list-none gap-1 p-0">
          {results.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => onPick({ id: result.id, label: `${result.home} vs ${result.away}` })}
                className="w-full rounded-xl px-3 py-2 text-left hover:bg-secondary"
              >
                <span className="block text-sm font-medium">{result.home} vs {result.away}</span>
                <span className="block text-xs text-muted-foreground">
                  {[result.league, result.kickoffUtc && kickoffLabel(result.kickoffUtc), `#${result.id}`].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** Connected chip or "Belum terhubung", plus a search dialog that fills the ID. */
export function SourcePicker({ kind, title, id, label, date, error, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-full text-sm text-muted-foreground sm:w-40">{title}</span>
      {id ? (
        <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-500/15 py-1.5 pr-1.5 pl-3 text-sm text-emerald-600 dark:text-emerald-300">
          <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label || 'Terhubung'} · #{id}</span>
          <button type="button" aria-label={`Lepas ${title}`} className="rounded-full p-1 hover:bg-emerald-500/20" onClick={() => onChange({ id: '', label: '' })}>
            <XIcon className="size-3.5" />
          </button>
        </span>
      ) : (
        <span className="text-sm">Belum terhubung</span>
      )}
      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setOpen(true)}>
        <SearchIcon aria-hidden="true" />Cari
      </Button>
      {error && <p className="m-0 w-full text-sm text-destructive">{error}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl gap-3">
          <DialogTitle>{copy[kind].title}</DialogTitle>
          <DialogDescription>{copy[kind].description}</DialogDescription>
          {open && (
            <SearchBody
              kind={kind}
              initialDate={date}
              onPick={(picked) => {
                onChange(picked);
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
```

- [ ] **Step 4: Artwork card**

```jsx
// src/modules/config/components/artwork-card.jsx
'use client';

import { ImageIcon, UploadIcon } from 'lucide-react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { artwork, panel, scoreBoxes } from '@/modules/stats/lib/stats-layout';
import { publicMatch } from '../lib/match';
import { sendJson, useConfigAction } from './use-matches';

const scoreBox = { width: 120, height: 92 };
const pct = (value, total) => `${(value / total) * 100}%`;
const rect = (left, top, width, height) => ({
  left: pct(left, artwork.width), top: pct(top, artwork.height),
  width: pct(width, artwork.width), height: pct(height, artwork.height),
});

/** Dashed outlines where /stats draws the scores and the statistics panel. */
function Guides() {
  return (
    <div aria-hidden="true">
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <span key={x} className="absolute rounded-md border-2 border-dashed border-primary" style={rect(x - scoreBox.width / 2, scoreBoxes.y - scoreBox.height / 2, scoreBox.width, scoreBox.height)} />
      ))}
      <span className="absolute rounded-xl border-2 border-dashed border-primary" style={rect(panel.left, panel.top, panel.width, panel.height)} />
    </div>
  );
}

export function ArtworkCard({ match }) {
  const upload = useConfigAction(async (file) => {
    const response = await fetch(`/api/config/matches/${match.id}/artwork`, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error || 'Upload gagal.');
    return body;
  });
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/artwork`, 'DELETE'));
  const url = publicMatch(match).artworkUrl;
  const error = upload.error || remove.error;

  return (
    <GlassCard>
      <CardHeading icon={ImageIcon} title="Artwork statistik" />
      <div className="relative overflow-hidden rounded-2xl border border-border bg-black/40" style={{ aspectRatio: `${artwork.width} / ${artwork.height}` }}>
        {url
          ? <img src={url} alt={`Artwork statistik ${match.homeName} vs ${match.awayName}`} className="absolute inset-0 size-full" />
          : <p className="absolute inset-0 m-0 grid place-items-center p-4 text-center text-sm text-muted-foreground">Belum ada artwork. Grafik /stats memakai latar generik.</p>}
        <Guides />
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground">
        PNG atau JPEG dengan rasio {artwork.width}×{artwork.height} (misalnya {artwork.width}×{artwork.height} atau {artwork.width * 2}×{artwork.height * 2}), maksimal 4 MB.
        Garis oranye menandai kotak skor dan panel statistik.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild variant="outline" size="sm" className="rounded-full">
          <label className={upload.isPending ? 'pointer-events-none opacity-50' : 'cursor-pointer'}>
            <UploadIcon aria-hidden="true" />{url ? 'Ganti artwork' : 'Upload artwork'}
            <input
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) upload.mutate(file);
              }}
            />
          </label>
        </Button>
        {url && <Button type="button" variant="ghost" size="sm" className="rounded-full" disabled={remove.isPending} onClick={() => remove.mutate()}>Hapus artwork</Button>}
      </div>
      {upload.isPending && <p className="m-0 mt-2 text-sm text-muted-foreground" role="status">Mengunggah…</p>}
      {error && <p className="m-0 mt-2 text-sm text-destructive" role="alert">{error.message}</p>}
    </GlassCard>
  );
}
```

- [ ] **Step 5: vMix card**

```jsx
// src/modules/config/components/vmix-card.jsx
'use client';

import { CheckIcon, CopyIcon, LinkIcon } from 'lucide-react';
import { useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { gtFields } from '@/modules/stats/mappers/vmix-stats';

const outputs = [
  { label: 'Videotron (Web Browser)', path: '/scoreboard' },
  { label: 'Grafik statistik (Web Browser)', path: '/stats' },
  { label: 'Skor (Data Source JSON)', path: '/api/score?format=vmix' },
  { label: 'Statistik GT (Data Source JSON)', path: '/api/stats?format=vmix' },
];

const columns = ['Nama_Home', 'Nama_Away', 'Skor_Home', 'Skor_Away', ...Object.values(gtFields).flatMap((field) => [`Home_${field}`, `Away_${field}`])];

export function VmixCard() {
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');
  const [copied, setCopied] = useState(null);

  async function copy(url) {
    await navigator.clipboard.writeText(url);
    setCopied(url);
    setTimeout(() => setCopied((value) => (value === url ? null : value)), 1500);
  }

  return (
    <GlassCard id="vmix" className="scroll-mt-6">
      <CardHeading icon={LinkIcon} title="URL vMix" />
      <p className="m-0 mb-4 text-sm text-muted-foreground">Semua URL selalu mengikuti pertandingan aktif. Setup vMix cukup sekali.</p>
      <div className="grid gap-3">
        {outputs.map(({ label, path }) => {
          const url = `${origin}${path}`;
          return (
            <div key={path} className="grid gap-1.5">
              <span className="text-sm">{label}</span>
              <div className="flex gap-2">
                <Input readOnly value={url} aria-label={label} onFocus={(event) => event.target.select()} />
                <Button type="button" variant="outline" size="icon" className="shrink-0 rounded-full" aria-label={`Salin ${label}`} onClick={() => copy(url)}>
                  {copied === url ? <CheckIcon /> : <CopyIcon />}
                </Button>
              </div>
            </div>
          );
        })}
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer text-muted-foreground">Kolom GT title ({columns.length})</summary>
        <p className="m-0 mt-2 font-mono text-xs leading-relaxed break-words">{columns.join(', ')}</p>
      </details>
    </GlassCard>
  );
}
```

- [ ] **Step 6: Match form**

```jsx
// src/modules/config/components/match-form.jsx
'use client';

import { CalendarDaysIcon, CopyPlusIcon, RadioIcon, Trash2Icon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { defaultColors, kickoffParts, matchTitle } from '../lib/match';
import { ArtworkCard } from './artwork-card';
import { ConfirmButton } from './confirm-button';
import { SourcePicker } from './source-picker';
import { sendJson, useConfigAction } from './use-matches';

function initialForm(match) {
  const kickoff = match ? kickoffParts(match.kickoffAt) : { date: '', time: '19:00' };
  return {
    homeName: match?.homeName ?? '',
    awayName: match?.awayName ?? '',
    homeColor: match?.homeColor ?? defaultColors.home,
    awayColor: match?.awayColor ?? defaultColors.away,
    competition: match?.competition ?? '',
    date: kickoff.date,
    time: kickoff.time,
    sportapiFixtureId: match?.sportapiFixtureId ?? '',
    sportapiLabel: match?.sportapiLabel ?? '',
    espnEventId: match?.espnEventId ?? '',
    espnLabel: match?.espnLabel ?? '',
  };
}

function Field({ id, label, error, children }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p id={`${id}-error`} className="m-0 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function TeamFields({ side, title, form, errors, set }) {
  const name = `${side}Name`;
  const color = `${side}Color`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <Field id={name} label={title} error={errors[name]}>
        <Input id={name} value={form[name]} maxLength={40} required aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} onChange={(event) => set(name, event.target.value)} />
      </Field>
      <Field id={color} label="Warna" error={errors[color]}>
        <input id={color} type="color" value={form[color]} onChange={(event) => set(color, event.target.value.toUpperCase())} className="h-10 w-14 cursor-pointer rounded-xl border border-input bg-transparent p-1" />
      </Field>
    </div>
  );
}

/** Create or edit one match. `match` is null for a new one. */
export function MatchForm({ match, active, onSaved, onDeleted, onActivate }) {
  const [form, setForm] = useState(() => initialForm(match));
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const save = useConfigAction((data) => (match
    ? sendJson(`/api/config/matches/${match.id}`, 'PATCH', data)
    : sendJson('/api/config/matches', 'POST', data)));
  const duplicate = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/duplicate`, 'POST'));
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}`, 'DELETE'));
  const errors = save.error?.fields ?? {};

  function submit(event) {
    event.preventDefault();
    save.mutate(form, { onSuccess: (body) => onSaved(body.match.id) });
  }

  return (
    <div className="grid gap-4">
      <form onSubmit={submit} className="grid gap-4" aria-label={match ? `Edit ${matchTitle(match)}` : 'Pertandingan baru'}>
        <h1 className="m-0 text-2xl font-semibold tracking-tight">{match ? matchTitle(match) : 'Pertandingan baru'}</h1>

        <GlassCard className="grid gap-4">
          <CardHeading icon={UsersIcon} title="Tim" />
          <TeamFields side="home" title="Kandang (kiri)" form={form} errors={errors} set={set} />
          <TeamFields side="away" title="Tamu (kanan)" form={form} errors={errors} set={set} />
        </GlassCard>

        <GlassCard className="grid gap-4">
          <CardHeading icon={CalendarDaysIcon} title="Jadwal" />
          <Field id="competition" label="Kompetisi" error={errors.competition}>
            <Input id="competition" value={form.competition} maxLength={60} placeholder="mis. FIFA Matchday" onChange={(event) => set('competition', event.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="date" label="Tanggal (WIB)" error={errors.kickoff}>
              <Input id="date" type="date" value={form.date} required aria-invalid={Boolean(errors.kickoff)} onChange={(event) => set('date', event.target.value)} />
            </Field>
            <Field id="time" label="Jam kickoff (WIB)">
              <Input id="time" type="time" value={form.time} required onChange={(event) => set('time', event.target.value)} />
            </Field>
          </div>
        </GlassCard>

        <GlassCard className="grid gap-4">
          <CardHeading icon={RadioIcon} title="Sumber data" />
          <SourcePicker
            kind="sportapi"
            title="Skor (SportAPI)"
            id={form.sportapiFixtureId}
            label={form.sportapiLabel}
            date={form.date}
            error={errors.sportapiFixtureId}
            onChange={({ id, label }) => setForm((current) => ({ ...current, sportapiFixtureId: id, sportapiLabel: label }))}
          />
          <SourcePicker
            kind="espn"
            title="Statistik (ESPN)"
            id={form.espnEventId}
            label={form.espnLabel}
            date={form.date}
            error={errors.espnEventId}
            onChange={({ id, label }) => setForm((current) => ({ ...current, espnEventId: id, espnLabel: label }))}
          />
          <p className="m-0 text-xs text-muted-foreground">Tanpa SportAPI, skor diatur manual. Tanpa ESPN, panel statistik menampilkan "–".</p>
        </GlassCard>

        {save.error && !save.error.fields && <p className="m-0 text-sm text-destructive" role="alert">{save.error.message}</p>}

        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" className="rounded-full" disabled={save.isPending}>{match ? 'Simpan' : 'Buat pertandingan'}</Button>
          {match && !active && (
            <ConfirmButton
              title={`Jadikan ${matchTitle(match)} aktif?`}
              description="Videotron dan grafik statistik langsung pindah ke laga ini."
              confirmLabel="Jadikan aktif"
              onConfirm={() => onActivate(match.id)}
            >
              Jadikan aktif
            </ConfirmButton>
          )}
          {match && (
            <Button type="button" variant="outline" className="rounded-full" disabled={duplicate.isPending} onClick={() => duplicate.mutate(undefined, { onSuccess: (body) => onSaved(body.match.id) })}>
              <CopyPlusIcon aria-hidden="true" />Duplikat
            </Button>
          )}
          {match && !active && (
            <ConfirmButton
              variant="destructive"
              title={`Hapus ${matchTitle(match)}?`}
              description="Pengaturan, artwork, dan skor laga ini dihapus permanen."
              confirmLabel="Hapus"
              onConfirm={() => remove.mutateAsync().then(onDeleted)}
            >
              <Trash2Icon aria-hidden="true" />Hapus
            </ConfirmButton>
          )}
        </div>
        {duplicate.error && <p className="m-0 text-sm text-destructive" role="alert">{duplicate.error.message}</p>}
      </form>

      {match
        ? <ArtworkCard match={match} />
        : <GlassCard><p className="m-0 text-sm text-muted-foreground">Simpan pertandingan dulu untuk meng-upload artwork statistik.</p></GlassCard>}
    </div>
  );
}
```

Check `UsersIcon` exists in lucide-react the same way as `GaugeIcon` in Task 13; fall back to `TrophyIcon` if not.

- [ ] **Step 7: Page component and route**

```jsx
// src/modules/config/components/config-page.jsx
'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { MatchForm } from './match-form';
import { MatchList } from './match-list';
import { sendJson, useConfigAction, useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

export function ConfigPage({ initialMatches }) {
  const { data } = useMatches(initialMatches);
  const params = useSearchParams();
  const router = useRouter();
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));

  const creating = params.get('new') === '1';
  const requested = creating ? null : params.get('match') ?? data.activeId;
  const selected = data.matches.find((match) => match.id === requested) ?? (creating ? null : data.matches[0] ?? null);

  function select(id) {
    router.replace(id ? `/config?match=${id}` : '/config?new=1', { scroll: false });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <MatchList matches={data.matches} activeId={data.activeId} selectedId={selected?.id ?? null} onSelect={select} />
      <div className="grid min-w-0 gap-4">
        <MatchForm
          key={selected?.id ?? 'new'}
          match={selected}
          active={selected?.id === data.activeId}
          onSaved={select}
          onDeleted={() => select(data.activeId)}
          onActivate={(id) => activate.mutateAsync(id)}
        />
        <VmixCard />
      </div>
    </div>
  );
}
```

```js
// src/app/(operator)/config/page.js
import { connection } from 'next/server';
import { Suspense } from 'react';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../modules/auth/page-guard';
import { ConfigPage } from '../../../modules/config/components/config-page';
import { listMatches } from '../../../modules/config/queries/config-query';
import { getScore } from '../../../modules/score/queries/score-query';

export const metadata = { title: 'Pertandingan | Skorina TV' };

export default async function ConfigRoute() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches] = await Promise.all([getScore(), listMatches()]);

  return (
    <OperatorShell current="config" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      {/* useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={<div aria-busy="true" />}>
        <ConfigPage initialMatches={initialMatches} />
      </Suspense>
    </OperatorShell>
  );
}
```

- [ ] **Step 8: Build and walk through it in the browser**

Run: `npm run build`, then `npm run dev`, open `http://127.0.0.1:3030/config`.

1. Persib is selected and marked **Aktif**; the form shows its data and the SportAPI and ESPN chips.
2. **Baru** → fill "Indonesia Putri" / "Bhutan Putri", 29/11/2026 19:00, "FIFA Matchday" → **Buat pertandingan**. The list shows it with "Manual".
3. Submit with an empty home name → red error under the field.
4. ESPN **Cari** on 28/11/2026 lists events (e.g. China vs Thailand); filter works; picking one fills the chip; × clears it. Do not save that ID.
5. Upload `public/stats/background.png` → preview with dashed guides. Upload a square image → ratio error.
6. **Duplikat** → new match selected, no artwork, no API IDs; change date to 02/12 and save.
7. **Jadikan aktif** on the 29/11 match → confirm → top bar and pills switch; `/scoreboard` in another tab switches within 2 s.
8. **Hapus** is hidden for the active match; deleting the 2/12 copy works.
9. Light mode and a 390 px wide window: everything readable, list above the form.

Afterwards make Persib active again and delete the test matches, or delete `.scoreboard/` (local only).

- [ ] **Step 9: Commit**

```bash
git add -A src
git commit -m "Add /config page for matches, sources and artwork

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 15: Outputs follow the active match

**Files:**
- Modify: `src/modules/score/components/scoreboard-output.js`
- Modify: `src/modules/stats/components/stats-graphic.js`
- Create: `src/modules/stats/components/generic-background.js`
- Rename: `src/modules/score/lib/match.js` → `src/modules/score/lib/periods.js` (drop the `match` constant)

- [ ] **Step 1: Videotron output**

Replace `src/modules/score/components/scoreboard-output.js` with:

```js
'use client';

import { cn } from 'cn';
import { useEffect, useRef, useState } from 'react';
import { periods } from '../lib/periods';
import { useScore } from './use-score';

function screenPeriod(score, match) {
  if (score.status === 'LIVE') return score.minute ? `LIVE · ${score.minute}` : 'LIVE';
  if (score.status === 'HT' || score.status === 'FT') return score.status;
  if (score.status === 'Scheduled') return match.kickoffLabel;
  return periods[score.status] ?? score.status;
}

/** @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot}} props */
export default function ScoreboardOutput({ initial }) {
  const { snapshot } = useScore(initial);
  const { score, mode, match } = snapshot;
  const [goal, setGoal] = useState(null);
  const previous = useRef(null);
  const { home, away } = score;
  const matchId = match?.id ?? null;

  useEffect(() => {
    const last = previous.current;
    previous.current = { home, away, matchId };
    // Switching to another match is not a goal.
    if (!last || last.matchId !== matchId) {
      if (last) setGoal(null);
      return undefined;
    }

    const existingScore = last.home !== null && last.away !== null;
    const manualFirstGoal = mode === 'manual' && last.home === null && last.away === null;
    const homeGoal = home > (last.home ?? 0) && away === (last.away ?? 0);
    const awayGoal = away > (last.away ?? 0) && home === (last.home ?? 0);

    if ((existingScore || manualFirstGoal) && (homeGoal || awayGoal)) {
      setGoal(homeGoal ? 'home' : 'away');
      const timer = setTimeout(() => setGoal(null), 4000);
      return () => clearTimeout(timer);
    }

    setGoal(null);
    return undefined;
  }, [home, away, mode, matchId]);

  if (!match) return <main className="min-h-screen" aria-label="Scoreboard, belum ada pertandingan aktif" />;

  const teamName = 'm-0 px-[.5vw] py-[3vh] text-[clamp(.9rem,min(5.2vw,12vh),9rem)] leading-[.95] font-[850] tracking-[-.035em] text-balance break-words uppercase';

  return (
    <main className="box-border min-h-screen px-[5vw] pt-[9vh] pb-[15vh] text-center" aria-label={`Scoreboard ${match.homeName} vs ${match.awayName}`}>
      <p className="m-0 min-h-[1.2em] text-[clamp(.85rem,1.65vw,4rem)] font-[750] tracking-[.18em] text-[#b5c9ef] uppercase">
        {match.competition}
      </p>
      <p className="m-0 mt-[3vh] mb-[5vh] inline-block min-w-[10ch] rounded-[.25em] border border-[#b5c9ef65] px-[.85em] py-[.4em] text-[clamp(.9rem,1.9vw,4.5rem)] font-[720] tracking-[.04em] text-[#e5eeff] data-[live=true]:border-[#f3e27984] data-[live=true]:text-[#f3e279]" data-live={score.status === 'LIVE'}>
        {screenPeriod(score, match)}
      </p>
      <div className="grid min-h-[30vh] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center border-y-2 border-[#c6daff42] bg-[#050d20b3]" aria-live="polite">
        <h1 className={cn(teamName, 'border-l-[.8vw]')} style={{ borderLeftColor: match.homeColor }}>{match.homeName}</h1>
        <div className="flex items-center justify-center gap-[.15em] px-[.15em] text-[clamp(2.6rem,min(14vw,30vh),21rem)] leading-[.87] font-[850] text-[#fff4b9] tabular-nums" aria-label={`${home ?? 'Belum mulai'} – ${away ?? 'Belum mulai'}`}>
          <span>{home ?? '–'}</span>
          <b className="-translate-y-[.07em] text-[.48em] text-[#b6c7e8]" aria-hidden="true">:</b>
          <span>{away ?? '–'}</span>
        </div>
        <h2 className={cn(teamName, 'border-r-[.8vw]')} style={{ borderRightColor: match.awayColor }}>{match.awayName}</h2>
      </div>
      {goal && (
        <p className="m-0 mt-[4vh] text-[clamp(1.15rem,4vw,7rem)] font-[850] tracking-[.07em] text-[#fff4b9] uppercase motion-safe:transition-[opacity,translate] motion-safe:duration-[280ms] motion-safe:ease-out motion-safe:starting:translate-y-[.2em] motion-safe:starting:opacity-0" role="status">
          Gol {goal === 'home' ? match.homeName : match.awayName}
        </p>
      )}
    </main>
  );
}
```

- [ ] **Step 2: Rename `score/lib/match.js` to `periods.js`**

```bash
git mv src/modules/score/lib/match.js src/modules/score/lib/periods.js
grep -rl "score/lib/match\|'../lib/match'\|\"../lib/match\"\|'../lib/match.js'" src/modules/score src/modules/stats | xargs sed -i '' \
  -e "s#'../lib/match.js'#'../lib/periods.js'#g" -e "s#'../lib/match'#'../lib/periods'#g" -e "s#score/lib/match#score/lib/periods#g"
```

Then delete the `export const match = { … };` block from `src/modules/score/lib/periods.js` so only `periods` and `manualPeriods` remain.

Run: `grep -rn "lib/match'\|lib/match.js'\|\bmatch\.kickoff\b\|match\.espn\b" src/modules/score src/modules/stats`
Expected: no line imports the old `match` constant (imports of `config/lib/match` are fine).

- [ ] **Step 3: Generic statistics background**

```js
// src/modules/stats/components/generic-background.js
import { cn } from 'cn';
import { artwork, panel, scoreBoxes } from '../lib/stats-layout';

const box = { width: 120, height: 92 };
const nameGap = 24;
const sideMargin = 60;

function TeamName({ name, color, align }) {
  const edge = align === 'right'
    ? { left: sideMargin, right: artwork.width - (scoreBoxes.left - box.width / 2 - nameGap) }
    : { left: scoreBoxes.right + box.width / 2 + nameGap, right: sideMargin };
  return (
    <p
      className={cn(
        'absolute m-0 flex items-center font-display text-[44px] leading-[1.02] font-black text-white uppercase',
        align === 'right' ? 'justify-end border-r-[10px] pr-5 text-right' : 'border-l-[10px] pl-5',
      )}
      style={{ ...edge, top: scoreBoxes.y - 44, height: 88, borderColor: color }}
    >
      {name}
    </p>
  );
}

/** Stand-in artwork for a match without an upload: same geometry, so scores and the panel land in place. */
export function GenericBackground({ match }) {
  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: `radial-gradient(ellipse at 15% 45%, ${match.homeColor}55, transparent 55%),
          radial-gradient(ellipse at 85% 45%, ${match.awayColor}55, transparent 55%),
          linear-gradient(180deg, #0b0f1c, #05070d)`,
      }}
      aria-hidden="true"
    >
      <p className="absolute inset-x-0 top-[44px] m-0 text-center text-[22px] font-semibold tracking-[.2em] text-white/70 uppercase">{match.competition}</p>
      <p className="absolute inset-x-0 top-[84px] m-0 text-center font-display text-[46px] font-black text-white uppercase">Statistik Pertandingan</p>
      <p className="absolute inset-x-0 top-[158px] m-0 text-center text-[24px] font-semibold text-white/80">{match.kickoffLabel}</p>
      <TeamName name={match.homeName} color={match.homeColor} align="right" />
      <TeamName name={match.awayName} color={match.awayColor} align="left" />
      {[scoreBoxes.left, scoreBoxes.right].map((x) => (
        <span key={x} className="absolute rounded-[14px] border-2 border-white/25 bg-black/60" style={{ left: x - box.width / 2, top: scoreBoxes.y - box.height / 2, width: box.width, height: box.height }} />
      ))}
      <span className="absolute rounded-[22px] border-2 border-white/15 bg-black/55" style={{ left: panel.left - 10, top: panel.top - 10, width: panel.width + 20, height: panel.height + 20 }} />
    </div>
  );
}
```

- [ ] **Step 4: Statistics graphic per match**

Replace `src/modules/stats/components/stats-graphic.js` with:

```js
'use client';

import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useScore } from '../../score/components/use-score';
import { statRows } from '../lib/stats';
import { artwork as canvas, group, inset, panel, panelPaddingY, scoreBoxes } from '../lib/stats-layout';
import { GenericBackground } from './generic-background';

/**
 * Overlay on the active match's artwork (1670×941 geometry). The artwork has empty score boxes and an
 * empty statistics panel; only those are drawn here. Home is on the left, in the home team's colour.
 */
function sidesFor(match) {
  const side = (key, color, align) => ({ key, color, align, bar: `linear-gradient(90deg, ${color}, ${color})` });
  return {
    left: side('home', match?.homeColor ?? '#2F6BFF', 'left'),
    right: side('away', match?.awayColor ?? '#E5364D', 'right'),
  };
}

/** Longest bar from the centre line, half of the track minus the centre gap. */
const barSpan = (panel.width - inset * 2) / 2 - 3;

function useCanvasScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return scale;
}

function share(a, b) {
  const total = (a ?? 0) + (b ?? 0);
  return total > 0 ? [(a ?? 0) / total, (b ?? 0) / total] : [0, 0];
}

async function fetchStats({ signal }) {
  const response = await fetch('/api/stats', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Statistik tidak tersedia.');
  return response.json();
}

/** ESPN statistics, refreshed every 15 seconds. The server caches ESPN for 20 seconds. */
function useStats(initial) {
  const { data } = useQuery({
    queryKey: ['stats'],
    queryFn: fetchStats,
    initialData: initial,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });
  return data.stats;
}

function display(row, stats) {
  const value = stats[row.key];
  if (value == null) return '–';
  return row.detail ? `${value}(${stats[row.detail] ?? '–'})` : String(value);
}

function Value({ text, lead, side }) {
  return (
    <span
      className={`inline-flex h-[24px] items-center rounded-[5px] px-[7px] tabular-nums ${side.align === 'right' ? 'ml-auto' : ''}`}
      style={lead ? { background: side.color, boxShadow: `0 0 10px ${side.color}88` } : undefined}
    >
      {text}
    </span>
  );
}

function CardIcon({ color }) {
  return <span className="inline-block rounded-[3px] shadow-[0_0_8px_rgba(0,0,0,.6)]" style={{ width: group.cardIcon.width, height: group.cardIcon.height, background: color }} aria-hidden="true" />;
}

function Possession({ row, left, right, sides }) {
  const [l] = share(left, right);
  return (
    <div style={{ paddingInline: inset }}>
      <p className="m-0 text-center" style={{ fontSize: group.possessionLabelSize, lineHeight: `${group.textHeight}px` }}>{row.label}</p>
      <div className="flex overflow-hidden rounded-[6px] bg-white/10 font-semibold" style={{ marginTop: group.barGap, height: group.possessionBarHeight, fontSize: group.textSize }}>
        {left != null && right != null ? (
          <>
            <div className="flex items-center pl-[8px]" style={{ width: `${l * 100}%`, background: sides.left.bar }}>{left}%</div>
            <div className="flex flex-1 items-center justify-end pr-[8px]" style={{ background: sides.right.bar }}>{right}%</div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-between px-[8px]"><span>–</span><span>–</span></div>
        )}
      </div>
    </div>
  );
}

function StatRow({ row, left, right, sides }) {
  const l = left[row.key];
  const r = right[row.key];
  const [ls, rs] = share(l, r);
  const bar = 'absolute top-0 h-full rounded-full';

  return (
    <div style={{ paddingInline: inset }} aria-label={`${row.label}: ${display(row, left)} lawan ${display(row, right)}`}>
      <div className="flex items-center" style={{ height: group.textHeight, fontSize: group.textSize, lineHeight: `${group.textHeight}px` }}>
        <span className="flex" style={{ width: group.valueColumn }}><Value text={display(row, left)} lead={l > r} side={sides.left} /></span>
        <span className="flex flex-1 justify-center" aria-hidden="true">
          {row.icon ? <CardIcon color={row.icon === 'yellow' ? '#ffd21f' : '#ff1f2d'} /> : row.label}
        </span>
        <span className="flex" style={{ width: group.valueColumn }}><Value text={display(row, right)} lead={r > l} side={sides.right} /></span>
      </div>
      {!row.icon && (
        <div className="relative rounded-full bg-white/10" style={{ marginTop: group.barGap, height: group.barHeight }}>
          {ls > 0 && <span className={bar} style={{ right: 'calc(50% + 3px)', width: ls * barSpan, background: sides.left.bar, boxShadow: `0 0 6px ${sides.left.color}99` }} />}
          {rs > 0 && <span className={bar} style={{ left: 'calc(50% + 3px)', width: rs * barSpan, background: sides.right.bar, boxShadow: `0 0 6px ${sides.right.color}99` }} />}
        </div>
      )}
    </div>
  );
}

function ScoreDigit({ value, centre }) {
  return (
    <span
      className="absolute -translate-x-1/2 -translate-y-1/2 font-display leading-none font-black tabular-nums"
      style={{
        left: centre,
        top: scoreBoxes.y,
        fontSize: scoreBoxes.fontSize,
        backgroundImage: 'linear-gradient(180deg,#ffffff 0%,#f1f1f1 48%,#9c9c9c 52%,#e6e6e6 100%)',
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        filter: 'drop-shadow(0 3px 2px rgba(0,0,0,.7))',
      }}
    >
      {value ?? '–'}
    </span>
  );
}

/** @param {{initial: import('../../score/types/scoreboard.js').ScoreboardSnapshot, initialStats: {stats: {home: object, away: object}}}} props */
export default function StatsGraphic({ initial, initialStats }) {
  const { snapshot } = useScore(initial);
  const stats = useStats(initialStats);
  const scale = useCanvasScale();
  const { match } = snapshot;
  const sides = sidesFor(match);
  const left = stats[sides.left.key];
  const right = stats[sides.right.key];

  return (
    <div className="fixed inset-0 flex items-center justify-center overflow-hidden bg-black">
      {match && (
        <main
          className="relative shrink-0 overflow-hidden text-white"
          style={{ width: canvas.width, height: canvas.height, transform: `scale(${scale})` }}
          aria-label={`Statistik ${match.homeName} vs ${match.awayName}`}
        >
          {match.artworkUrl
            ? <img src={match.artworkUrl} alt="" className="absolute inset-0 h-full w-full" />
            : <GenericBackground match={match} />}

          <ScoreDigit value={snapshot.score[sides.left.key]} centre={scoreBoxes.left} />
          <ScoreDigit value={snapshot.score[sides.right.key]} centre={scoreBoxes.right} />

          <section className="absolute flex flex-col justify-evenly font-medium" style={{ ...panel, paddingBlock: panelPaddingY }}>
            {statRows.map((row) => (row.kind === 'split'
              ? <Possession key={row.key} row={row} left={left[row.key]} right={right[row.key]} sides={sides} />
              : <StatRow key={row.key} row={row} left={left} right={right} sides={sides} />))}
          </section>
        </main>
      )}
    </div>
  );
}
```

`src/app/stats/page.js` already passes `initial` and `initialStats`; only its import paths changed in Tasks 1 and 8. Confirm it imports `getScore` from `score/queries/score-query` and `StatsGraphic` from `stats/components/stats-graphic`.

- [ ] **Step 5: Run tests and build, check outputs**

Run: `npm test && npm run build`, then `npm run dev`.
Open `/scoreboard` and `/stats` next to `/config`:

1. Persib active: `/stats` shows Persib artwork (after uploading `public/stats/background.png` in `/config`), blue/red bars from the match colours.
2. Switch to a manual Indonesia vs Bhutan match without artwork: within 2 s `/scoreboard` shows the new names and accent colours; `/stats` shows the generic background with names, competition, date, and "–" everywhere. No "Gol" banner on the switch.
3. Press `1` in `/` → `/scoreboard` shows "Gol Indonesia Putri"; `/stats` score updates.
4. `curl -s 'http://127.0.0.1:3030/api/stats?format=vmix'` → `Nama_Home: "Indonesia Putri"`, `Skor_Home: "1"`, `Home_Tembakan: "–"`.

- [ ] **Step 6: Commit**

```bash
git add -A src
git commit -m "Draw scoreboard and statistics from the active match

Matches without artwork get a generic background with the same geometry.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 16: Generic GT title PSD

**Files:**
- Modify: `scripts/gt-psd/build.mjs`

- [ ] **Step 1: Generic layer names and `--artwork`**

In `scripts/gt-psd/build.mjs`:

1. Update the usage comment line to `//   npm run gt:psd [-- <output.psd>] [--artwork=<file>] [--point-text] [--folders] [--no-artwork]`.
2. Replace the `output` line with:

```js
const output = resolve(args.find((a) => !a.startsWith('--')) ?? join(root, 'dist/Skorina-Statistik.psd'));
/** Artwork of the match to preview in the PSD. GT replaces only text, so any match's artwork works. */
const artworkFile = resolve(args.find((a) => a.startsWith('--artwork='))?.slice('--artwork='.length) ?? join(root, 'public/stats/background.png'));
```

3. In the `renderer, 'artwork', …` call, replace `join(root, 'public/stats/background.png')` with `artworkFile`.
4. Replace the score layers and side folders:

```js
  const scoreLayers = [
    text('Skor_Home', '0', { box: scoreBox(scoreBoxes.left), fontSize: scoreSize, justify: 'center', font: fonts.score }),
    text('Skor_Away', '0', { box: scoreBox(scoreBoxes.right), fontSize: scoreSize, justify: 'center', font: fonts.score }),
  ];
```

```js
      { name: 'Statistik Home', children: sideLayers('Home', 'left', X(innerL)) },
      { name: 'Statistik Away', children: sideLayers('Away', 'right', X(innerR)) },
```

5. Check the rest of the file for other names: `grep -n "Persib\|Seoul" scripts/gt-psd/build.mjs` must print nothing.

- [ ] **Step 2: Build the PSD and check layer names**

Run: `npm run gt:psd && node --input-type=module -e "import { readPsd } from 'ag-psd'; import { readFileSync } from 'node:fs'; const psd = readPsd(readFileSync('dist/Skorina-Statistik.psd'), { skipLayerImageData: true, skipCompositeImageData: true }); const names = []; const walk = (l) => l.forEach((x) => (x.children ? walk(x.children) : names.push(x.name))); walk(psd.children); console.log(names.filter((n) => /^(Skor|Home|Away)_/.test(n)).length, names.includes('Home_Tembakan'), names.includes('Skor_Away'))"`
Expected: `22 true true` (2 score + 20 stat layers). If Pillow is missing, run with `PYTHON=/path/to/python` as the README says.

The PSD has no `Nama_Home`/`Nama_Away` layers because the artwork carries the names. Designers who want text names can add text layers with those names in Photoshop.

- [ ] **Step 3: Commit**

```bash
git add scripts/gt-psd/build.mjs
git commit -m "Use generic Home/Away layer names in the GT title PSD

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 17: Docs, env, final verification

**Files:**
- Modify: `README.md`, `.env.example`

- [ ] **Step 1: `.env.example`**

Remove these two lines:

```dotenv
# Set this only if you already know the SportAPI fixture ID.
SPORTAPI_FIXTURE_ID=
```

- [ ] **Step 2: README**

Edit `README.md`:

1. Intro: "Scoreboard dan grafik statistik untuk podcast live reaction Skorina. Pertandingan diatur di panel operator, jadi app bisa dipakai untuk laga mana pun tanpa mengubah kode."
2. In "Jalankan di PC vMix": drop `SPORTAPI_FIXTURE_ID` from the dotenv block and the sentence about leaving it empty. Add: "Buka `http://127.0.0.1:3030/config`, buat pertandingan, lalu tekan **Jadikan aktif**."
3. New section **Atur pertandingan** after it, covering: list and form at `/config`; teams and colours; kickoff in WIB; **Cari** for SportAPI (one quota per search) and ESPN (no quota); without SportAPI the score is manual, without ESPN statistics show "–"; artwork upload (PNG/JPEG, ratio 1670×941, max 4 MB, dashed guides); **Duplikat** for the second leg; switching the active match via the bottom pills or the form, outputs follow within 2 seconds.
4. vMix JSON section: score URL becomes `/api/score?format=vmix` (old `/api/sportapi` still works). Columns `home-score` and `away-score` unchanged.
5. Deploy table: remove the `SPORTAPI_FIXTURE_ID` row. Add a note: after deploying this version, remove `SPORTAPI_FIXTURE_ID` and `ESPN_EVENT_ID` from Vercel; migration 0002 makes Persib vs FC Seoul the first, active match.
6. Statistics section: artwork comes from the active match (fallback: generic background); ESPN event from the match (`soccer/all/summary`), no `ESPN_EVENT_ID`.
7. GT section: file is `dist/Skorina-Statistik.psd`; columns `Nama_Home`, `Nama_Away`, `Skor_Home`, `Skor_Away`, `Home_<Field>`, `Away_<Field>`; `--artwork=<file>` to preview another match's artwork; existing GT titles with `Persib_…` layers must be rebuilt and re-imported once.
8. Operator panel: `/` is the score dashboard (Light/Dark toggle, ⌘K search, notifications bell for feed, quota and ESPN warnings).

- [ ] **Step 3: Full verification**

Run: `npm test`
Expected: every test passes; note the count in the commit message.

Run: `npm run build`
Expected: success; routes include `/`, `/config`, `/scoreboard`, `/stats`, `/login`, `/api/score`, `/api/sportapi`, `/api/stats`, `/api/config/…`.

Run: `grep -rn "Persib\|Seoul\|persib\|seoul" src --include=*.js --include=*.jsx | grep -v "config/lib/match.js"`
Expected: no output (only the seed may name Persib).

Run: `grep -rn "SPORTAPI_FIXTURE_ID\|ESPN_EVENT_ID" src README.md .env.example`
Expected: only the README note telling operators to remove them.

Browser pass (`npm run dev`): repeat the Task 14 walkthrough and the Task 15 output checks once more on the final build.

- [ ] **Step 4: Commit**

```bash
git add README.md .env.example
git commit -m "Document configurable matches

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## Spec coverage

| Spec section | Task |
| --- | --- |
| Module structure and dependency rule | 1, 6, 8, 9 |
| `matches`, `match_artwork`, `active_match`, scoreboards by match, migration 0002 | 4 |
| Local file mode, legacy score file | 5 |
| Env vars removed | 7 (code), 17 (docs) |
| Active match cache, snapshot `match` | 6, 7, 8 |
| Score: manual matches, fixture switch, team names, alias | 7, 8 |
| Stats: `soccer/all`, cache per event, no ESPN → "–", vMix Home/Away | 9 |
| Search endpoints and caching | 10 |
| Config endpoints, auth, artwork caching | 11 |
| Validation and errors | 2, 3, 6, 11 |
| UI: Havena theme, shell, sidebar, top bar, ⌘K, bell, pills with confirm | 12 |
| UI: `/` controller, empty state | 13 |
| UI: `/config` form, search dialog, artwork guides, duplicate, vMix card | 14 |
| Outputs: names, colours, artwork, generic background | 15 |
| PSD generic names, `--artwork` | 16 |
| Testing, rollout docs | every task, 17 |
