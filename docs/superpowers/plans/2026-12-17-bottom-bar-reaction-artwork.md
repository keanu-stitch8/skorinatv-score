# Overlay `/bottom` + artwork live reaction 3/4 host: Implementation Plan

> **For agentic workers:** dikerjakan inline (executing-plans) dengan Codex CLI sebagai pelaksana kode dan Claude sebagai reviewer (lihat memori codex-supervisor). Steps memakai checkbox (`- [ ]`).

**Goal:** Bar bawah jadi overlay sendiri (`/bottom`). `/reaction` jadi artwork 3/4 host yang diupload (global + per laga) dengan nama host di bawah kotak kamera yang dideteksi otomatis.

**Architecture:** Strip PSD diekspor ke `public/bottom/strip.png`. `/bottom` menggambar teks, logo, QR, dan ticker di atasnya, memakai geometri yang dipindah dari `reaction-layout.js` ke `bottom-layout.js`. Artwork reaction disimpan dengan pola yang sudah ada: `site_images` (global) dan `match_artwork` (per laga) dengan kind `reaction-3` / `reaction-4`, plus kolom `meta jsonb` berisi kotak kamera hasil deteksi `sharp`. `/reaction` mem-poll `/api/reaction`, yang mengembalikan artwork terpilih dan `boxes`.

**Tech Stack:** Next 16 (App Router; `params` berupa Promise), React, Drizzle + Postgres/PGlite, file store `.scoreboard/`, `sharp`, `node --test`.

Spec: `docs/superpowers/specs/2026-12-17-bottom-bar-reaction-artwork-design.md`. Baseline: 262 test.

## Peta file

| File | Status | Tanggung jawab |
| --- | --- | --- |
| `public/bottom/strip.png` | baru | Strip PSD 3840×2160 transparan |
| `src/modules/config/lib/reaction-artwork.js` | baru | `reactionSlots`, `findCameraBoxes`, `inspectReactionArtwork` |
| `src/db/schema.js` + `src/db/migrations/0016_*.sql` | ubah/baru | kolom `meta jsonb` |
| `src/modules/config/stores/{postgres,file}-store.js` | ubah | meta, `artworkInfo`, kind reaction |
| `src/modules/config/services/config-service.js` | ubah | simpan/hapus/info/pilih artwork reaction, duplikat |
| `src/modules/config/queries/config-query.js` | ubah | wrapper query |
| `src/modules/config/routes/reaction-artwork-route.js` | baru | handler GET/PUT/DELETE global + per laga |
| `src/app/api/config/reaction-artwork/route.js` | baru | info dua slot (global + `?match=`) |
| `src/app/api/config/reaction-artwork/[slot]/route.js` | baru | gambar global |
| `src/app/api/config/matches/[id]/reaction-artwork/[slot]/route.js` | baru | gambar per laga |
| `src/app/api/reaction/route.js` | ubah | tambah `artwork` |
| `src/modules/reaction/lib/bottom-layout.js` | baru | geometri strip (dipindah dari reaction-layout) |
| `src/modules/reaction/lib/reaction-layout.js` | ubah | tinggal kanvas, font, teks host, `hostSlots` |
| `src/modules/reaction/components/bottom-graphic.js` + `src/app/bottom/page.js` | baru | overlay `/bottom` |
| `src/modules/reaction/components/reaction-graphic.js` + `src/app/reaction/page.js` | ubah | artwork + host saja |
| `src/modules/reaction/components/saweria-qr.js` | baru | hook `useSaweriaUrl` + kartu QR (dari `saweria-graphic.js`) |
| hapus: `public/reaction/background.png`, `src/app/reaction/saweria/page.js`, `src/modules/reaction/components/saweria-graphic.js` | | |
| `src/modules/config/components/reaction-artwork-card.jsx` | baru | slot upload (global/per laga) |
| `global-settings.jsx`, `reaction-card.jsx`, `vmix-card.jsx`, `saweria-card.jsx`, `sidebar.jsx`, `score-controller.jsx` | ubah | UI + grup Streaming |

---

### Task 1: Ekspor strip PSD

**Files:** Create `public/bottom/strip.png`

- [ ] **Step 1:** Jalankan dari repo (skrip sementara di root karena `ag-psd`/`sharp` ada di `node_modules` repo, lalu hapus):

```bash
cat > .strip.mjs <<'EOF'
import { readPsd, initializeCanvas } from 'ag-psd';
import fs from 'node:fs';
import sharp from 'sharp';
initializeCanvas(() => { throw new Error('no canvas'); }, (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }));
const psd = readPsd(fs.readFileSync(process.env.HOME + '/Downloads/Bottom Scoring Template_VMix.psd'), { useImageData: true });
const layer = psd.children.find((l) => l.name === 'Group 10');
const { width, height, data } = layer.imageData;
const img = await sharp(Buffer.from(data.buffer), { raw: { width, height, channels: 4 } }).png().toBuffer();
// Layer sits at (-20, 1698) and is 3892×486; crop to the canvas.
const part = await sharp(img).extract({ left: 20, top: 0, width: 3840, height: 2160 - 1698 }).toBuffer();
fs.mkdirSync('public/bottom', { recursive: true });
await sharp({ create: { width: 3840, height: 2160, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite([{ input: part, left: 0, top: 1698 }]).png({ compressionLevel: 9 }).toFile('public/bottom/strip.png');
EOF
node .strip.mjs && rm .strip.mjs && node -e "require('sharp')('public/bottom/strip.png').metadata().then(m=>console.log(m.width,m.height,m.hasAlpha))"
```
Expected: `3840 2160 true`. Pemeriksaan: piksel (1500, 2100) merah opak, (1500, 1000) alpha 0.

- [ ] **Step 2:** Commit `public/bottom/strip.png` ("Add the bottom strip from the designer's PSD").

### Task 2: Deteksi kotak kamera

**Files:** Create `src/modules/config/lib/reaction-artwork.js`, `test/reaction-artwork.test.js`; Modify `package.json` (tambah `"sharp": "^0.35.5"` di `dependencies`, lalu `npm install`).

Kontrak:

```js
export const reactionSlots = ['3', '4'];
export const reactionKind = (slot) => `reaction-${slot}`;
/** Canvas of /reaction; boxes are returned in these pixels. */
export const reactionCanvas = { width: 3840, height: 2160 };

/**
 * Transparent camera holes in an alpha mask: 4-connected regions with alpha <= 8 that touch no edge and cover
 * at least 1% of the image, sorted left to right, in mask pixels.
 * @param {Uint8Array} alpha one byte per pixel, row-major
 * @returns {{x: number, y: number, width: number, height: number}[]}
 */
export function findCameraBoxes(alpha, width, height) { /* iterative flood fill (stack), no recursion */ }

/**
 * @param {Uint8Array} bytes
 * @param {'3' | '4'} slot
 * @returns {Promise<{contentType: 'image/png', width: number, height: number, boxes: object[]} | {error: string}>}
 */
export async function inspectReactionArtwork(bytes, slot) {}
```

Aturan `inspectReactionArtwork`:
1. `readImage` dari `artwork.js` (ekspor fungsi itu: ubah `function readImage` jadi `export function readImage`) dengan `{ kind: 'artwork', maxBytes: maxArtworkBytes }`.
2. Bukan PNG → `{ error: 'Gunakan PNG dengan kotak kamera transparan.' }`.
3. Rasio 16:9 dengan toleransi 0,01 (sama dengan `inspectArtwork`), ukuran minimal 1920×1080, jika tidak → `{ error: 'Ukuran W×H. Gunakan PNG 16:9 minimal 1920×1080, misalnya 1920×1080.' }`.
4. `sharp(bytes).resize(960, 540, { fit: 'fill' }).ensureAlpha().extractChannel(3).raw().toBuffer()` → mask, `findCameraBoxes(mask, 960, 540)`.
5. Kalikan setiap kotak dengan 4 (960 → 3840) dan bulatkan.
6. Jumlah ≠ slot → `{ error: \`Ditemukan ${n} kotak kamera transparan, artwork ${slot} host butuh ${slot}.\` }`.
7. Gambar rusak (sharp melempar) → `{ error: 'Tidak bisa membaca gambar.' }`.

- [ ] **Step 1: Tulis test gagal** `test/reaction-artwork.test.js`. Helper membuat PNG lewat sharp: latar merah opak 1920×1080 dengan lubang transparan (composite `create` + `blend: 'dest-out'`).

```js
import assert from 'node:assert/strict';
import { test } from 'node:test';
import sharp from 'sharp';
import { findCameraBoxes, inspectReactionArtwork } from '../src/modules/config/lib/reaction-artwork.js';

async function artwork(holes, { width = 1920, height = 1080, format = 'png' } = {}) {
  const hole = (h) => ({ input: { create: { width: h.width, height: h.height, channels: 4, background: '#000' } }, left: h.x, top: h.y, blend: 'dest-out' });
  const image = sharp({ create: { width, height, channels: 4, background: '#b00' } }).composite(holes.map(hole));
  return new Uint8Array(await (format === 'png' ? image.png() : image.jpeg()).toBuffer());
}
const row = (n) => Array.from({ length: n }, (_, i) => ({ x: 120 + i * 440, y: 170, width: 380, height: 600 }));

test('finds four holes left to right in canvas pixels', async () => {
  const result = await inspectReactionArtwork(await artwork(row(4)), '4');
  assert.equal(result.boxes.length, 4);
  assert.ok(result.boxes[0].x < result.boxes[1].x);
  // 1920 → 3840 doubles the PSD pixels; the 960 mask makes them accurate to ±4 px.
  assert.ok(Math.abs(result.boxes[0].x - 240) <= 4 && Math.abs(result.boxes[0].width - 760) <= 8);
  assert.ok(Math.abs(result.boxes[0].y - 340) <= 4 && Math.abs(result.boxes[0].height - 1200) <= 8);
});

test('rejects a count that does not match the slot', async () => {
  const result = await inspectReactionArtwork(await artwork(row(2)), '3');
  assert.equal(result.error, 'Ditemukan 2 kotak kamera transparan, artwork 3 host butuh 3.');
});

test('ignores transparency touching an edge and tiny specks', async () => {
  const holes = [...row(3), { x: 0, y: 900, width: 1920, height: 180 }, { x: 1800, y: 20, width: 30, height: 30 }];
  assert.equal((await inspectReactionArtwork(await artwork(holes), '3')).boxes.length, 3);
});

test('rejects JPEG, wrong ratio and small images', async () => {
  assert.match((await inspectReactionArtwork(await artwork(row(3), { format: 'jpeg' }), '3')).error, /PNG/);
  assert.match((await inspectReactionArtwork(await artwork(row(3), { width: 1920, height: 1440 }), '3')).error, /16:9/);
  assert.match((await inspectReactionArtwork(await artwork([], { width: 1280, height: 720 }), '3')).error, /minimal 1920×1080/);
});

test('findCameraBoxes on a hand-made mask', () => {
  const w = 20, h = 10, alpha = new Uint8Array(w * h).fill(255);
  for (let y = 2; y < 8; y++) for (let x = 3; x < 9; x++) alpha[y * w + x] = 0;
  assert.deepEqual(findCameraBoxes(alpha, w, h), [{ x: 3, y: 2, width: 6, height: 6 }]);
});
```

- [ ] **Step 2:** `npm test -- test/reaction-artwork.test.js` → FAIL (modul tidak ada).
- [ ] **Step 3:** Implementasi sesuai kontrak di atas.
- [ ] **Step 4:** `npm test -- test/reaction-artwork.test.js` → PASS; `npm test` → semua lolos.
- [ ] **Step 5:** Commit ("Detect camera holes in uploaded reaction artwork").

### Task 3: Kolom `meta` + migrasi 0016

**Files:** Modify `src/db/schema.js`; Create `src/db/migrations/0016_*.sql` (via `npm run db:generate`).

- [ ] **Step 1:** Di `matchArtwork` dan `siteImages` tambahkan `meta: jsonb()` (nullable) dengan komentar `/** Reaction artwork: { boxes: [{x, y, width, height}] } in 3840×2160 pixels. */`. Perbarui komentar `kind` jadi `stats | score | lineup | reaction-3 | reaction-4`.
- [ ] **Step 2:** `npm run db:generate` → satu file `0016_*.sql` berisi dua `ALTER TABLE … ADD COLUMN "meta" jsonb;`. Jangan diedit manual.
- [ ] **Step 3:** `npm test -- test/migration.test.js` → PASS. Commit ("Add a meta column for reaction artwork boxes").

### Task 4: Store, meta, dan kind reaction

**Files:** Modify `postgres-store.js`, `file-store.js`; Test `test/config-store.test.js` (pola test di file itu dijalankan untuk kedua store).

Perubahan (kedua store harus berperilaku sama):
- `saveArtwork(id, art, kind)`: simpan `art.meta ?? null`.
- `artwork(id, kind)`: kembalikan juga `meta`.
- Baru `artworkInfo(id, kind)` → `{ updatedAt, meta } | null` tanpa membaca bytes (Postgres: select `updatedAt`, `meta`; file: dari record).
- `saveSiteImage(key, { content, contentType, meta })`: simpan meta (Postgres kolom `meta`; file `data.images[key].meta`). `siteImageInfo` dan `siteImage` mengembalikan `meta` (null bila tidak ada).
- File store: `artworkFields` ditambah `'reaction-3': { type: 'reaction3ArtworkType', updatedAt: 'reaction3ArtworkUpdatedAt', meta: 'reaction3ArtworkMeta', suffix: '-reaction-3' }` dan `'reaction-4'` serupa. Untuk kind lama, meta disimpan bila field `meta` ada (kind lama tidak punya field itu, jadi meta diabaikan). Field ini **tidak** masuk `publicFields`; `remove()` sudah mengiterasi `artworkFields`.
- Postgres: kind reaction **tidak** ditambahkan ke join `columns`/`toMatch` (record laga tetap sama).

- [ ] **Step 1: Test gagal** (di dalam blok yang dijalankan untuk kedua store):

```js
test('reaction artwork keeps its boxes', async () => {
  const match = await store.create(sampleInput());
  const boxes = [{ x: 240, y: 340, width: 760, height: 1200 }];
  await store.saveArtwork(match.id, { content: new Uint8Array([1, 2]), contentType: 'image/png', width: 1920, height: 1080, meta: { boxes } }, 'reaction-3');
  assert.deepEqual((await store.artworkInfo(match.id, 'reaction-3')).meta, { boxes });
  assert.deepEqual((await store.artwork(match.id, 'reaction-3')).meta, { boxes });
  assert.equal(await store.artworkInfo(match.id, 'reaction-4'), null);
  assert.equal((await store.get(match.id)).reaction3ArtworkUpdatedAt, undefined);
  await store.removeArtwork(match.id, 'reaction-3');
  assert.equal(await store.artworkInfo(match.id, 'reaction-3'), null);
});

test('site images keep meta', async () => {
  await store.saveSiteImage('reaction-4', { content: new Uint8Array([1]), contentType: 'image/png', meta: { boxes: [] } });
  assert.deepEqual((await store.siteImageInfo('reaction-4')).meta, { boxes: [] });
  await store.saveSiteImage('saweria', { content: new Uint8Array([1]), contentType: 'image/png' });
  assert.equal((await store.siteImageInfo('saweria')).meta, null);
});
```
Sesuaikan nama helper (`sampleInput`, variabel `store`) dengan yang sudah ada di `test/config-store.test.js`.

- [ ] **Step 2:** Jalankan → FAIL. **Step 3:** Implementasi. **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Naikkan kunci store `skorina-tv.config-store.v4` → `v5` di `config-query.js` (dev server memegang store lama). Commit ("Store reaction artwork with its camera boxes").

### Task 5: Service + query artwork reaction

**Files:** Modify `config-service.js`, `config-query.js`; Test `test/config-service.test.js`.

Tambahkan ke `config-service.js`:

```js
import { inspectReactionArtwork, reactionKind, reactionSlots } from '../lib/reaction-artwork.js';

/** @typedef {{url: string, updatedAt: string, boxes: object[]}} ReactionArtworkInfo */

const globalUrl = (slot, updatedAt) => `/api/config/reaction-artwork/${slot}?v=${Date.parse(updatedAt)}`;
const matchUrl = (id, slot, updatedAt) => `/api/config/matches/${id}/reaction-artwork/${slot}?v=${Date.parse(updatedAt)}`;
const toInfo = (url, info) => (info ? { url, updatedAt: info.updatedAt, boxes: info.meta?.boxes ?? [] } : null);

/** Global (matchId null) or per-match upload. null for an unknown slot or match. */
export async function saveReactionArtwork(store, matchId, slot, bytes) {
  if (!reactionSlots.includes(slot)) return null;
  const image = await inspectReactionArtwork(bytes, slot);
  if (image.error) return { error: image.error };
  const { boxes, ...art } = image;
  if (matchId === null) {
    await store.saveSiteImage(reactionKind(slot), { content: bytes, contentType: art.contentType, meta: { boxes } });
  } else if (!(await store.saveArtwork(matchId, { content: bytes, ...art, meta: { boxes } }, reactionKind(slot)))) {
    return null;
  }
  return reactionArtworkInfo(store, matchId);
}

export async function removeReactionArtwork(store, matchId, slot) {
  if (!reactionSlots.includes(slot)) return null;
  if (matchId === null) await store.removeSiteImage(reactionKind(slot));
  else if (!(await store.removeArtwork(matchId, reactionKind(slot)))) return null;
  return reactionArtworkInfo(store, matchId);
}

/** Both slots: `{global: {3, 4}, match?: {3, 4}}`, each ReactionArtworkInfo or null. */
export async function reactionArtworkInfo(store, matchId = null) {
  const slots = async (read) => Object.fromEntries(await Promise.all(reactionSlots.map(async (slot) => [slot, await read(slot)])));
  const result = {
    global: await slots(async (slot) => {
      const info = await store.siteImageInfo(reactionKind(slot));
      return toInfo(info && globalUrl(slot, info.updatedAt), info);
    }),
  };
  if (matchId) {
    result.match = await slots(async (slot) => {
      const info = await store.artworkInfo(matchId, reactionKind(slot));
      return toInfo(info && matchUrl(matchId, slot, info.updatedAt), info);
    });
  }
  return result;
}

/** Artwork for /reaction: slot from the host count, the match's own upload first, then the global one. */
export async function pickReactionArtwork(store, match) {
  const slot = String(match?.hosts?.length ?? 0);
  if (!reactionSlots.includes(slot)) return null;
  const info = await reactionArtworkInfo(store, match.id);
  return info.match[slot] ?? info.global[slot];
}

/** Image bytes for the public GET routes. */
export const reactionArtworkImage = (store, matchId, slot) => (!reactionSlots.includes(slot) ? null
  : matchId === null ? store.siteImage(reactionKind(slot)) : store.artwork(matchId, reactionKind(slot)));
```

`duplicateWith`: bila `copy.artwork`, salin juga `reaction-3` dan `reaction-4`. Baca `store.artwork(id, kind)` (sudah membawa `meta`), simpan dengan `{ content, contentType, width, height, meta }`. Lebar/tinggi diambil dari `readImage` (ukuran PNG), tanpa menjalankan deteksi ulang. Perbarui komentar JSDoc "`artwork` (all three)" jadi "all five".

`config-query.js`: ekspor `saveReactionArtwork(matchId, slot, bytes)`, `removeReactionArtwork(matchId, slot)`, `reactionArtworkInfo(matchId)`, `pickReactionArtwork(match)`, `reactionArtworkImage(matchId, slot)`. Gunakan `changing(...)` untuk save/remove.

- [ ] **Step 1: Test gagal** di `test/config-service.test.js`, dengan PNG dari helper sama seperti Task 2 (pindahkan helper `artwork()` + `row()` ke `test/helpers/reaction-png.js` dan impor di kedua test):
  - simpan global 3 → `reactionArtworkInfo(store).global['3'].boxes.length === 3`, `url` diawali `/api/config/reaction-artwork/3?v=`;
  - `pickReactionArtwork` untuk laga 3 host tanpa artwork laga → global 3; setelah upload laga → URL laga; laga 4 host tanpa artwork 4 → null; laga 0 host → null;
  - upload 2 kotak ke slot 3 → `{ error: 'Ditemukan 2 …' }`; slot `'5'` → null; laga tak dikenal → null;
  - `duplicateWith(…, { artwork: true })` menyalin `reaction-3` beserta boxes; `{ artwork: false }` tidak.
- [ ] **Step 2:** FAIL. **Step 3:** Implementasi. **Step 4:** `npm test` → PASS. **Step 5:** Commit ("Pick reaction artwork per match with a global fallback").

### Task 6: API

**Files:** Create `src/modules/config/routes/reaction-artwork-route.js`, tiga route di peta file; Modify `src/app/api/reaction/route.js`, `src/modules/reaction/mappers/vmix-reaction.js` (tidak berubah kolom). Setiap route: `export const dynamic = 'force-dynamic'; export const runtime = 'nodejs';`.

`reactionArtworkRoute(scope)` dengan `scope` `'global'` atau `'match'` (`params` Promise berisi `slot` dan, untuk match, `id`):
- `GET` (`requireReader`): `reactionArtworkImage` → 404 `{ error: 'Artwork tidak ada.' }` atau `Response` gambar. Cache `public, max-age=31536000, immutable` hanya bila `?v=` sama dengan `Date.parse(updatedAt)` (pola `/api/config/saweria`); selain itu `no-store`.
- `PUT` (`requireOperator(request, { write: true })`): 413 bila `content-length` atau panjang bytes > `maxArtworkBytes` (`'File lebih dari 4 MB.'`). Hasil null → 404 `'Pertandingan tidak ditemukan.'` (match) / `'Slot tidak dikenal.'`; `error` → 400; selain itu 200 dengan info dua slot.
- `DELETE` (operator write): null → 404, selain itu 200 dengan info.

`GET /api/config/reaction-artwork` (`requireOperator` tanpa write): `reactionArtworkInfo(searchParams.get('match'))`.

`/api/reaction` (JSON biasa, bukan `format=vmix`): tambah `artwork: await pickReactionArtwork(snapshot.match)`. `pickReactionArtwork` menerima `publicMatch` (ada `id` dan `hosts`). Jangan memuat bytes.

- [ ] **Step 1:** Implementasi. **Step 2:** Smoke test oleh Claude (Task 10). **Step 3:** `npm test` → PASS. Commit ("Serve reaction artwork for the global and per-match slots").

### Task 7: `bottom-layout.js` + `/bottom`

**Files:** Create `src/modules/reaction/lib/bottom-layout.js`, `src/modules/reaction/components/bottom-graphic.js`, `src/modules/reaction/components/saweria-qr.js`, `src/app/bottom/page.js`; Modify `reaction-layout.js`, `donation-ticker.js`, `fit-text.js` (impor).

- `bottom-layout.js`: **pindahkan** (bukan salin) dari `reaction-layout.js`: `text.teamName`, `text.score`, `text.clock`, `text.period`, `bebasCap`, `teamNameBox`, `barHalfSpan`, `logo`, `saweria`, `donations`. Ekspor `text` sendiri berisi teamName/score/clock/period. `clock` dan `period` diganti font Prompt: `fonts.prompt = 'var(--font-prompt)'`, `capTop.prompt` (mulai 0.2, dikalibrasi Claude di Task 10), `clock: { font: 'prompt', weight: 400, size: 32, y: 1746, maxWidth: 260, x: 1921 }`, `period: { font: 'prompt', weight: 400, size: 32, y: 1951, maxWidth: 250, x: 1921 }`. `canvas`, `fonts`, `capTop` tetap di `reaction-layout.js` dan diimpor `bottom-layout.js`.
- `saweria-qr.js` (`'use client'`): `useSaweriaUrl(initialUrl)` berisi logika polling 15 dtk dari `saweria-graphic.js`, dan `SaweriaQr({ url })` berisi kartu putih di `saweria.card`. Mengembalikan null bila `url` kosong.
- `bottom-graphic.js` (`'use client'`): props `{ initial, initialDonationFeed, initialSaweria }`. Kerangka sama dengan `reaction-graphic.js` sekarang (`transparentPage`, `useCanvasScale(canvas)`, `useScore`, `reactionClock`), dengan lapisan: `<img src="/bottom/strip.png">`, lalu bila `match` ada: Crest ×2, `TeamName` ×2 (pindahkan komponen `TeamName` dari reaction-graphic), skor ×2, jam, babak. Lalu `SaweriaQr` dan `DonationTicker`. `aria-label` `Bar bawah …`.
- `src/app/bottom/page.js`: seperti `src/app/reaction/page.js` sekarang ditambah `Prompt({ subsets: ['latin'], weight: '400', variable: '--font-prompt' })` dan `saweriaInfo()`, dengan `metadata.title` `'Bar bawah | Skorina TV'`.

- [ ] **Step 1:** Implementasi. **Step 2:** `npm test` → PASS (`team-names.test.js` mungkin mengimpor `teamNameBox` dari reaction-layout; ubah impornya ke bottom-layout). **Step 3:** Commit ("Add the /bottom overlay with score, Saweria QR and donations").

### Task 8: `/reaction` baru

**Files:** Modify `reaction-graphic.js`, `src/app/reaction/page.js`, `reaction-layout.js`; Delete `public/reaction/background.png`, `src/app/reaction/saweria/page.js`, `saweria-graphic.js`; Test `test/reaction-layout.test.js` (baru).

`reaction-layout.js` menyisakan `canvas`, `fonts`, `capTop`, `text.hostName`, `text.hostIg` (tanpa `x`), ditambah:

```js
/** Name sits this far below a camera box, IG this far below the name (from the original artwork: box bottom 1537, name 1571, IG 1632). */
const nameGap = 34;
const igGap = 61;

/**
 * Where each host's name and IG go: centred under the i-th camera box, as wide as about half the box (400 px max).
 * @param {{x: number, y: number, width: number, height: number}[]} boxes
 */
export function hostSlots(boxes) {
  return boxes.map((box) => {
    const bottom = box.y + box.height;
    const maxWidth = Math.min(400, Math.round(box.width * 0.53));
    return { x: box.x + box.width / 2, name: { y: bottom + nameGap, maxWidth }, ig: { y: bottom + nameGap + igGap, maxWidth } };
  });
}
```
Hapus `hostX`.

Test `hostSlots([{ x: 239, y: 343, width: 761, height: 1194 }])` → `[{ x: 619.5, name: { y: 1571, maxWidth: 400 }, ig: { y: 1632, maxWidth: 400 } }]`; kotak lebar 500 → `maxWidth` 265.

`reaction-graphic.js` (`'use client'`): props `{ initial }`, yaitu payload `/api/reaction` (`{ match, hosts, artwork }`). Poll `/api/reaction` tiap 5 dtk dengan pola abort + `polling` flag seperti `useSaweriaUrl`, dan pertahankan data terakhir saat gagal. Render `transparentPage`. Bila `artwork` ada: `<img src={artwork.url} className="absolute inset-0 size-full">` dan untuk tiap `hostSlots(artwork.boxes)[i]` tampilkan `FitText` nama (`{ ...text.hostName, ...slot.name }`, x `slot.x`) dan IG. Tanpa artwork: kosong. Hapus impor skor, logo, ticker.

`src/app/reaction/page.js`: ambil data awal lewat fungsi bersama yang juga dipakai `/api/reaction`. Pindahkan isi JSON route ke `src/modules/reaction/queries/reaction-query.js` → `getReaction(now)` mengembalikan `{ match, score, hosts, artwork, ...reactionClock }`. Hanya Nunito yang dimuat.

- [ ] **Step 1:** Test `hostSlots` gagal → implementasi → PASS. **Step 2:** Sisanya. **Step 3:** `grep -rn "background.png\|reaction/saweria\|saweria-graphic\|hostX" src test` hanya menyisakan `/api/reaction/saweria`. `npm test` → PASS. Commit ("Make /reaction the uploaded host artwork only").

### Task 9: UI

**Files:** Create `src/modules/config/components/reaction-artwork-card.jsx`; Modify `global-settings.jsx`, `reaction-card.jsx`, `saweria-card.jsx`, `vmix-card.jsx`, `sidebar.jsx`, `score-controller.jsx`, `README.md`.

- `ReactionArtworkCard({ matchId, hostCount })` (`'use client'`, TanStack Query seperti `polling-card.jsx`; upload seperti `artwork-card.jsx`, yaitu `fetch(PUT, body: file)`):
  - Data `['reaction-artwork', matchId ?? 'global']` dari `GET /api/config/reaction-artwork[?match=id]`.
  - Global (`matchId` kosong): `SettingsCard` "Artwork live reaction", dua slot berdampingan, "3 host" dan "4 host".
  - Per laga: hanya slot `hostCount` (3 atau 4); `hostCount` 0 → tidak dirender. Judul "Artwork khusus laga ini".
  - Tiap slot: thumbnail 16:9 dengan kotak terdeteksi digambar sebagai garis tepi `--cool` bernomor 1–n (posisi dalam % dari 3840×2160), tombol Upload/Ganti dan Hapus (`ConfirmButton`), dan error 400 di bawah slot.
  - Slot per laga yang kosong: "Memakai artwork global" + thumbnail global, atau peringatan `--warn` "Belum ada artwork {n} host. /reaction kosong." bila global juga kosong.
  - Teks bantu: "PNG 16:9 (1920×1080), maks 4 MB. Kotak kamera harus transparan dan tidak menyentuh tepi."
- `global-settings.jsx` tab Umum: tambah kartu global (setelah Saweria).
- `reaction-card.jsx`: tambah kartu per laga di bawah pemilih host, dengan `hostCount` dari pilihan tersimpan.
- `saweria-card.jsx`: tautan dan teks `/reaction/saweria` → `/bottom` ("QR baru langsung tampil di tab SAWERIA pada /bottom").
- `vmix-card.jsx`: grup dibungkus satu bagian berjudul **Streaming** dengan subjudul "1920×1080 · vMix". Grup Live reaction jadi: `Kamera host` `/reaction`, `Bar bawah` `/bottom`, `Live reaction GT`. Hapus `QR Saweria`. Tambah catatan "Tumpuk /bottom di atas /reaction untuk tampilan gabungan."
- `sidebar.jsx`: tambah `{ key: 'bottom', href: '/bottom', label: 'Bar bawah (tab baru)', icon: PanelBottomIcon, external: true }` setelah reaction. Label reaction jadi `'Kamera host live reaction (tab baru)'`.
- `score-controller.jsx` `outputs`: setelah Live reaction tambah `['Bar bawah', '/bottom']`.
- README: bagian "Overlay live reaction" diperbarui (`/reaction` + `/bottom`, cara menumpuk, upload artwork 3/4 host, syarat PNG), hapus `/reaction/saweria`.

- [ ] **Step 1:** Implementasi. **Step 2:** `npm test` → PASS. Commit ("Add reaction artwork upload and a Streaming group of outputs").

### Task 10: Verifikasi (Claude)

- [ ] `npm run build` OK.
- [ ] `next start --port 3033` dari `<scratchpad>/run3033` dengan `.scoreboard` salinan, laga aktif Persib vs JDT. Tes API:
  - PUT global 3 tanpa sesi → 401.
  - PUT PNG 2 kotak → 400.
  - PUT valid → 200 dengan 3 boxes.
  - GET gambar → 200.
  - DELETE → info null.
  - Per laga: upload lalu `/api/reaction` `artwork.url` per laga.
- [ ] Headless Chrome 3840×2160 transparan:
  - `/bottom` dibandingkan dengan `composite.png` PSD. Kalibrasi `capTop.prompt`/y jam dan babak sampai selisih ≤ 3 px.
  - `/reaction` dengan artwork uji 3 dan 4 host. Nama berada di tengah bawah kotak.
  - Tumpukan `/reaction` + `/bottom`.
- [ ] UI `/config` (global) dan `/matches/[id]` tab Live reaction, tema terang dan gelap.
- [ ] Perbarui HANDOFF (Log, Langkah berikutnya, peta kode), lalu commit. Deploy hanya dengan izin user. Di produksi, migrasi 0016 jalan saat build.
