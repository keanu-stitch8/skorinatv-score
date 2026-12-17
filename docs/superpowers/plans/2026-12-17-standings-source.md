# Sumber klasemen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline, tanpa subagent). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Klasemen punya sumber per laga (ASEAN United FC, I.League, BetsAPI, tanpa), dipilih di `/matches` seperti lineup.

**Architecture:** Parser situs murni di `src/modules/standings/mappers/` menghasilkan bentuk `Standings` yang sama dengan mapper BetsAPI. `standings-query.js` memilih loader dari `active.standingsSource`. Field config `standingsSource` mengikuti jalur `lineupSource` (schema, migrasi 0017, store, `match.js`, wizard, sources step, readiness). Spec: `docs/superpowers/specs/2026-12-17-standings-source-design.md`.

**Tech Stack:** Next 16, drizzle-kit (`npm run db:generate`), PGlite untuk test migrasi, `node --test`.

---

### Task 1: Parser ASEAN + `aseanTeamIds`

**Files:** Create `src/modules/standings/mappers/asean-standings.js`; modify `src/modules/score/mappers/asean-page.js` (`aseanTeamIds`); test `test/standings-sources.test.js`.

- [ ] Test gagal:
  - `aseanTeamIds(details fixture persib-shan)` → `{ homeId: '4hz9pkq1g1xwg6m8769runh4l', awayId: '6lftnp492fre8o9m1x6oftqny' }`; HTML tanpa `mid-part` → `{ homeId: null, awayId: null }`.
  - `parseAseanStandings(html, ids)` → `title` "SHOPEE CUP™", `group` "B", `round` `{ current: 4, max: null }`, 7 baris; baris 1 `{ pos: 1, teamId: '9bq1u6a6r5cennzu581mh2910', team: "Johor Darul Ta'zim", played: 4, win: 3, draw: 1, loss: 0, goalsFor: 14, goalsAgainst: 1, goalDiff: 13, points: 10, zone: 'up', highlight: false }` + logo URL situs; Persib dan Shan United `highlight`; zona `['up' ×4, null ×3]`; ID tak dikenal → null; HTML tanpa JSON-LD → null.
- [ ] Implementasi: cari semua `<script type="application/ld+json">`, `JSON.parse` (abaikan yang gagal), kumpulkan node `ItemList` di `@graph` yang `itemListElement`-nya berisi `ItemList` bernama `Group X`. Baris dari `ListItem.item`; ID dari `url` `/team/([a-z0-9]+)/details`; angka dari `additionalProperty` (GD dengan tanda). Batas lolos dari teks `(\d)(?:st|nd|rd|th) Group [A-Z]`. Judul dari `CollectionPage.name` tanpa `\s*Standings$`.
- [ ] PASS, commit "Parse the aseanutdfc.com standings page".

### Task 2: Parser I.League

**Files:** Create `src/modules/standings/mappers/ileague-standings.js`; test sama.

- [ ] Test gagal: `parseIleagueStandings(html, 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_')` → title "BRI SUPER LEAGUE 2026-27", group null, round `{ current: 15, max: null }`, 18 baris; baris 4 Persib Bandung 13/8/1/4/26/16/10/25 highlight + logo `https://assets.ileague.id/…`; "JAVA UNITED FC (-2)" ada; PSS SLEMAN highlight (nama dengan spasi akhir); zona `[null ×15, 'down' ×3]`; HTML tanpa baris → null. `standingsSubtitle` → "Musim 2026-27 · Pekan 15" (perluas regex musim ke `\d{4}-\d{2}`).
- [ ] Implementasi: regex baris `<td class="noborder">(\d+)</td>\s*<td[^>]*>\s*<a class="standings-club"[^>]*>\s*<img src="([^"]+)"[\s\S]*?<span>([^<]*)</span>\s*</a>\s*</td>((?:\s*<td class="noborder">-?\d+</td>){8})`; `text()` dari `asean-page.js` untuk decode. Normalisasi nama: `toUpperCase().replace(/_/g,' ').replace(/\(.*?\)/g,'').replace(/\s+/g,' ').trim()`.
- [ ] PASS, commit "Parse the ileague.id standings table".

### Task 3: Fetch situs + query per sumber

**Files:** Modify `src/modules/score/api/asean.js` (`fetchAseanStandings(tournament)`), `src/modules/stats/api/ileague.js` (`fetchIleagueTable(competition)`), `src/modules/standings/queries/standings-query.js`, `src/modules/standings/lib/standings-cache.js` (`retryMs` jadi opsi).

- [ ] `fetchAseanStandings`: `${aseanBase}/${tournament}/standings?_=${Date.now()}`, `{ok,status,html}`, permintaan bersamaan dibagi, sukses dipakai ulang 55 dtk.
- [ ] `fetchIleagueTable`: `${ileagueBase}/table/index/${competition}`, pola sama dengan `fetchIleaguePage` (lihat file).
- [ ] Query: `loaders = { betsapi, asean, ileague }`; `asean` membaca standings + `fetchAseanPage(id,'details')` untuk ID tim; `ileague` membaca tabel dan memakai ID laga untuk highlight. TTL betsapi 120 000, situs 60 000; key `${source}:${id}`. Tanpa sumber / ID → kosong.
- [ ] Test cache: `readStandings` dengan `ttlMs: 120_000, retryMs: 60_000`. `npm test`, cek `/api/standings` dev server lokal masih BetsAPI (belum ada field) — lalu setelah Task 4 pakai ASEAN. Commit "Read standings from the match's standings source".

### Task 4: Field config `standingsSource`

**Files:** `src/db/schema.js`, migrasi 0017 (`npm run db:generate -- --name standings_source` + backfill manual), `src/modules/config/lib/match.js`, `src/modules/config/stores/file-store.js`, `src/modules/config/stores/postgres-store.js`, `src/modules/config/services/config-service.js`, tests `config-match`, `config-store`, `migration`.

- [ ] Test gagal: normalize form tanpa `standingsSource` dengan statistik ASEAN → `asean`; dengan `standingsSource: 'ileague'` tanpa ID → error; `publicMatch` membawa field; file store record lama → default; migrasi dari 16 → backfill (asean, ileague, betsapi, null).
- [ ] Backfill SQL: `UPDATE matches SET standings_source = CASE WHEN stats_source = 'asean' AND asean_match_id IS NOT NULL THEN 'asean' WHEN stats_source = 'ileague' AND ileague_match_id IS NOT NULL THEN 'ileague' WHEN betsapi_event_id IS NOT NULL THEN 'betsapi' END;`
- [ ] PASS, commit "Store a standings source per match".

### Task 5: `/matches` — baris Klasemen + readiness

**Files:** Create `src/modules/config/components/standings-source.jsx`; modify `sources-step.jsx`, `match-wizard.jsx`, `src/modules/config/lib/readiness.js`; tests `config-readiness` + `standingsFor`.

- [ ] `standingsFor(form)` sama pola `lineupFor` (asean/ileague dari statistik, lalu betsapi, lalu '').
- [ ] `needs.standings` (icon `ListOrderedIcon`, opsi ileague.id / aseanutdfc.com / BetsAPI / Tanpa klasemen), `sourceOf`, `rowState` ("/standings kosong", "Butuh laga"), Picker (teks: halaman yang dibaca + interval), `choose`.
- [ ] Wizard: `initialForm.standingsSource`, `submit` memakai `standingsFor`, `errorView` + `formError` ke baris klasemen.
- [ ] Readiness: item `standings` "Klasemen" (off "Tanpa klasemen").
- [ ] `npm test`, cek `/matches` di dev server (200), commit "Pick the standings source on /matches".

### Task 6: Verifikasi, docs, deploy (dengan izin)

- [ ] Dev server 3030: atur laga aktif lokal Persib vs JDT ke sumber ASEAN lewat form (atau tunggu default), `/api/standings` → JDT 10, Persib 7; screenshot `/standings`.
- [ ] Build + 3033 dengan `.scoreboard` salinan: laga dengan `ileagueMatchId` → tabel I.League 18 tim.
- [ ] README (bagian Klasemen + Hubungkan sumber), HANDOFF. Deploy hanya bila user setuju (migrasi 0017 jalan otomatis lewat `vercel-build`).
