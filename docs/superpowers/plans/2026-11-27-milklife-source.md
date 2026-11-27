# Fase 2: sumber per laga, form 3 langkah, URL ramah — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development atau superpowers:executing-plans. Checkbox `- [ ]` untuk tracking.
> Plan ramping atas permintaan user: tiap task memuat file, antarmuka, kasus test, dan perintah. Kode lengkap hanya untuk bagian yang rawan salah. Detail perilaku ada di spec.

**Spec:** `docs/superpowers/specs/2026-11-27-milklife-source-design.md` (baca dulu).
**Goal:** Skor dari SportAPI/ESPN/MilkLife/manual, statistik dari ESPN/MilkLife dengan katalog layer vMix, form `/config` 3 langkah, URL ramah, noindex.
**Tech:** Next 16 (baca `node_modules/next/dist/docs/` sebelum menyentuh route; `params`/`searchParams` berupa Promise), React 19, Drizzle + PGlite di test, `node --test`.

**Aturan umum tiap task:** TDD (test gagal → implementasi → test lulus), `npm test` hijau, commit dengan `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, update tabel status di `docs/superpowers/HANDOFF.md` dan commit bersama. Test satu file: `npm test -- test/<file>.test.js`. Teks UI bahasa Indonesia, kode/komentar bahasa Inggris. Prioritas tenggat 29 Nov: Task 1–10 dulu.

---

### Task 1: Migrasi 0005 + kolom sumber

**Files:** `src/db/schema.js` (tabel `matches`), `src/db/migrations/0005_*.sql` (generate), `src/modules/config/stores/postgres-store.js` (mapping baris), `src/modules/config/stores/file-store.js` (daftar field baris 8), `test/migration.test.js`.

- [ ] Test: laga Persib hasil migrasi 0002 punya `score_source='sportapi'`, `stats_source='espn'`; laga baru tanpa ID → `score_source='manual'`, `stats_source` null.
- [ ] Schema `matches`: `milklifeMatchId: text()`, `milklifeLabel: text()`, `scoreSource: text().notNull().default('manual')`, `statsSource: text()`.
- [ ] `npx drizzle-kit generate --name match_sources < /dev/null`, lalu tambahkan backfill di akhir SQL:
```sql
--> statement-breakpoint
UPDATE "matches" SET "score_source" = 'sportapi' WHERE "sportapi_fixture_id" IS NOT NULL;--> statement-breakpoint
UPDATE "matches" SET "stats_source" = 'espn' WHERE "espn_event_id" IS NOT NULL;
```
- [ ] Stores membaca/menulis 4 field baru. File store: laga lama tanpa `scoreSource` dibaca dengan aturan backfill yang sama. `seedMatch` di `config/lib/match.js` mendapat `scoreSource: 'sportapi'`, `statsSource: 'espn'`, `milklifeMatchId: null`, `milklifeLabel: null`.
- [ ] `npm test` → commit `Add score and stats sources to matches`.

### Task 2: Validasi dan `publicMatch`

**Files:** `src/modules/config/lib/match.js`, `test/config-match.test.js`.

- [ ] Test `parseMatchInput`: `scoreSource` tidak dikenal → error `scoreSource`; `scoreSource:'espn'` tanpa `espnEventId` → "Pilih laga ESPN untuk sumber skor."; `statsSource:'milklife'` tanpa ID → "Pilih laga MilkLife untuk sumber statistik."; `milklifeMatchId` bukan UUID → "ID laga MilkLife harus UUID."; ID penyedia yang tidak dipakai jadi null (mis. `sportapiFixtureId` terisi tapi skor ESPN + statistik kosong → `sportapiFixtureId: null`, labelnya null); `statsSource:''` → null.
- [ ] Test `publicMatch`: memuat `scoreSource`, `statsSource`, `sportapi` (= scoreSource sportapi), `espn` (= statsSource espn), `milklife` (= salah satu sumber milklife).
- [ ] Implementasi: konstanta `scoreSources = ['manual','sportapi','espn','milklife']`, `statsSources = ['espn','milklife']`, `idField = {sportapi:'sportapiFixtureId', espn:'espnEventId', milklife:'milklifeMatchId'}`; UUID regex `/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i`.
- [ ] Commit `Validate score and stats sources`.

### Task 3: Adapter skor ESPN

**Files:** create `src/modules/score/mappers/espn-match.js`; fixture `test/fixtures/espn-summary-persib-ft.json` (ambil: `curl -s "https://site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=401912753"`); test `test/score-espn.test.js`.

- [ ] Test `mapEspnMatch(summary, eventId)` → `{id, home, away, status, minute, homeTeam, awayTeam}` atau null bila `header.id` ≠ eventId. Persib FT → `{home:3, away:1, status:'FT', homeTeam:'Persib Bandung', ...}`. Variasi status dengan mengubah salinan fixture (lihat potongan di bawah); untuk `STATUS_FINAL_PEN`, `home/away` tetap skor laga dan status `PENS`. `minute` = `status.displayClock` tanpa `'` (mis. `"67'"` → `"67"`, `"45'+2'"` → `"45+2"`) saat LIVE, selain itu null.
```js
// state/name → period
if (name === 'STATUS_HALFTIME') return 'HT';
if (['STATUS_POSTPONED', 'STATUS_CANCELED', 'STATUS_ABANDONED'].includes(name)) return 'Cancelled';
if (name === 'STATUS_FINAL_PEN') return 'PENS';
if (name === 'STATUS_FINAL_AET') return 'AET';
return { pre: 'Scheduled', in: 'LIVE', post: 'FT' }[state] ?? null;
```
- [ ] Commit `Map ESPN summaries to live scores`.

### Task 4: Adapter skor MilkLife

**Files:** create `src/modules/score/api/milklife.js`, `src/modules/score/mappers/milklife-match.js`; fixture `test/fixtures/milklife-match-indonesia-bhutan.json` (`curl -s https://milklifesoccer.com/competition/api/vpertandingan/4bbc36d4-78ac-4e26-9638-b2d87c5cb625`); test `test/score-milklife.test.js`.

- [ ] API: `fetchMilklifeMatch(id)` → `fetch('https://milklifesoccer.com/competition/api/vpertandingan/'+encodeURIComponent(id), {cache:'no-store', signal: AbortSignal.timeout(4500)})`. `import 'server-only'`.
- [ ] Test `mapMilklifeMatch(payload, id)`: envelope `status!=='success'` atau `data.uid`≠id → null; status `0`→Scheduled, `5`→LIVE, `5`+`isBreak:1`→HT, `6`→FT, `6` dengan `team1_penalty_score`/`team2_penalty_score` > 0 → PENS, lainnya → `previous?.status ?? 'Scheduled'`; `minute` null; `homeTeam`/`awayTeam` title-case dari `team1_player`/`team2_player`.
- [ ] Ekspor juga `titleCase(name)` (dipakai Task 9).
- [ ] Commit `Map MilkLife matches to live scores`.

### Task 5: `score-service` multi-sumber

**Files:** `src/modules/score/services/score-service.js`, `src/modules/score/types/scoreboard.js`, `src/modules/score/stores/*.js` (nama kolom `fixtureId` tetap, isinya `source:id`), `test/score.test.js`, `test/store.test.js`.

- [ ] Test: `scoreSource(match)` → `{kind:'espn', id:'401912753'}` / `null` untuk manual; laga manual tidak memanggil fetch; `pollFixture` laga ESPN dengan fetch mock fixture Persib → `live.status 'FT'`, `finished true`, `nextCheckAt` ≈ now+30 dtk; laga MilkLife LIVE → interval 5 dtk; HTTP 500 ESPN → error "ESPN mengembalikan HTTP 500."; network error MilkLife → "MilkLife belum bisa dihubungi. Skor terakhir tetap tampil."; laga ESPN tanpa `SPORTAPI_KEY` tetap `canAuto`; snapshot memuat `source`.
- [ ] Implementasi: ganti `fixtureOf` dengan `sourceKey(match)` = `` `${kind}:${id}` `` (dipakai `claimPoll`, `currentLive`, `effectiveMode`); `pollFixture` → `pollers[kind](poll, id, previous)`; `pollSportApi` = isi lama; `pollEspn` pakai `fetchEspnSummary` (dari `stats/api/espn.js`) + `mapEspnMatch`; `pollMilklife` pakai Task 4. Interval: `ESPN_POLL_SECONDS` (10), `MILKLIFE_POLL_SECONDS` (5), di luar LIVE/HT 30 dtk. `SPORTAPI_KEY` hanya disyaratkan untuk `sportapi` (`feedError`, `autoAvailable`). Pesan `applyControl` "Laga ini tidak terhubung ke SportAPI." → "Laga ini tidak punya sumber skor otomatis."
- [ ] Data lama di kolom `fixture_id` tanpa prefix dianggap beda kunci → laga Persib dicek ulang sekali. Itu disengaja.
- [ ] Commit `Poll scores from SportAPI, ESPN or MilkLife`.

### Task 6: Controller hanya menampilkan API yang dipakai

**Files:** `src/modules/score/components/score-controller.jsx`, `quota-card.jsx`, `src/components/shell/notifications.jsx`.

- [ ] `FeedCard`: judul `Feed ${label[source]}` (`{sportapi:'SportAPI', espn:'ESPN', milklife:'MilkLife'}`), baris "ID" sesuai sumber, kuota hanya SportAPI. Laga manual: kartu Feed tidak dirender.
- [ ] `QuotaCard` hanya bila `match.scoreSource === 'sportapi'`. Lebar kolom: susun ulang baris atas supaya kartu yang tampil mengisi 12 kolom (`MatchCard` melebar).
- [ ] Tombol Manual/Kembali ke otomatis muncul untuk semua sumber non-manual (`match.scoreSource !== 'manual'`).
- [ ] Cek di browser (`npm run dev`, port 3030), build OK, commit `Show only the score source in use`.

### Task 7: Katalog statistik + mapper

**Files:** create `src/modules/stats/lib/catalog.js`, `src/modules/stats/mappers/milklife-stats.js`; rewrite `src/modules/stats/mappers/espn-stats.js`; create `src/modules/stats/api/milklife.js`; fixtures `test/fixtures/milklife-stats-smc.json` (lihat perintah di HANDOFF, match `ea76a59f-633e-4684-bffd-2c212cf89845`) dan `espn-summary-persib-ft.json`; test `test/stats-catalog.test.js`, update `test/espn-stats.test.js`.

- [ ] `catalog.js`: array berurutan persis tabel spec bagian 4: `{layer, label, percent?, espn?, milklife?}`. Label Indonesia (mis. `Penguasaan Bola`, `Tembakan`, …). `layersFor(source)` = entri yang punya kunci sumber itu.
- [ ] `fetchMilklifeStats(id)`: `GET /competition/api/match/statistik` dengan `where[match]=id` dan **`where[name][!]=substitute` (wajib)**, URL-encode lewat `URLSearchParams`.
- [ ] Test mapper (kedua sumber) → `{home: {Layer: number|null}, away: {...}}` hanya berisi layer sumber itu: ESPN Persib `PenguasaanBola` 37/63 (dibulatkan, jumlah 100), `AkurasiUmpan` 90 (dari `0.9`), `Sapuan` 45; MilkLife SMC `AkurasiUmpan` 84, `PenguasaanBola` 64/36, `UmpanGagal` 56/77; MilkLife `[]` → semua null; ESPN `state pre` → semua null; setelah kickoff hitungan kosong = 0.
- [ ] Commit `Add the stats layer catalog for ESPN and MilkLife`.

### Task 8: `stats-query`, vMix, `/stats`

**Files:** `src/modules/stats/queries/stats-query.js`, `src/modules/stats/mappers/vmix-stats.js`, `src/modules/stats/lib/stats.js`, `src/modules/stats/components/stats-graphic.js`, `src/app/api/stats/route.js`, tests.

- [ ] `getStats()` → `{source, layers:[{layer,label,percent,home,away}], available, connected, error}`; pilih adapter dari `match.statsSource`; cache 20 dtk per `source:id` (pola cache lama). Tanpa sumber: `{source:null, layers:[]}`.
- [ ] Test `toVmixStatsRow(score, stats, match)`: kunci `Nama_Home, Nama_Away, Skor_Home, Skor_Away` lalu `Home_<Layer>`, `Away_<Layer>` urut katalog; persen `"64%"`, null `"–"`; laga MilkLife tidak punya `Home_Tekel`; tanpa sumber hanya 4 kunci.
- [ ] `/stats`: `statRows` lama dipetakan ke layer katalog (possession→PenguasaanBola, shots→Tembakan, shotsOnTarget→TepatSasaran, saves→Penyelamatan, corners→SepakPojok, fouls→Pelanggaran, passes→Umpan + detail UmpanSukses, tackles→Tekel, yellow→KartuKuning, red→KartuMerah); baris yang layernya tidak ada di sumber ditiadakan; tanpa sumber tetap 10 baris "–".
- [ ] Commit `Serve every available stats layer to vMix`.

### Task 9: Pencarian + pencocokan nama tim

**Files:** create `src/app/api/config/search/milklife/route.js`, `src/modules/config/search/milklife-search.js`, `src/modules/config/lib/team-match.js`; modify `sportapi-search.js`/`espn-search.js` bila `league`/`kickoffUtc` belum ada; test `test/config-search.test.js`.

- [ ] Route meniru `search/espn/route.js` (route guard sama). `?id` bukan UUID → 400; tidak ditemukan → 404 "Laga MilkLife tidak ditemukan."; sukses → `{id, home, away, kickoffAt: plandate, competition: [event?, roundKat, kategori].filter(Boolean).join(' · '), venue: lapangan?.nama, status}` (`?collect=lapangan`).
- [ ] `rankByTeams(results, home, away)`: normalisasi (huruf kecil, buang aksen/tanda baca, buang kata `fc`, `women`, `putri`, `u17`…), skor = jumlah token yang sama di home+away; urut menurun, stabil; tandai `best: true` pada teratas bila skor > 0. Test: "Indonesia"/"Bhutan" vs daftar berisi "Indonesia Women vs Bhutan Women" → teratas.
- [ ] Commit `Search MilkLife matches and rank results by team names`.

### Task 10: Form 3 langkah

**Files:** create `src/modules/config/components/{match-wizard,schedule-step,source-step,match-search,milklife-lookup,stats-layers}.jsx`; modify `config-page.jsx`; delete `match-form.jsx`, `source-picker.jsx`. Tabel layer mengimpor `stats/lib/catalog.js` langsung di client (file itu tanpa `server-only`), tanpa endpoint baru.

- [ ] `match-wizard`: state form = field lama + `milklifeMatchId`, `milklifeLabel`, `scoreSource`, `statsSource`; stepper 3 langkah; mode baru berurutan (Lanjut / Lewati / Buat pertandingan), mode edit bebas lompat + Simpan; error `fields` → langkah: nama/warna/kompetisi/kickoff → 1, `scoreSource`/ID skor → 2, `statsSource` → 3. Tombol Jadikan aktif/Duplikat/Hapus dipindah dari `match-form` apa adanya.
- [ ] `schedule-step`: tab ESPN|SportAPI|MilkLife|Isi manual; pilih hasil → isi nama, kompetisi, tanggal/jam WIB (`kickoffParts`), ID+label penyedia, dan default `scoreSource`/`statsSource` (spec bagian 2). Kartu Detail laga = field tim/warna/kompetisi/tanggal/jam dari `match-form` lama.
- [ ] `source-step`: props `options`, `value`, `onChange`; kartu pilihan; sumber tanpa ID → `match-search`/`milklife-lookup` inline dengan `rankByTeams`; pilih hanya mengisi ID+label.
- [ ] `stats-layers`: tabel layer + tombol salin (`navigator.clipboard.writeText` daftar `Home_X\tAway_X`).
- [ ] Cek di browser: buat laga Indonesia vs Bhutan via tab MilkLife (ID di HANDOFF), skor MilkLife, statistik MilkLife; edit Persib ganti skor ke ESPN; build OK. Commit `Create matches with a three-step form`.

### Task 11: URL ramah `/config`

**Files:** `src/modules/config/lib/match.js` (`slugify`, `matchPath`), move `src/app/(operator)/config/page.js` → `src/app/(operator)/config/[[...slug]]/page.js`, `config-page.jsx`, link "Buka pengaturan laga" di `score-controller.jsx`, `publicMatch.configPath`; test `test/config-match.test.js`.

- [ ] Baca `node_modules/next/dist/docs/` bagian dynamic routes / optional catch-all dan `redirect`.
- [ ] Test: `matchPath(persib, [persib])` → `/config/25112026/afc-champions-league-two/persib-bandung-vs-fc-seoul`; kompetisi kosong → `tanpa-kompetisi`; aksen `Atlético` → `atletico`; dua laga kembar → yang dibuat belakangan berakhiran `-2` (urut `createdAt`, fallback urutan daftar).
- [ ] Page: `slug` kosong → laga aktif; `['baru']` → baru; 3 segmen → cari laga dengan `matchPath` sama, tidak ada → `redirect('/config')`; `searchParams.match`/`new=1` → `redirect` ke path baru. Client: `select()` dan `onSaved` memakai `router.replace(matchPath(...))`.
- [ ] Commit `Use readable URLs for match settings`.

### Task 12: Noindex

**Files:** create `src/app/robots.js`; modify `src/app/layout.js` (metadata), `next.config.mjs` (`async headers()`); test `test/robots.test.js` (impor `robots()` → `rules.disallow === '/'`).
- [ ] `robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } }`; header `{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' }] }`.
- [ ] Verifikasi: `curl -sI http://127.0.0.1:3030/scoreboard | grep -i x-robots` dan `curl -s http://127.0.0.1:3030/robots.txt`. Commit `Keep every page out of search engines`.

### Task 13: Template PSD per sumber

**Files:** `scripts/gt-psd/build.mjs`, `scripts/gt-psd/render.py` (venv Pillow: `python3 -m venv <scratchpad>/venv && <scratchpad>/venv/bin/pip install pillow`), `package.json` bila perlu.
- [ ] `npm run gt:psd` menulis `dist/Skorina-Statistik-ESPN.psd` dan `dist/Skorina-Statistik-MilkLife.psd`: tanpa artwork dan `Track_`, hanya layer teks `Nama_*`, `Skor_*`, `Home_/Away_` dari `layersFor(source)` dengan contoh nilai dan label kecil di tengah sebagai panduan (layer teks statis bernama `Label_<Layer>`). Kolom rata, urut katalog.
- [ ] Commit `Build GT text templates per stats source`.

### Task 14: Docs

**Files:** `README.md`, `.env.example` (`ESPN_POLL_SECONDS`, `MILKLIFE_POLL_SECONDS`), `docs/superpowers/HANDOFF.md`.
- [ ] README: alur 3 langkah, sumber skor/statistik, tabel layer per sumber (rujuk `catalog.js`), URL ramah, noindex, template PSD. `npm test` + `npm run build`. Commit `Document per-match sources`.

### Task 15: Animasi UI operator (boleh ditunda)

**Files:** `package.json` (`gsap`, `@gsap/react`), create `src/components/shell/motion.js`; terapkan di `operator-shell.jsx`, `glass-card.jsx`, `score-controller.jsx`, `match-wizard.jsx`, `theme-toggle.jsx`.
- [ ] Preset sesuai HANDOFF "Bagian 5, Animasi": `shellIntro`, `revealCards`, `revealWords`, `flashValue`; ganti langkah wizard = keluar fade turun, masuk stagger; toggle tema lewat View Transition API; `prefers-reduced-motion` → fade saja. Cek di browser, build OK. Commit `Animate the operator UI`.

---

**Setelah semua task (butuh izin user):** push branch, PR ke main, deploy (migrasi 0004 + 0005 jalan via `vercel-build`; pastikan env preview tidak memakai DATABASE_URL produksi), buat dua laga MilkLife di `/config` produksi, import PSD MilkLife di vMix, uji `/api/score` dekat kickoff.
