# Sumber statistik I.League — Implementation Plan

> Dikerjakan inline dengan superpowers:executing-plans (user: tanpa subagent). Spec: `docs/superpowers/specs/2026-12-15-ileague-stats-design.md`.

**Goal:** `/stats` bisa mengambil statistik dari ileague.id sementara skor tetap dari BetsAPI.

**Architecture:** Sumber statistik keenam `ileague`, mengikuti pola ASEAN: parser HTML murni (`stats/mappers/ileague-page.js`), mapper ke layer katalog, adapter di `stats-query.js`, ID dari URL yang ditempel di `/config`.

**Tech Stack:** Next 16, node:test, Drizzle (migrasi 0011), file store.

Baseline: `npm test` hijau sebelum mulai.

### Task 1: Parser, katalog, mapper

**Files:** create `src/modules/stats/mappers/ileague-page.js`, `src/modules/stats/mappers/ileague-stats.js`, `test/stats-ileague.test.js`, fixture `test/fixtures/ileague-*.html` (live menit 88, FT, pra-laga Arema vs Persib, beranda). Modify `src/modules/stats/lib/catalog.js`.

- [ ] Test dulu: `parseIleagueStats` (12 label, urutan DOM kandang/tamu, nilai kosong → null, beranda → null), `parseIleagueDetails` (nama tim dari `<title>`, kompetisi, kickoff WIB → ISO), `ileagueMatchId` (URL penuh, path saja, ID; URL lain → null), `mapIleagueStats` (FT: Pelanggaran 12–5, Offside 1–1, Umpan 571–417, AkurasiUmpan 90–89; pra-laga: semua null), `layersFor('ileague')` 14 layer.
- [ ] Jalankan, pastikan gagal. Implementasi. Jalankan `npm test`, hijau. Commit.

### Task 2: Config dan penyimpanan

**Files:** `src/modules/config/lib/match.js`, `src/db/schema.js`, migrasi 0011 (`npx drizzle-kit generate --name ileague_source`), `src/modules/config/stores/{file,postgres}-store.js`, `src/modules/config/services/config-service.js`, `test/config-match.test.js`, `test/config-store.test.js`.

- [ ] Test dulu: `parseMatchInput` menerima `statsSource: 'ileague'` + `ileagueMatchId` (huruf besar dipertahankan), menolak ID salah dengan "Tempel URL halaman laga ileague.id.", membuang ID bila tidak dipakai; store menyimpan dan membaca `ileagueMatchId/ileagueLabel`.
- [ ] Implementasi, `npm test`, commit.

### Task 3: Adapter statistik

**Files:** create `src/modules/stats/api/ileague.js` (fetch HTML, timeout 8 s); modify `src/modules/stats/queries/stats-query.js` (adapter `ileague`, `cacheMs` 30 s, `keepLast`: bila gagal, kirim layer terakhir yang berhasil bersama `error`).

- [ ] Implementasi, `npm test`, commit.

### Task 4: `/config`

**Files:** create `src/app/api/config/search/ileague/route.js`, `src/modules/config/search/ileague-search.js`, `src/modules/config/components/ileague-lookup.jsx`; modify `source-step.jsx`, `match-wizard.jsx` (opsi statistik "I.League").

- [ ] Implementasi, `npm test`, commit.

### Task 5: Verifikasi dan dokumen

- [ ] `npm run build`, `next start --port 3032` dari folder scratchpad (`.scoreboard` terpisah). Buat laga BetsAPI skor + I.League statistik (Persib vs PSS), cek `/api/stats`, `/api/stats?format=vmix`, render `/stats` dengan headless Chrome, dan cek kartu I.League di `/config`.
- [ ] README (langkah Statistik, tabel sumber), HANDOFF (log + langkah berikutnya). Commit.
