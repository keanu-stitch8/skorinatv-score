# Handoff: pertandingan yang bisa dikonfigurasi

Dokumen ini untuk melanjutkan pekerjaan di chat baru. **Perbarui setiap kali satu task selesai**: status di tabel, commit, catatan, dan "Langkah berikutnya".

Terakhir diperbarui: 27 Nov 2026. Tema warna skorina.id dan gauge kuota selesai (di luar Fase 2). Fase 2 (MilkLife + animasi) masih brainstorming, belum ada kodenya.

## Cara melanjutkan di chat baru

1. Baca dokumen ini sampai habis.
2. Pastikan berada di branch `feat/configurable-matches` (`git status`).
3. **Fase 2 masih tahap brainstorming** (skill `superpowers:brainstorming`). Lanjutkan dari bagian "Fase 2 → Langkah berikutnya": minta persetujuan bagian 3, presentasikan bagian 4, lalu tulis spec dan plan. Jangan menulis kode sebelum spec disetujui.
4. Sebelum menulis route atau page Next.js, cek dokumentasi di `node_modules/next/dist/docs/` (aturan `AGENTS.md`). Next 16: `params` dan `searchParams` berupa Promise.
5. Setelah task selesai: jalankan test, commit, lalu perbarui dokumen ini dan commit bersama task-nya.

## Tujuan

App scoreboard Skorina (Next.js, vMix) yang tadinya khusus Persib vs FC Seoul dibuat reusable untuk semua episode podcast live reaction. Operator membuat pertandingan di `/config`, memilih satu yang aktif, lalu `/`, `/scoreboard`, `/stats`, dan endpoint JSON vMix mengikuti laga aktif tersebut.

Kasus pertama: Timnas Putri Indonesia vs Bhutan di Kudus (FIFA Match Day, "Garuda Championship Series"). Laganya tidak ada di SportAPI maupun ESPN, tetapi **ada di API milklifesoccer.com**. Itu yang dikerjakan di Fase 2.

## Fase 1: pertandingan configurable (selesai)

### Keputusan yang sudah disepakati user

- Satu pertandingan aktif. URL vMix tetap sama.
- Tiga modul: `config` (pertandingan + API), `score` (controller, API, output videotron), `stats` (tanpa controller, API, output grafik). Dependensi satu arah: `stats → score → config`.
- Artwork statistik di-upload per laga dan disimpan di Neon (bytea). Mode lokal menyimpannya di `.scoreboard/artwork/`. Laga tanpa artwork memakai latar generik.
- Kolom GT vMix generik: `Nama_Home`, `Nama_Away`, `Skor_Home`, `Skor_Away`, `Home_<Field>`, `Away_<Field>`.
- Sumber data opsional. Tombol **Cari** menampilkan laga SportAPI (1 kuota per pencarian) dan ESPN (`soccer/all`, cukup event ID).
- Tanpa ESPN, statistik tampil "–". Tidak ada input statistik manual.
- UI operator bergaya dashboard **Havena** (tata letak dan gaya kaca; warnanya sejak 27 Nov mengikuti skorina.id, lihat "Tema skorina.id") (`https://demo.codeandchill.store/havena/`): kaca cokelat hangat, aksen oranye, Urbanist, sidebar ikon melayang, pil laga di bawah, toggle Light/Dark, ⌘K, lonceng notifikasi. Itu template berbayar: tiru gayanya saja, jangan salin kode atau asetnya.
- Persib vs FC Seoul menjadi laga pertama dan aktif lewat migrasi 0002 (ID `00000000-0000-4000-8000-000000002511`).
- `/api/sportapi` tetap ada sebagai alias `/api/score`.

Spec: `docs/superpowers/specs/2026-11-26-configurable-matches-design.md`. Plan: `docs/superpowers/plans/2026-11-26-configurable-matches.md`.

### Status task

| # | Task | Status | Commit | Catatan |
| --- | --- | --- | --- | --- |
| 1 | Pecah `scoreboard` → `score` + `stats` | ✅ | `7c621f3` | Modul dipindah, 20 test lulus, build OK. |
| 2 | `config/lib/match.js` | ✅ | `f0ea75e` | 6 test lulus. |
| 3 | `config/lib/artwork.js` | ✅ | `5de6c10` | 2 test lulus. |
| 4 | Schema + migrasi 0002/0003, store skor per match ID | ⚠️ | `cc38ad4` | 30 test lulus. 0003 diurutkan ulang manual: DROP match_date dulu, baru ADD PRIMARY KEY (urutan drizzle-kit gagal karena PK ganda). |
| 5 | Store config (Postgres + file) | ✅ | `b00f89d` | 13 test lulus. |
| 6 | Config service + query | ✅ | `de6eaa0` | 46 test lulus total. |
| 7 | Score service per laga | ✅ | `2be15b7` | 52 test lulus. |
| 8 | Score query laga aktif, `/api/score`, route guard | ✅ | `cde365f` | 52 test, build OK. |
| 9 | Statistik laga aktif, kolom vMix generik | ✅ | `d7f0a64` | 52 test lulus. ESPN lewat soccer/all, kolom vMix Home/Away. |
| 10 | Pencarian SportAPI/ESPN | ✅ | `a8e8e6d` | 4 test lulus. |
| 11 | API config | ✅ | `061e961` | Build OK, smoke test lengkap. |
| 12 | Tema Havena, primitives, shell operator | ✅ | `74da67f` | Build OK. |
| 13 | Controller skor di `/` | ✅ | `a5356fd` | Dicek di browser: tema gelap/terang, shortcut 1–4. |
| 14 | Halaman `/config` | ⚠️ | `b198541` | Menyimpang dari plan: Urbanist dan skrip tema dipindah ke root layout (next/script beforeInteractive, melewati /scoreboard dan /stats); (operator)/layout.js dihapus. Error hydration 'cz-shortcut-listen' berasal dari ekstensi ColorZilla. |
| 15 | Output mengikuti laga aktif | ✅ | `f7537e4` | 56 test. /scoreboard dan /stats ikut laga aktif. |
| 16 | PSD GT generik | ✅ | `a1c4a48` | dist/Skorina-Statistik.psd: 22 layer Skor_/Home_/Away_. |
| 17 | Docs, env, verifikasi akhir | ✅ | `d08f5b1` | 56 test lulus, build OK. |

Legenda: ⬜ belum · 🔄 sedang dikerjakan · ✅ selesai · ⚠️ selesai dengan catatan

## Tema skorina.id dan gauge kuota (selesai, 27 Nov)

Permintaan user di tengah brainstorming Fase 2, dikerjakan langsung sebagai commit kecil:

| Commit | Isi |
| --- | --- |
| `31f5b38` | Aksen merah Skorina: light `#d00024` (persis `--accent` skorina.id), dark `#ff243b`. |
| `e552d1b` | Dark mengikuti `skorina.id/business/game-management-system`: latar gray-950 `#030712` → gray-900 `#101828` (gradien di `operator-shell`), kartu `white/8`, border gray-800, muted gray-400. |
| `227a565` | Light: kartu `#fff` di atas gray-100 `#f3f4f6`, teks gray-900, muted gray-500. |
| `1a6f4e4` | Kartu Kuota jadi dial 270° (digantikan `bf42446`). |
| `d177efd` | Mode otomatis: tombol +1/−1 dan shortcut 1–4 nonaktif, tombol "Tahan skor" jadi **Manual**. Endpoint control tidak berubah (adjust di mode auto tetap pindah ke manual). |
| `bf42446` | Kartu **Kuota harian SportAPI** meniru dashboard sportapi.ai (tanpa tombol upgrade): cincin "% terpakai" + titik, baris Terpakai/Batas per key/Sisa, bar "Bulan ini", badge "Paket Free" kalau header bulanan ada. `score/components/quota-card.jsx`, lebar 4 kolom (baris atas 4/4/4). Semua header kuota dibaca `readQuota()` ke satu kolom `scoreboards.quota jsonb` `{limit, remaining, monthLimit, monthRemaining, monthResetAt}`; kolom `remaining` dihapus. **Migrasi `0004_sportapi_quota`** (menggantikan `0004_quota_limit` yang belum pernah di-deploy; dibuat dua langkah lalu digabung untuk menghindari prompt rename). 58 test lulus, build OK. |

Header SportAPI yang terkonfirmasi (27 Nov): `x-ratelimit-limit` 2000/hari (Free, turun ke 1000 mulai 1 Des), `x-ratelimit-remaining`, `x-ratelimit-reset`, dan `x-ratelimit-month-*` (14000/bulan). Output `/scoreboard` dan `/stats` punya warna sendiri dan tidak ikut berubah.

## Fase 2: sumber data MilkLife + animasi komponen (brainstorming)

Permintaan user (26–27 Nov): untuk FIFA Match Day, tarik data dari API milklifesoccer.com. Alur datanya mengacu ke repo `~/Repo/srikandi-merdeka-cup` (Next.js/TS, modul `src/modules/competition/{live-score,matches/detail}`, `src/modules/events/fifa-match-day/event.ts`). Juga: animasi komponen di UI operator seperti `https://demo.codeandchill.store/havena/home`.

### Dua laga

| Laga | MilkLife match ID | Kickoff (WIB) | team1 (kandang) | team2 |
| --- | --- | --- | --- | --- |
| Indonesia vs Bhutan | `4bbc36d4-78ac-4e26-9638-b2d87c5cb625` | **29 Nov 2026 19.30** | INDONESIA | BHUTAN |
| Bhutan vs Indonesia | `85041da9-3b71-4bb9-aa85-e44b376a390c` | **2 Des 2026 15.30** | BHUTAN | INDONESIA |

Event slug `fifa-match-day`, kategori U-17, `roundKat` "Semi Final", venue "Supersoccer Arena" (lapangan 1). Laga 29 Nov masih `hidden: 1`, jadi tidak muncul di `/match/schedule` (filter `hidden=0`), tetapi `vpertandingan/{id}` tetap bisa dibaca.

### Hasil riset API (sudah dicek 26 Nov, publik, tanpa key, tanpa kuota)

Base: `https://milklifesoccer.com/competition/api`. Envelope: `{status: 'success'|'error', code, data, message?}`.

- **Skor**: `GET /vpertandingan/{id}` (opsional `collect=kelompok_pertandingan,draw,lapangan,group`). Field: `uid`, `team1_player`, `team2_player`, `team1_player_id`, `team2_player_id`, `team1score`, `team2score`, `team1_penalty_score`, `team2_penalty_score`, `status`, `status_name`, `isBreak`, `kickofTime`, `minutes`, `seconds`, `plandate` (UTC ISO, mis. `2026-11-29T12:30:00.000Z`), `jam` ("19:30"), `roundKat`, `kategori`, `lapangan.nama`.
  - Status: `0` + `status_name ''` = belum mulai, `5` = `Running`, `6` = `Finished` (dicek di 65 laga event `srikandi-merdeka-cup-2026`).
  - `minutes`/`seconds` tetap 0 meski laga berjalan, jadi tidak bisa dipakai. `isBreak=1` diduga menandai jeda, tetapi belum pernah terlihat di data nyata.
  - Status bergantung pada admin milklife: ada laga lama yang masih `5 Running`.
- **Statistik**: `GET /match/statistik?where[match]={id}&where[name][!]=substitute`. **`where[name][!]` wajib**, tanpa itu balasannya 400 "Internal server error". Pakai `curl -G --data-urlencode`. Hasilnya array `{keterangan, tim1, tim2}`, `tim1` = team1. Label yang terlihat (laga SMC `ea76a59f-633e-4684-bffd-2c212cf89845`, Garuda Pertiwi 7–0 Saudi Arabia): `ACCURATE PASSES`, `INACCURATE PASSES`, `TOTAL PASSES`, `PASS ACCURACY` ("84%"), `POSSESSION` ("64%"), `SHOTS ON TARGET`, `SHOTS OFF TARGET`, `SHOTS BLOCK`, `TOTAL SHOOTS`, `CORNERS`, `OFFSIDES`, `KEEPER SAVES`, `CLEARANCES`, `INTERCEPTION`, `FOULS`, `YELLOWCARD`, `REDCARD`, dan lainnya. **Tidak ada TACKLES.** Sebelum kickoff hasilnya `[]`.
- Lain (belum dipakai): `/livematchstats?where[match]=` (event timeline: goal/kartu/sub), `/livematch/getlive?event=&lapangan=` (laga live per lapangan), `/match/schedule?where[event]=` (jadwal).

### Keputusan yang sudah disepakati

- **MilkLife menyediakan skor + statistik** untuk laga yang terhubung. SportAPI dan ESPN tetap ada untuk laga lain.
- **Pendekatan A**: kolom baru `milklifeMatchId` + adapter per sumber, bukan skema sumber generik (B) atau jalur terpisah (C).
- **Bagian 1, Data dan `/config`** (disetujui):
  - Migrasi `0005` (`0004` sudah dipakai `quota_limit`): `milklife_match_id text`, `milklife_label text`.
  - `parseMatchInput` memvalidasi UUID ("ID laga MilkLife harus UUID.").
  - Satu laga satu sumber: MilkLife tidak boleh digabung dengan SportAPI/ESPN ("Laga MilkLife tidak bisa digabung dengan SportAPI/ESPN.").
  - `publicMatch` dapat field `milklife: boolean`.
  - Endpoint `GET /api/config/search/milklife?id=<uuid>` (route guard) mengembalikan `{id, home, away, kickoffAt, competition, venue, status}`. Kalau tidak ditemukan, 404.
  - Source picker dapat bagian **MilkLife**: input ID + **Cek** → kartu "INDONESIA vs BHUTAN · 29 Nov 2026 19.30 WIB · Supersoccer Arena" → **Pakai** menyimpan ID + label dan mengisi nama tim (title-case, bisa diedit) serta kickoff.
  - team1 = kandang. Selama MilkLife terpasang, bagian SportAPI/ESPN nonaktif. Tidak ada daftar laga per event, cukup tempel ID.
- **Bagian 2, Skor** (disetujui):
  - `score/api/milklife.js` (`fetchMilklifeMatch`, no-store, timeout 4,5 dtk) dan `score/mappers/milklife-match.js` → bentuk `live` yang sama dengan SportAPI. `minute` selalu `null`.
  - Pemetaan status: `0`→Scheduled, `5`+`isBreak=1`→HT, `5`→LIVE, `6`→FT (PENS kalau ada skor penalti), lainnya status terakhir dipertahankan.
  - `score-service`: `scoreSource(match)` → `{kind: 'sportapi'|'milklife', id}` menggantikan `fixtureOf`. `pollFixture` meneruskan ke `pollSportApi` (kode lama) atau `pollMilklife`.
  - Untuk milklife: tanpa kuota, interval 5 dtk saat LIVE/HT (`MILKLIFE_POLL_SECONDS`) dan 30 dtk di luar itu, lewat lease yang sama. `finished` true saat FT/PENS.
  - Pesan error milklife dalam bahasa Indonesia. `canAuto`/`feedError` hanya mensyaratkan `SPORTAPI_KEY` untuk SportAPI. Snapshot dapat field `source`.
  - Controller: teks mengikuti `source`, kuota disembunyikan untuk milklife, auto/manual tidak berubah.
  - Risiko yang sudah disampaikan: deteksi HT belum terverifikasi (operator bisa tekan HT manual), dan status bergantung pada admin milklife.
- **Baris statistik yang tidak ada datanya ditiadakan** (keputusan user: "ditiadakan kalau ga ada"). Untuk MilkLife, baris Tekel hilang.
- **Bagian 5, Animasi** (cakupan disepakati):
  - Hanya UI operator (`/` dan `/config`). **Output `/scoreboard` dan `/stats` tidak dianimasikan**: grafik statistik tayang lewat title GT, animasi In/Out-nya diatur di vMix.
  - Gaya Havena (dipelajari dari bundle mereka, jangan disalin): GSAP, ease `expo.out` / `cubic-bezier(.22,1,.36,1)`.
    - Shell intro: ikon sidebar skala 0,6→1 `back.out` stagger ±0,04 dtk, top bar turun, panel naik ±40px.
    - Kartu masuk: fade + y 18 + skala 0,988→1, stagger ±0,05.
    - Judul: text reveal per kata (yPercent 115 + rotasi 6 → 0).
    - Angka berubah: flash oranye aksen ±1 dtk + pop kecil.
    - Pindah laga/halaman: keluar fade turun, masuk stagger.
    - Item ⌘K stagger ±0,02.
    - Toggle tema: lingkaran meluas dari titik klik (View Transition API, fallback tanpa transisi).
    - Titik LIVE *breathe* 2,4 dtk.
    - `prefers-reduced-motion` → fade saja.
  - Implementasi: dependensi `gsap` + `@gsap/react` (`useGSAP`), preset di `src/components/shell/motion.js` (`shellIntro`, `revealCards`, `revealWords`, `flashValue`).
  - Animasi dikerjakan **setelah** MilkLife dan jadi task terakhir di plan, supaya bisa ditunda kalau mepet.

### Bagian 3, Statistik (sudah dipresentasikan, belum dikonfirmasi user)

- `stats/api/milklife.js` (`fetchMilklifeStats`) dan `stats/mappers/milklife-stats.js`: possession←`POSSESSION`, shots←`TOTAL SHOOTS`, shotsOnTarget←`SHOTS ON TARGET`, saves←`KEEPER SAVES`, corners←`CORNERS`, fouls←`FOULS`, passes←`TOTAL PASSES`, passesAccurate←`ACCURATE PASSES`, yellowCards←`YELLOWCARD`, redCards←`REDCARD`. Tackles tidak didukung.
- Aturan nilai sama dengan ESPN: `null` ("–") sebelum ada data, possession dibulatkan dan berjumlah 100, hitungan yang belum terkirim dianggap 0 begitu ada baris statistik.
- Tiap sumber menyatakan kunci yang didukungnya. `getStats()` mengembalikan `rows` selain `stats`. `/stats` merender `rows`, dan `groupPositions(rows)` sudah meratakan jumlah baris berapa pun. Laga tanpa sumber tetap 10 baris "–".
- `stats-query` memilih ESPN atau MilkLife, dengan cache 20 dtk per sumber+ID.
- `toVmixStatsRow` hanya mengirim kolom baris yang tampil (laga milklife tanpa `Home_Tekel`/`Away_Tekel`).

### Bagian 4, PSD GT dan test (belum dipresentasikan, draf usulan)

- PSD: label baris berupa layer teks statis, jadi tidak bisa disembunyikan lewat data. Usulan: `npm run gt:psd` menghasilkan dua file, `dist/Skorina-Statistik.psd` (ESPN/tanpa sumber, 10 baris) dan `dist/Skorina-Statistik-MilkLife.psd` (9 baris, tanpa Tekel). Posisi baris dihitung `groupPositions(rows)`. Operator meng-import varian yang sesuai di vMix. Builder: `scripts/gt-psd/build.mjs` + `render.py` (Pillow, venv lama di scratchpad sesi sebelumnya, mungkin perlu dibuat ulang).
- Test (`node --test` + PGlite): mapper skor milklife (semua status, isBreak, penalti, uid tidak cocok), mapper statistik (fixture dari respons asli di atas, `[]` sebelum kickoff), validasi `parseMatchInput` (UUID, gabung sumber ditolak), `pollMilklife` (HTTP error, network error, interval), `getStats` memilih sumber dan `rows`, `toVmixStatsRow` tanpa kolom Tekel. Simpan contoh respons asli sebagai fixture di `test/fixtures/`.
- Verifikasi manual: buat dua laga di `/config` lokal dengan ID di atas, cek `/api/score` dan `/api/stats`.

### Langkah berikutnya

1. Minta konfirmasi user untuk **bagian 3** (sudah dipresentasikan ulang 27 Nov, user belum menjawab karena beralih ke tema), lalu presentasikan **bagian 4**.
2. Tulis spec `docs/superpowers/specs/2026-11-27-milklife-source-design.md` (gabungan bagian 1–5), self-review, commit, minta user review.
3. Skill `superpowers:writing-plans` → `docs/superpowers/plans/2026-11-27-milklife-source.md`. Urutan task: migrasi + validasi → adapter skor → score-service → adapter statistik + rows → stats-query + vMix → API search + UI `/config` → PSD varian → docs → animasi.
4. Kerjakan plan. **Tenggat: laga pertama 29 Nov 19.30 WIB.**
5. Setelah selesai (masih menunggu izin user untuk push/deploy): buat dua laga di `/config` produksi, upload artwork, buat ulang PSD dan import di vMix, uji `/api/score` di dekat kickoff.

## Kondisi repo

- Branch: `feat/configurable-matches` (dari `main` @ `357a593`), belum di-push. Fase 1 selesai (17 task, `git log --oneline main..`).
- **Jangan deploy dan jangan push dulu** (permintaan user 26 Nov): push bisa memicu build preview Vercel yang menjalankan migrasi (`vercel-build`), dan kalau env preview memakai DATABASE_URL produksi, Neon produksi ikut termigrasi. Saat user siap: push branch, buka PR ke main, deploy, lalu hapus env SPORTAPI_FIXTURE_ID dan ESPN_EVENT_ID di Vercel.

## Hal yang perlu diingat

- Bahasa: user menulis dalam bahasa Indonesia santai. Jawab dalam bahasa Indonesia. Kode dan komentar dalam bahasa Inggris, teks UI untuk operator dalam bahasa Indonesia.
- Commit hanya di branch ini. Akhiri pesan commit dengan `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Jangan push atau buat PR tanpa diminta.
- Jangan commit `.scoreboard/`, `.env.local`, atau `.env.neon`. Jangan membaca `.env` repo srikandi (berisi key).
- `sed -i ''` (macOS/BSD) dipakai di plan.
- `drizzle-kit generate` dibagi per langkah supaya tidak muncul prompt interaktif soal rename kolom.
- Test: `npm test` (`node --conditions=react-server --test`) dengan PGlite. Satu file: `npm test -- test/<file>.test.js`.
- Dev server: `npm run dev` (port 3030, 127.0.0.1). Tanpa `DATABASE_URL`, state disimpan di `.scoreboard/`.
- Produksi: `https://skorina-tv.vercel.app` (Vercel + Neon `raspy-poetry-31619593`, region sin1).
- PSD GT lama (layer `Persib_…`) harus dibuat ulang dengan `npm run gt:psd` lalu di-import ulang di vMix.

## Log

- **26 Nov 2026**: brainstorming Fase 1 selesai, spec dan plan ditulis. Laga Indonesia vs Bhutan tidak ada di ESPN maupun SportAPI.
- **Task 1–17** ✅ (`7c621f3` … `d08f5b1`): Fase 1 selesai, 56 test lulus, build OK. Rincian per task ada di tabel status.
- **26–27 Nov 2026**: brainstorming Fase 2 (MilkLife + animasi). API milklife diriset, bagian 1, 2, dan cakupan 5 disetujui, bagian 3 sudah dipresentasikan, bagian 4 belum.
- **27 Nov 2026**: warna tema mengikuti skorina.id dan dial kuota SportAPI (`31f5b38` … `1a6f4e4`), migrasi 0004. Tombol skor terkunci di mode otomatis (`d177efd`). Kartu kuota ala sportapi.ai (`bf42446`), migrasi 0004 ditulis ulang jadi `0004_sportapi_quota`.
