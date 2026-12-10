# Fase 3: template Live Reaction — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline, tanpa subagent, sesuai preferensi user). Checkbox `- [ ]` untuk tracking.
> Plan ramping seperti Fase 2: tiap task memuat file, antarmuka, kasus test, dan perintah. Kode lengkap hanya untuk bagian yang rawan salah. Detail perilaku ada di spec.

**Spec:** `docs/superpowers/specs/2026-12-10-live-reaction-design.md` (baca dulu, terutama tabel geometri bagian 4 dan kolom vMix bagian 5).
**Goal:** Overlay `/reaction` 3840×2160 (host, logo, nama tim, skor, jam, babak) untuk Browser input vMix, plus `/api/reaction` (`?format=vmix` untuk GT), dengan host dan logo diisi per laga di `/config`.
**Architecture:** Data host (`matches.hosts` jsonb) dan logo (tabel `match_logos`) ikut di record laga lewat store config, lalu `publicMatch` membawanya ke snapshot skor. Modul baru `src/modules/reaction` hanya bergantung ke `score` dan `config/lib`. Jam dan babak dihitung oleh `reactionClock` (fungsi murni di `score/lib/periods.js`) yang dipakai bersama halaman dan API.
**Tech:** Next 16.4 (baca `node_modules/next/dist/docs/` sebelum menyentuh route/page; `params` berupa Promise), React 19, Drizzle + PGlite di test, `node --test`, `next/font/google` (Nunito Sans, Bebas Neue).

**Aturan umum tiap task:** TDD (test gagal → implementasi → test lulus), `npm test` hijau (baseline 123 test), commit dengan trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, update tabel Fase 3 di `docs/superpowers/HANDOFF.md` (status, commit, catatan) dan commit bersama task-nya. Test satu file: `npm test -- test/<file>.test.js`. Teks UI dan pesan error bahasa Indonesia, kode/komentar bahasa Inggris. Dev server yang sudah jalan harus di-restart setelah store berubah.

**Peta file**

| File | Status | Tanggung jawab |
| --- | --- | --- |
| `src/modules/config/lib/hosts.js` | baru | `parseHosts`, `maxHosts` |
| `src/modules/config/lib/artwork.js` | ubah | `inspectLogo`, `maxLogoBytes`, `logoSides` (pembaca ukuran dipakai bersama) |
| `src/db/schema.js`, `src/db/migrations/0007_*.sql` | ubah/baru | `matches.hosts`, tabel `match_logos` |
| `src/modules/config/stores/{postgres,file}-store.js` | ubah | `saveHosts`, `logo`, `saveLogo`, `removeLogo`; record membawa `hosts`, `homeLogoUpdatedAt`, `awayLogoUpdatedAt` |
| `src/modules/config/lib/match.js` | ubah | `publicMatch` + `hosts`, `homeLogoUrl`, `awayLogoUrl` |
| `src/modules/config/services/config-service.js`, `queries/config-query.js` | ubah | `saveHosts`, `saveLogo`, `removeLogo`, `getLogo`; duplikat menyalin host |
| `src/app/api/config/matches/[id]/hosts/route.js` | baru | `PUT` |
| `src/app/api/config/matches/[id]/logo/[side]/route.js` | baru | `GET`/`PUT`/`DELETE` |
| `src/modules/score/lib/periods.js` | ubah | `reactionClock` |
| `src/modules/score/components/use-live-clock.js` | ubah | `useClockNow` (dipakai `useLiveClock` dan overlay) |
| `src/modules/score/mappers/vmix-score.js` | baru | `toVmixScoreRow` dipindah dari stats (agar reaction tidak bergantung ke stats) |
| `src/modules/reaction/mappers/vmix-reaction.js` | baru | `toVmixReactionRow` |
| `src/app/api/reaction/route.js` | baru | `GET` |
| `src/components/output/use-canvas-scale.js` | baru | hook skala kanvas, dipakai `/stats` dan `/reaction` |
| `src/modules/reaction/lib/reaction-layout.js` | baru | geometri PSD |
| `src/modules/reaction/components/fit-text.js`, `reaction-graphic.js` | baru | overlay client |
| `src/app/reaction/page.js` | baru | page server |
| `src/modules/config/components/reaction-card.jsx` | baru | kartu "Live reaction" di `/config` |
| `src/modules/config/components/match-wizard.jsx`, `vmix-card.jsx` | ubah | pasang kartu, URL vMix baru |
| `README.md`, `docs/superpowers/HANDOFF.md` | ubah | docs |

---

### Task 1: `parseHosts`

**Files:** create `src/modules/config/lib/hosts.js`, test `test/config-hosts.test.js`.

- [ ] Test (`parseHosts(input)` → `{value: [{name, ig}]}` atau `{errors}`):
  - `[]`, `undefined`, dan empat baris kosong (`{name:' ', ig:''}`) → `{value: []}`.
  - Tiga host terisi → tiga entri, nama di-trim, IG tanpa `@`.
  - Empat host → empat entri, urutan tetap.
  - Host 4 hanya nama → `errors['hosts.3.ig'] === 'IG host 4 wajib diisi.'`; hanya IG → `errors['hosts.3.name'] === 'Nama host 4 wajib diisi.'`.
  - Host 1 dan 3 terisi, host 2 kosong → error `hosts.1.name` dan `hosts.1.ig`.
  - IG `@nanatakgentar`, `https://www.instagram.com/saldy.soerianata/`, `instagram.com/edi.kurnia?igsh=x` → `nanatakgentar`, `saldy.soerianata`, `edi.kurnia`.
  - IG `nana takgentar`, `nana-gentar`, 31 karakter → `errors['hosts.0.ig']` berisi `huruf, angka, titik`.
  - Nama 25 karakter → `errors['hosts.0.name'] === 'Nama host 1 maksimal 24 karakter.'`.
  - Lima baris → `errors.hosts === 'Maksimal 4 host.'`; bukan array (mis. `'x'`) → `errors.hosts === 'Data host tidak valid.'`.
- [ ] Implementasi:

```js
export const maxHosts = 4;
/** Hosts 1–3 are required once any host is filled in; host 4 is optional. */
const requiredHosts = 3;
const igPattern = /^[A-Za-z0-9._]{1,30}$/;

const clean = (value) => (typeof value === 'string' ? value.trim() : '');

/** "@x", "instagram.com/x/", "https://www.instagram.com/x?igsh=…" → "x". */
function cleanIg(value) {
  return clean(value)
    .replace(/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '');
}

/**
 * Validates the live reaction hosts of a match. Empty rows are dropped; no hosts at all is valid.
 * @returns {{value: Array<{name: string, ig: string}>} | {errors: Record<string, string>}}
 */
export function parseHosts(input) {
  if (input !== undefined && !Array.isArray(input)) return { errors: { hosts: 'Data host tidak valid.' } };
  const rows = input ?? [];
  if (rows.length > maxHosts) return { errors: { hosts: 'Maksimal 4 host.' } };

  const hosts = Array.from({ length: maxHosts }, (_, i) => ({ name: clean(rows[i]?.name), ig: cleanIg(rows[i]?.ig) }));
  if (hosts.every((host) => !host.name && !host.ig)) return { value: [] };

  const errors = {};
  hosts.forEach((host, i) => {
    const n = i + 1;
    if (i >= requiredHosts && !host.name && !host.ig) return;
    if (!host.name) errors[`hosts.${i}.name`] = `Nama host ${n} wajib diisi.`;
    else if (host.name.length > 24) errors[`hosts.${i}.name`] = `Nama host ${n} maksimal 24 karakter.`;
    if (!host.ig) errors[`hosts.${i}.ig`] = `IG host ${n} wajib diisi.`;
    else if (!igPattern.test(host.ig)) {
      errors[`hosts.${i}.ig`] = `IG host ${n} hanya boleh huruf, angka, titik, dan garis bawah (maksimal 30).`;
    }
  });
  if (Object.keys(errors).length) return { errors };
  return { value: hosts.filter((host) => host.name) };
}
```

- [ ] `npm test` → commit `Validate live reaction hosts`.

### Task 2: `inspectLogo`

**Files:** `src/modules/config/lib/artwork.js`, `test/config-artwork.test.js`.

- [ ] Test (pakai helper `png`/`jpeg` yang sudah ada di file test): PNG 124×124 dan JPEG 210×270 → `{contentType, width, height}` (tanpa syarat rasio); kosong → `/kosong/`; `png(10, 10, maxLogoBytes)` → `/1 MB/`; SVG → `/PNG atau JPEG/`; JPEG tanpa SOF → `/ukuran/`. Test `inspectArtwork` lama tetap lulus.
- [ ] Implementasi: ekstrak bagian umum `inspectArtwork` ke `readImage(bytes, { kind, maxBytes })` (cek kosong `File ${kind} kosong.`, ukuran `File X MB. Maksimal N MB.`, format, ukuran terbaca). `inspectArtwork` = `readImage` + cek rasio (pesan lama tidak berubah). Ekspor:

```js
export const maxLogoBytes = 1024 * 1024;
export const logoSides = ['home', 'away'];
/** Team crest for /reaction: PNG or JPEG up to 1 MB, any ratio (the overlay fits it with object-fit: contain). */
export function inspectLogo(bytes) {
  return readImage(bytes, { kind: 'logo', maxBytes: maxLogoBytes });
}
```

- [ ] `npm test` → commit `Check uploaded team logos`.

### Task 3: Schema + migrasi 0007

**Files:** `src/db/schema.js`, `src/db/migrations/0007_live_reaction.sql` (generate) + `meta/`, `test/migration.test.js`.

- [ ] Cek dulu: `ls src/db/migrations/*.sql | tail -1` harus `0006_asean_source.sql`, dan `git log --oneline -3` (sesi lain bisa saja menambah migrasi; kalau sudah ada 0007, pakai nomor berikutnya dan sesuaikan semua referensi di plan ini).
- [ ] Test (gaya `migrateUpTo` yang sudah ada): DB yang di-migrate sampai 7 entri (0000–0006) dengan satu laga tambahan, lalu migrate penuh → `select hosts from matches` semuanya `[]`; insert `match_logos (match_id, side, content, content_type)` untuk Persib lalu `delete from matches` laga itu (setelah `active_match` dipindah ke laga lain) → baris logo ikut terhapus (cascade); insert dua baris dengan `(match_id, side)` sama → gagal (PK).
- [ ] Schema:

```js
import { primaryKey } from 'drizzle-orm/pg-core'; // tambahkan ke import yang ada

// di tabel matches, sebelum createdAt:
  /** Live reaction hosts in order, `[{name, ig}]`, at most 4. IG without "@". */
  hosts: jsonb().notNull().default([]),

/** Team crests for /reaction, one per side. Kept apart from `matches` like the artwork. */
export const matchLogos = pgTable('match_logos', {
  matchId: uuid().notNull().references(() => matches.id, { onDelete: 'cascade' }),
  /** home | away */
  side: text().notNull(),
  content: bytea().notNull(),
  contentType: text().notNull(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}, (table) => [primaryKey({ columns: [table.matchId, table.side] })]);
```

- [ ] `npx drizzle-kit generate --name live_reaction < /dev/null`. Periksa SQL hasilnya: `CREATE TABLE "match_logos"` dengan PK komposit + FK `ON DELETE cascade`, dan `ALTER TABLE "matches" ADD COLUMN "hosts" jsonb DEFAULT '[]'::jsonb NOT NULL`.
- [ ] `npm test` → commit `Add hosts and team logos to matches`.

### Task 4: Store host dan logo

**Files:** `src/modules/config/stores/postgres-store.js`, `src/modules/config/stores/file-store.js`, `test/config-store.test.js`.

Antarmuka store baru (kedua store):
- Record laga (`get`, `list`, `create`, `update`) membawa `hosts` (`[]` bila tidak ada), `homeLogoUpdatedAt`, `awayLogoUpdatedAt` (ISO atau null).
- `saveHosts(id, hosts)` → record atau null.
- `logo(id, side)` → `{content: Uint8Array, contentType, updatedAt}` atau null.
- `saveLogo(id, side, {content, contentType})` → record atau null.
- `removeLogo(id, side)` → record atau null.

- [ ] Test (di loop `for (const [name, create] of Object.entries(stores))`):
  - Laga baru dan seed: `hosts` `[]`, kedua `*LogoUpdatedAt` null.
  - `saveHosts` menyimpan 4 host; `get` mengembalikan host yang sama; `update(id, {...indonesia})` (form laga) **tidak** menghapus host.
  - `saveLogo(home)` lalu `saveLogo(away)`: `homeLogoUpdatedAt` dan `awayLogoUpdatedAt` terisi, `logo(id,'home').content` = byte home; ganti logo home → byte baru, away tetap; `removeLogo(home)` → home null, away tetap.
  - `remove(id)` laga dengan logo → `logo(id,'home')` null (file store: file `logos/{id}-home` ikut hilang).
  - ID tidak dikenal → `saveHosts`, `saveLogo`, `logo`, `removeLogo` null.
  - File store: `config.json` lama tanpa field `hosts` (tulis manual seperti test lama yang memakai `writeFileSync`) → `hosts` `[]`.
- [ ] Postgres: dua alias tabel logo agar satu query tetap memuat semua field.

```js
import { and, asc, eq, getTableColumns } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activeMatch, matchArtwork, matchLogos, matches } from '../../../db/schema.js';

const homeLogo = alias(matchLogos, 'home_logo');
const awayLogo = alias(matchLogos, 'away_logo');
const columns = {
  ...getTableColumns(matches),
  artworkUpdatedAt: matchArtwork.updatedAt,
  homeLogoUpdatedAt: homeLogo.updatedAt,
  awayLogoUpdatedAt: awayLogo.updatedAt,
};

// select():
db.select(columns).from(matches)
  .leftJoin(matchArtwork, eq(matchArtwork.matchId, matches.id))
  .leftJoin(homeLogo, and(eq(homeLogo.matchId, matches.id), eq(homeLogo.side, 'home')))
  .leftJoin(awayLogo, and(eq(awayLogo.matchId, matches.id), eq(awayLogo.side, 'away')));
```

  `toMatch` menambah `hosts: row.hosts`, `homeLogoUpdatedAt`/`awayLogoUpdatedAt` (`?.toISOString() ?? null`). `saveHosts` = `update matches set hosts, updated_at`. `saveLogo` = upsert `onConflictDoUpdate({ target: [matchLogos.matchId, matchLogos.side], set })`. `isUuid` dicek seperti metode artwork.
- [ ] File store: `publicFields` + `'hosts', 'homeLogoUpdatedAt', 'awayLogoUpdatedAt'`; `withSources` juga mengisi `hosts: record.hosts ?? []`. Logo di `join(directory, 'logos', `${id}-${side}`)` dengan tulis `.tmp` + `rename` seperti artwork; record menyimpan `homeLogoType`/`homeLogoUpdatedAt` (dan away). `create` memberi `hosts: value.hosts ?? []` dan field logo null. `remove` menghapus kedua file logo.
- [ ] `npm test` → commit `Store hosts and team logos`.

### Task 5: `publicMatch`, service, query

**Files:** `src/modules/config/lib/match.js`, `src/modules/config/services/config-service.js`, `src/modules/config/queries/config-query.js`, `test/config-match.test.js`, `test/config-service.test.js`.

- [ ] Test `publicMatch` (update `deepEqual` yang ada di `config-match.test.js`): tambah `hosts: []` (record tanpa `hosts` → `[]`), `homeLogoUrl`/`awayLogoUrl` null; dengan `homeLogoUpdatedAt` → `/api/config/matches/m1/logo/home?v=<Date.parse(...)>`.
- [ ] Test service (`config-service.test.js`):
  - `saveHosts(s, id, [{name:'NAP', ig:''}])` → `{errors: {'hosts.0.ig': …, 'hosts.1.name': …, …}}`; host valid → `{match}` dengan `hosts`; ID tidak dikenal → null.
  - `saveLogo(s, id, 'home', png(124,124))` → `{match}` dengan `homeLogoUpdatedAt`; byte bukan gambar → `{error}`; side `'left'` → null.
  - `duplicateMatch` menyalin `hosts` tapi **tidak** menyalin logo (`homeLogoUpdatedAt` null).
- [ ] Implementasi:

```js
// match.js, publicMatch:
const logoUrl = (side) => (match[`${side}LogoUpdatedAt`]
  ? `/api/config/matches/${match.id}/logo/${side}?v=${Date.parse(match[`${side}LogoUpdatedAt`])}`
  : null);
// tambahkan ke objek: hosts: match.hosts ?? [], homeLogoUrl: logoUrl('home'), awayLogoUrl: logoUrl('away'),

// config-service.js:
export async function saveHosts(store, id, input) {
  const { value, errors } = parseHosts(input);
  if (errors) return { errors };
  const match = await store.saveHosts(id, value);
  return match ? { match } : null;
}

export async function saveLogo(store, id, side, bytes) {
  if (!logoSides.includes(side)) return null;
  const image = inspectLogo(bytes);
  if (image.error) return { error: image.error };
  const match = await store.saveLogo(id, side, { content: bytes, contentType: image.contentType });
  return match ? { match } : null;
}
// duplicateMatch: tambah `hosts: source.hosts ?? []` ke store.create.
```

  `config-query.js`: `saveHosts`, `saveLogo`, `removeLogo` (side di luar `logoSides` → null) dibungkus `changing(...)`; `getLogo = (id, side) => logoSides.includes(side) ? getConfigStore().logo(id, side) : null`.
- [ ] `npm test` → commit `Carry hosts and logo URLs with the active match`.

### Task 6: API host dan logo

**Files:** create `src/app/api/config/matches/[id]/hosts/route.js`, `src/app/api/config/matches/[id]/logo/[side]/route.js`.

- [ ] Baca `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/route.md` (bagian dynamic segments): `params` berupa Promise `{id, side}`.
- [ ] `hosts/route.js`: `PUT` → `requireOperator(request, {write:true})`, `readJson`, `saveHosts(id, body.data?.hosts)`; null → 404 `Pertandingan tidak ditemukan.`, `errors` → 422, selain itu 200 `{match}`. `dynamic = 'force-dynamic'`, `runtime = 'nodejs'`.
- [ ] `logo/[side]/route.js`: salin pola `artwork/route.js`. `GET` publik (`requireReader`), side tidak valid atau logo tidak ada → 404 `Logo tidak ada.`, header `Cache-Control: public, max-age=31536000, immutable`. `PUT` operator: `content-length > maxLogoBytes` → 413 `File lebih dari 1 MB.`, null → 404, `error` → 400. `DELETE` operator → `{match}` atau 404.
- [ ] Smoke test (dev server lokal tanpa `DATABASE_URL` → file store; jalankan `npm run dev` di background, lalu dari `127.0.0.1` operator tidak perlu login):

```bash
ID=00000000-0000-4000-8000-000000002511
B=http://127.0.0.1:3030/api/config/matches/$ID
curl -s -X PUT $B/hosts -H 'Origin: http://127.0.0.1:3030' -H 'Content-Type: application/json' -d '{"hosts":[{"name":"NAP","ig":""}]}'   # 422 errors
curl -s -X PUT $B/hosts -H 'Origin: http://127.0.0.1:3030' -H 'Content-Type: application/json' \
  -d '{"hosts":[{"name":"NAP","ig":"@nanatakgentar"},{"name":"Saldy","ig":"saldy.soerianata"},{"name":"Edkur","ig":"edi.kurnia"}]}' | head -c 300
curl -s -X PUT $B/logo/home -H 'Origin: http://127.0.0.1:3030' --data-binary @public/reaction/background.png   # 400 (>1 MB)
curl -s -o /dev/null -w '%{http_code}\n' $B/logo/left   # 404
```

  Kalau `Origin` ditolak oleh `sameOrigin`, baca `src/modules/auth/operator-auth.js` untuk header yang diharapkan. Data uji di `.scoreboard/` boleh dibiarkan (diabaikan Git).
- [ ] `npm test` → commit `Add host and logo endpoints`.

### Task 7: `reactionClock` dan `useClockNow`

**Files:** `src/modules/score/lib/periods.js`, `src/modules/score/components/use-live-clock.js`, `test/score-periods.test.js`.

- [ ] Test (`reactionClock(score, now)` → `{period, clock, additionalTime}`):
  - `Scheduled` → `{period:'', clock:'', additionalTime:''}`.
  - LIVE `minute:'67'` tanpa `clockStart` → `{period:'second half', clock:"67'", additionalTime:''}`; `'45+2'` → `first half`, `"45'"`, `'+2'`; `'95'` → `extra time first half`; `'110'` → `extra time second half`.
  - LIVE `minute:null` (manual/ASEAN) → `{period:'live', clock:'', additionalTime:''}`.
  - MilkLife: `clockStart` + `now` (pakai waktu dari test `liveClock` yang ada) → `clock:'87 : 23'`; `'90+4'` → `clock:'90 : 00'`, `additionalTime:'+3:05'`; `'1'` → `'00 : 09'`.
  - `HT`→`half-time`, `FT`→`full-time`, `AET`→`after extra time`, `PENS`→`penalties`, `Postponed`/`Cancelled`/`Suspended` → `postponed`/`cancelled`/`suspended`, semuanya dengan `clock:''`.
- [ ] Implementasi:

```js
/** FIFA Laws of the Game wording. Outputs show it in capitals. */
const halfPeriods = { '1ST': 'first half', '2ND': 'second half', ET1: 'extra time first half', ET2: 'extra time second half' };
const statusPeriods = {
  HT: 'half-time', FT: 'full-time', AET: 'after extra time', PENS: 'penalties',
  Postponed: 'postponed', Cancelled: 'cancelled', Suspended: 'suspended',
};

/**
 * Period, match clock ("67 : 12" or "67'") and additional time ("+2:15" or "+4") for /reaction and its vMix row.
 * @returns {{period: string, clock: string, additionalTime: string}}
 */
export function reactionClock(score, now = null) {
  if (score.status !== 'LIVE') return { period: statusPeriods[score.status] ?? '', clock: '', additionalTime: '' };
  const live = liveClock(score, now);
  if (!live) return { period: 'live', clock: '', additionalTime: '' };
  return { period: halfPeriods[live.half], clock: live.time.replace(':', ' : '), additionalTime: live.added ?? '' };
}
```

- [ ] `use-live-clock.js`: pecah jadi `useClockNow(score)` (state `now` + interval 250 ms, logika yang sama) dan `useLiveClock(score) { return liveClock(score, useClockNow(score)); }`. Pemakai `useLiveClock` tidak berubah.
- [ ] `npm test` → commit `Name match periods the FIFA way for the reaction overlay`.

### Task 8: `toVmixReactionRow` dan `/api/reaction`

**Files:** create `src/modules/score/mappers/vmix-score.js`, `src/modules/reaction/mappers/vmix-reaction.js`, `src/app/api/reaction/route.js`, test `test/reaction-vmix.test.js`; modify `src/modules/stats/mappers/vmix-stats.js`, `src/app/api/score/route.js`.

- [ ] Pindahkan `toVmixScoreRow` ke `score/mappers/vmix-score.js` (isi sama, nama kolom ditulis langsung `'home-score.Text'`/`'away-score.Text'` karena `vmixField` ada di stats). `vmix-stats.js` meng-import dari sana dan me-re-export (`export { toVmixScoreRow } from '../../score/mappers/vmix-score.js'`) supaya test lama tetap jalan; `/api/score` meng-import dari score.
- [ ] Test `toVmixReactionRow(snapshot, origin, now)`:
  - Snapshot dengan 4 host, logo home saja, skor 2–1, MilkLife LIVE → objek dengan **tepat** kolom berikut dalam urutan ini: `host1-name.Text` … `host4-name.Text` dan `host1-ig.Text` … `host4-ig.Text` (diselang: name1, ig1, name2, ig2, …), `home-name.Text`, `away-name.Text`, `home-score.Text`, `away-score.Text`, `home-logo.Source`, `away-logo.Source`, `match-clock.Text`, `match-additional-time.Text`, `match-period.Text`. Nama host KAPITAL (`'NAP'`), IG `'@nanatakgentar'`, `home-logo.Source` = `https://skorina-tv.vercel.app/api/config/matches/…/logo/home?v=…`, `away-logo.Source` `''`, `match-period.Text` `'SECOND HALF'`, `match-clock.Text` `'87 : 23'`.
  - 3 host → `host4-name.Text` dan `host4-ig.Text` `''`.
  - `noMatchSnapshot()`-style (`match:null`, skor null, Scheduled) → nama tim `''`, skor `'–'`, logo `''`, jam/babak `''`.
- [ ] Implementasi `vmix-reaction.js`:

```js
import { reactionClock } from '../../score/lib/periods.js';
import { toVmixScoreRow } from '../../score/mappers/vmix-score.js';

const slots = [0, 1, 2, 3];

/** One row for the live reaction GT title. Columns are GT field names: layer + ".Text", or + ".Source" for images. */
export function toVmixReactionRow({ match, score }, origin, now) {
  const hosts = match?.hosts ?? [];
  const { period, clock, additionalTime } = reactionClock(score, now);
  const logo = (url) => (url ? new URL(url, origin).href : '');
  return {
    ...Object.fromEntries(slots.flatMap((i) => [
      [`host${i + 1}-name.Text`, hosts[i]?.name.toUpperCase() ?? ''],
      [`host${i + 1}-ig.Text`, hosts[i] ? `@${hosts[i].ig}` : ''],
    ])),
    'home-name.Text': match?.homeName ?? '',
    'away-name.Text': match?.awayName ?? '',
    ...toVmixScoreRow(score),
    'home-logo.Source': logo(match?.homeLogoUrl),
    'away-logo.Source': logo(match?.awayLogoUrl),
    'match-clock.Text': clock,
    'match-additional-time.Text': additionalTime,
    'match-period.Text': period.toUpperCase(),
  };
}
```

- [ ] `src/app/api/reaction/route.js`: `requireReader`, `dynamic = 'force-dynamic'`, `runtime = 'nodejs'`, `const snapshot = await getScore(); const now = Date.now();`. `?format=vmix` → `json([toVmixReactionRow(snapshot, new URL(request.url).origin, now)])`; tanpa parameter → `json({ match: snapshot.match, score: snapshot.score, hosts: snapshot.match?.hosts ?? [], ...reactionClock(snapshot.score, now) })`.
- [ ] Smoke: `curl -s 'http://127.0.0.1:3030/api/reaction?format=vmix'` → satu baris dengan 17 kolom, host hasil Task 6.
- [ ] `npm test` → commit `Serve the live reaction row for vMix`.

### Task 9: Halaman `/reaction`

**Files:** create `src/components/output/use-canvas-scale.js`, `src/modules/reaction/lib/reaction-layout.js`, `src/modules/reaction/components/fit-text.js`, `src/modules/reaction/components/reaction-graphic.js`, `src/app/reaction/page.js`; modify `src/modules/stats/components/stats-graphic.js`.

- [ ] Baca `node_modules/next/dist/docs/01-app/03-api-reference/04-functions/connection.md` dan dokumen font (`grep -rl "next/font/google" node_modules/next/dist/docs/01-app | head`).
- [ ] `use-canvas-scale.js`: pindahkan `useCanvasScale` dari `stats-graphic.js` jadi `export function useCanvasScale({ width, height })` (`'use client'`); `stats-graphic.js` memanggil `useCanvasScale(canvas)`.
- [ ] `reaction-layout.js` (angka dari spec bagian 4; `capTop` adalah perkiraan awal dari metrik font dan dikalibrasi di Task 10):

```js
export const canvas = { width: 3840, height: 2160 };
export const fonts = { nunito: 'var(--font-nunito)', bebas: 'var(--font-bebas)', arial: 'Arial, Helvetica, sans-serif' };
/**
 * Top of capital letters below the top of a `line-height: 1` box, in em. PSD positions are glyph tops,
 * so text sits at `y - capTop * size`.
 */
export const capTop = { nunito: 0.124, bebas: 0.1, arial: 0.13 };
export const hostX = [622, 1487, 2349, 3219];
export const text = {
  hostName: { font: 'nunito', weight: 900, size: 53, y: 1570, maxWidth: 400 },
  hostIg: { font: 'nunito', weight: 500, size: 32, y: 1628, maxWidth: 400 },
  teamName: { font: 'bebas', weight: 400, size: 74, y: 1844, maxWidth: 560, x: { home: 1411, away: 2421 } },
  score: { font: 'bebas', weight: 400, size: 138, y: 1811, maxWidth: 120, x: { home: 1847, away: 1990 } },
  clock: { font: 'nunito', weight: 900, size: 32, y: 1746, maxWidth: 220, x: 1921 },
  period: { font: 'arial', weight: 700, size: 26, y: 1953, maxWidth: 250, x: 1921 },
};
/** Crest boxes, centred; images keep their ratio inside. */
export const logo = { width: 220, height: 270, y: 1842, x: { home: 928, away: 2902 } };
```

- [ ] `fit-text.js` (client): teks satu baris berpusat di `x`, mengecil horizontal bila lebih lebar dari `maxWidth`.

```js
'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { capTop, fonts } from '../lib/reaction-layout';

/** One centred line at a PSD position. Wider than `spec.maxWidth` → squeezed with scaleX (offsetWidth ignores transforms). */
export function FitText({ x, spec, children }) {
  const ref = useRef(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fit = () => {
      const width = ref.current?.offsetWidth ?? 0;
      setScale(width > spec.maxWidth ? spec.maxWidth / width : 1);
    };
    fit();
    // Web fonts change the width once they load.
    document.fonts?.ready.then(fit);
  }, [children, spec.maxWidth]);

  if (!children) return null;
  return (
    <span
      ref={ref}
      className="absolute whitespace-nowrap leading-none text-white"
      style={{
        left: x,
        top: spec.y - capTop[spec.font] * spec.size,
        fontFamily: fonts[spec.font],
        fontWeight: spec.weight,
        fontSize: spec.size,
        // Centre origin keeps the squeezed text centred on x after the -50% shift.
        transform: `translateX(-50%) scaleX(${scale})`,
        transformOrigin: 'center top',
      }}
    >
      {children}
    </span>
  );
}
```

- [ ] `reaction-graphic.js` (client), props `{initial}`:
  - `const { snapshot } = useScore(initial); const { match, score } = snapshot; const scale = useCanvasScale(canvas); const { period, clock, additionalTime } = reactionClock(score, useClockNow(score));`
  - Root: `<div className="fixed inset-0 flex items-center justify-center overflow-hidden">` + `<style>{'html,body{background:transparent!important;color-scheme:normal!important}'}</style>` (root layout memberi `<html>` kelas `bg-background` dan inline `colorScheme: dark`; `!important` dibutuhkan untuk mengalahkan inline style, dan aturan tanpa layer menang atas utilitas Tailwind yang ber-layer).
  - `<main>` 3840×2160, `transform: scale(scale)`, `aria-label` "Live reaction …". Isi: `<img src="/reaction/background.png" alt="" className="absolute inset-0 size-full">`, lalu hanya bila `match`:
    - 4× host: `hostX.map((x, i) => …)`: `FitText` nama (`hosts[i]?.name.toUpperCase()`) dan IG (`hosts[i] && '@' + hosts[i].ig`).
    - Nama tim (`homeName.toUpperCase()`), skor (`score.home ?? '–'`, `tabular-nums` tidak perlu untuk Bebas).
    - Logo: bila `match.homeLogoUrl`, `<img>` absolut dengan `left: x - logo.width/2`, `top: logo.y - logo.height/2`, `width/height` kotak, `object-contain`.
    - Jam: `FitText` berisi `[clock, additionalTime].filter(Boolean).join('  ')` (dua spasi). Babak: `period.toUpperCase()`.
- [ ] `src/app/reaction/page.js`:

```js
import { Bebas_Neue, Nunito_Sans } from 'next/font/google';
import { connection } from 'next/server';
import ReactionGraphic from '../../modules/reaction/components/reaction-graphic';
import { getScore } from '../../modules/score/queries/score-query';

const nunito = Nunito_Sans({ subsets: ['latin'], weight: ['500', '900'], variable: '--font-nunito' });
const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });

export const metadata = { title: 'Live Reaction | Skorina TV' };

export default async function ReactionPage() {
  await connection();
  const initial = await getScore();
  return (
    <div className={`${nunito.variable} ${bebas.variable}`}>
      <ReactionGraphic initial={initial} />
    </div>
  );
}
```

- [ ] `npm test` dan `npm run build` hijau. Buka `http://127.0.0.1:3030/reaction` di browser (dev server): teks host dari Task 6 tampil, tidak ada error console, `getComputedStyle(document.documentElement).backgroundColor === 'rgba(0, 0, 0, 0)'`.
- [ ] Commit `Draw the live reaction overlay`.

### Task 10: Kalibrasi terhadap mockup

**Files:** `src/modules/reaction/lib/reaction-layout.js` (hanya angka). Skrip bantu di scratchpad, bukan di repo.

Data contoh sama dengan mockup `~/Downloads/Template_VMix_Transparant.png`: host NAP `@nanatakgentar`, SALDY `@saldy.soerianata`, EDKUR `@edi.kurnia`, GILBRAN `@gibonrs`; laga Lion City Sailors vs Persib Bandung. Mockup tidak menampilkan skor, jam, dan babak, jadi baris itu hanya dicek terhadap posisi placeholder di PSD (`y` di tabel spec) dan bentuk latar.

- [ ] Siapkan data di file store dev: buat laga Lion City Sailors vs Persib Bandung lewat `/config` (atau `POST /api/config/matches`), jadikan aktif, isi 4 host lewat `PUT …/hosts`. Logo contoh: potong crest dari mockup dengan sharp (`extract` sekitar pusat (928,1842) dan (2902,1842), 230×280) ke scratchpad, lalu `PUT …/logo/home` dan `…/logo/away`.
- [ ] Render dan tumpuk (skrip di scratchpad, dijalankan dari root repo agar `sharp` terbaca dari `node_modules`):

```bash
SCRATCH=<path scratchpad sesi>
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars \
  --window-size=3840,2160 --virtual-time-budget=5000 \
  --screenshot=$SCRATCH/reaction.png http://127.0.0.1:3030/reaction
```

  `$SCRATCH/overlay.mjs` (jalankan `node $SCRATCH/overlay.mjs $SCRATCH` dari root repo):

```js
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { homedir } from 'node:os';

const sharp = createRequire(join(process.cwd(), 'package.json'))('sharp');
const out = process.argv[2];
const mockup = join(homedir(), 'Downloads/Template_VMix_Transparant.png');

// Mockup at 50% opacity over the render: misaligned text shows as a double image.
const { data, info } = await sharp(mockup).resize(3840, 2160).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 3; i < data.length; i += 4) data[i] = 128;
const faded = await sharp(data, { raw: info }).png().toBuffer();
const overlay = await sharp(join(out, 'reaction.png')).composite([{ input: faded }]).png().toBuffer();

const crops = {
  hosts: { left: 300, top: 1500, width: 3240, height: 200 },
  board: { left: 760, top: 1680, width: 2320, height: 320 },
};
for (const [name, region] of Object.entries(crops)) {
  await sharp(overlay).extract(region).toFile(join(out, `overlay-${name}.png`));
}
```

  Lihat crop dengan Read. Teks hasil render dan teks mockup harus berimpit (bayangan ganda kurang dari ±3 px). Geser `capTop` per font (bukan `y` per elemen, kecuali satu elemen memang meleset sendiri) dan ukuran kotak `logo` sampai cocok. Untuk skor/jam/babak, set manual skor 2–1 dan status LIVE di `/` lalu cek posisi teks di dalam kotak latar.
- [ ] Cek juga: nama tim panjang (mis. "Borussia Mönchengladbach") mengecil di dalam 560 px; host 4 kosong → tab ke-4 tanpa teks.
- [ ] Catat angka akhir di catatan HANDOFF. Commit `Line up the reaction overlay with the mockup`.

### Task 11: Kartu "Live reaction" di `/config` dan URL vMix

**Files:** create `src/modules/config/components/reaction-card.jsx`; modify `src/modules/config/components/match-wizard.jsx` (baris ~251), `src/modules/config/components/vmix-card.jsx`.

- [ ] `ReactionCard({ match })`, pola `ArtworkCard`:
  - `GlassCard` + `CardHeading` (ikon `UsersIcon`, judul "Live reaction").
  - State `rows` = 4 baris dari `match.hosts` (sisanya `{name:'', ig:''}`); IG ditampilkan tanpa `@`, input dengan prefix `@` visual atau placeholder `@username`. Label "Host 1" … "Host 4 (opsional)".
  - Tombol **Simpan host** → `useConfigAction((hosts) => sendJson(`/api/config/matches/${match.id}/hosts`, 'PUT', { hosts }))`. Error per field dari `save.error?.fields?.[`hosts.${i}.name`]` tampil di bawah input (`text-destructive text-xs`), `errors.hosts` di bawah tombol. Sukses → teks status "Host tersimpan." sampai baris diubah lagi.
  - Dua slot logo (Home/Away, judul nama tim): kotak gelap `bg-black/40` 1:1 dengan `<img object-contain>` dari `publicMatch(match).homeLogoUrl`, tombol Upload/Ganti (`<input type=file accept="image/png,image/jpeg">`, `PUT …/logo/{side}` dengan body file) dan Hapus (`DELETE`). Keterangan: "PNG atau JPEG, maksimal 1 MB. Latar transparan (PNG) paling rapi."
- [ ] `match-wizard.jsx`: render `<ReactionCard key={match.id} match={match} />` setelah `<ArtworkCard>` (bungkus keduanya dalam fragment); `key` mereset isian saat pindah laga. Teks placeholder laga belum tersimpan menjadi "Simpan pertandingan dulu untuk meng-upload artwork statistik dan mengisi host live reaction."
- [ ] `vmix-card.jsx` `outputs`: tambah `{ label: 'Live reaction (Web Browser 3840×2160 atau 1920×1080)', path: '/reaction' }` dan `{ label: 'Live reaction GT (Data Source JSON)', path: '/api/reaction?format=vmix' }`.
- [ ] Cek di browser (`/config`, tema gelap dan terang): simpan host dengan host 2 kosong → error di bawah input host 2; perbaiki → tersimpan; upload logo PNG → preview muncul; upload background 2,4 MB → pesan "1 MB"; hapus logo. `/reaction` di tab lain ikut berubah dalam ±2 detik.
- [ ] `npm test`, `npm run build` → commit `Edit hosts and team logos in the config page`.

### Task 12: Verifikasi browser lengkap

Tanpa perubahan kode kecuali ada bug (perbaiki dengan TDD dan commit terpisah).

- [ ] `npm run build && PORT=3031 npx next start --hostname 127.0.0.1 --port 3031` (spec: build di port 3031).
- [ ] `/reaction`: (a) laga 4 host dan laga 3 host, (b) nama host panjang 24 karakter mengecil, (c) laga dengan dan tanpa logo, (d) laga MilkLife LIVE (atau set `clockStart` lewat data contoh) → jam berdetik "mm : ss", (e) pindah laga aktif di `/config` → overlay berganti tanpa reload, (f) laga tanpa host → empat tab kosong (keadaan "tanpa laga aktif" tidak bisa dibuat dari UI karena laga aktif tidak bisa dihapus; cabang `match === null` sudah tercakup test `toVmixReactionRow`).
- [ ] Transparansi: `getComputedStyle` untuk `html` dan `body` → `backgroundColor` `rgba(0, 0, 0, 0)` dan `colorScheme` `normal`; screenshot headless Chrome dengan `--default-background-color=00000000` → piksel di tengah kotak kamera host 1 (622, 900) beralpha 0.
- [ ] `/api/reaction` dan `/api/reaction?format=vmix` sesuai spec bagian 5.
- [ ] Catat hasil di HANDOFF (commit `Note the reaction checks in the handoff`).

### Task 13: Docs

**Files:** `README.md`, `docs/superpowers/HANDOFF.md`.

- [ ] README:
  - Bagian `/config`: kartu **Live reaction** (host 1–3 wajib bila diisi, host 4 opsional, IG tanpa `@`, logo PNG/JPEG ≤ 1 MB per sisi).
  - Bagian vMix baru "Live reaction": Browser input `http://127.0.0.1:3030/reaction` (atau URL Vercel) ukuran 3840×2160 atau 1920×1080, kotak kamera transparan, letakkan di atas empat input kamera; data source `/api/reaction?format=vmix` dengan tabel kolom spec bagian 5 (`.Text` untuk teks, `.Source` untuk logo).
  - Tabel akses: tambah `/reaction`, `/api/reaction`, logo ke baris baca publik.
  - Catatan "Di luar cakupan": belum ada PSD GT otomatis untuk template ini.
- [ ] HANDOFF: tabel Fase 3 lengkap, entri Log 10 Des (atau tanggal selesai), "Langkah berikutnya", status di bagian atas. Perbarui memory `live-reaction-project` (fase 3 selesai atau sisa pekerjaan).
- [ ] `npm test` + `npm run build` terakhir → commit `Document the live reaction overlay`.
