# Handoff: pertandingan yang bisa dikonfigurasi

Dokumen ini untuk melanjutkan pekerjaan di chat baru. **Perbarui setiap kali satu task selesai**: status di tabel, commit, catatan, dan "Langkah berikutnya".

Terakhir diperbarui: setelah Task 17 (`d08f5b1`).

## Cara melanjutkan di chat baru

1. Baca dokumen ini sampai habis.
2. Baca spec: `docs/superpowers/specs/2026-11-26-configurable-matches-design.md`.
3. Buka plan: `docs/superpowers/plans/2026-11-26-configurable-matches.md`, lalu kerjakan task pertama yang statusnya belum ✅. Setiap task berisi kode lengkap, perintah test, dan pesan commit.
4. Pastikan berada di branch `feat/configurable-matches` (`git status`).
5. Sebelum menulis route atau page Next.js, cek dokumentasi di `node_modules/next/dist/docs/` (aturan `AGENTS.md`). Next 16: `params` dan `searchParams` berupa Promise.
6. Setelah task selesai: jalankan test, commit, lalu perbarui dokumen ini dan commit bersama task-nya.

## Tujuan

App scoreboard Skorina (Next.js, vMix) yang tadinya khusus Persib vs FC Seoul dibuat reusable untuk semua episode podcast live reaction. Operator membuat pertandingan di `/config`, memilih satu yang aktif, lalu `/`, `/scoreboard`, `/stats`, dan endpoint JSON vMix mengikuti laga aktif tersebut.

Kasus pertama: Timnas Putri Indonesia vs Bhutan di Kudus, **29 November dan 2 Desember 2026**. Kedua laga tidak ada di SportAPI maupun ESPN (sudah dicek 26 Nov), jadi harus bisa jalan penuh secara manual. Cek ulang H-1, siapa tahu laganya ditambahkan.

## Keputusan yang sudah disepakati user

- Satu pertandingan aktif. URL vMix tetap sama.
- Tiga modul: `config` (pertandingan + API), `score` (controller, API, output videotron), `stats` (tanpa controller, API, output grafik). Dependensi satu arah: `stats → score → config`.
- Artwork statistik di-upload per laga dan disimpan di Neon (bytea). Mode lokal menyimpannya di `.scoreboard/artwork/`. Laga tanpa artwork memakai latar generik.
- Kolom GT vMix generik: `Nama_Home`, `Nama_Away`, `Skor_Home`, `Skor_Away`, `Home_<Field>`, `Away_<Field>`.
- Sumber data opsional. Tombol **Cari** menampilkan laga SportAPI (1 kuota per pencarian) dan ESPN (`soccer/all`, cukup event ID).
- Tanpa ESPN, statistik tampil "–". Tidak ada input statistik manual.
- UI operator bergaya dashboard **Havena** (`https://demo.codeandchill.store/havena/`): kaca cokelat hangat, aksen oranye, Urbanist, sidebar ikon melayang, pil laga di bawah, toggle Light/Dark, ⌘K, lonceng notifikasi. Itu template berbayar: tiru gayanya saja, jangan salin kode atau asetnya.
- Persib vs FC Seoul menjadi laga pertama dan aktif lewat migrasi 0002 (ID `00000000-0000-4000-8000-000000002511`).
- `/api/sportapi` tetap ada sebagai alias `/api/score`.

## Status task

| # | Task | Status | Commit | Catatan |
| --- | --- | --- | --- | --- |
| 1 | Pecah `scoreboard` → `score` + `stats` | ✅ | `7c621f3` | Modul dipindah, 20 test lulus, build OK. |
| 2 | `config/lib/match.js` | ✅ | `f0ea75e` | 6 test lulus. |
| 3 | `config/lib/artwork.js` | ✅ | `5de6c10` | 2 test lulus. |
| 4 | Schema + migrasi 0002/0003, store skor per match ID | ⚠️ | `cc38ad4` | 30 test lulus. 0003 diurutkan ulang manual: DROP match_date dulu, baru ADD PRIMARY KEY (urutan drizzle-kit gagal karena PK ganda). |
| 5 | Store config (Postgres + file) | ✅ | `b00f89d` | 13 test lulus. |
| 6 | Config service + query | ✅ | `de6eaa0` | 46 test lulus total. |
| 7 | Score service per laga | ✅ | `2be15b7` | 52 test lulus. Query skor sementara masih memakai seedMatch sampai Task 8. |
| 8 | Score query laga aktif, `/api/score`, route guard | ✅ | `cde365f` | 52 test, build OK. Smoke test lokal: /api/score membawa match Persib; file skor lama dipindah ke <seed id>.json. |
| 9 | Statistik laga aktif, kolom vMix generik | ✅ | `d7f0a64` | 52 test lulus. ESPN lewat soccer/all, kolom vMix Home/Away. |
| 10 | Pencarian SportAPI/ESPN | ✅ | `a8e8e6d` | 4 test lulus. |
| 11 | API config | ✅ | `061e961` | Build OK. Smoke test: buat laga, validasi 422, aktifkan, artwork PNG 200 / file palsu 400, hapus laga aktif 409, origin asing 401, vMix stats Home/Away, cari ESPN, duplikat. |
| 12 | Tema Havena, primitives, shell operator | ✅ | `74da67f` | Build OK. Shell belum dipakai halaman mana pun sampai Task 13. |
| 13 | Controller skor di `/` | ✅ | `a5356fd` | Build OK, dicek di browser: tema gelap/terang, shortcut 1–4. Tambahan di luar plan: kontras angka shortcut di tombol +1. |
| 14 | Halaman `/config` | ⚠️ | `b198541` | Dicek di browser: buat laga, validasi, upload artwork + garis bantu, cari ESPN + filter + chip, pindah laga via pil. Menyimpang dari plan: Urbanist dan skrip tema dipindah ke root layout (next/script beforeInteractive, melewati /scoreboard dan /stats); (operator)/layout.js dihapus. Error hydration 'cz-shortcut-listen' berasal dari ekstensi ColorZilla, bukan dari kode. |
| 15 | Output mengikuti laga aktif | ✅ | `f7537e4` | 56 test. Dicek di browser: /scoreboard dan /stats ikut laga aktif (nama, warna, latar generik), banner 'Gol Indonesia Putri', pindah laga tanpa banner palsu. Data tes lokal dibersihkan, Persib aktif lagi. |
| 16 | PSD GT generik | ✅ | `a1c4a48` | dist/Skorina-Statistik.psd: 22 layer Skor_/Home_/Away_. Python dengan Pillow: venv di scratchpad sesi lama (PYTHON=.../venv/bin/python). |
| 17 | Docs, env, verifikasi akhir | ✅ | `d08f5b1` | 56 test lulus, build OK, tidak ada sisa referensi Persib/Seoul selain seed. README dan docs/data-flow.md diperbarui. |

Legenda: ⬜ belum · 🔄 sedang dikerjakan · ✅ selesai · ⚠️ selesai dengan catatan

## Langkah berikutnya

Semua task selesai. **Jangan deploy dan jangan push dulu** (permintaan user 26 Nov): push bisa memicu build preview Vercel yang menjalankan migrasi 0002/0003 (`vercel-build`), dan kalau env preview memakai DATABASE_URL produksi, Neon produksi ikut termigrasi. Saat user siap: push branch, buka PR ke main, deploy, lalu hapus env SPORTAPI_FIXTURE_ID dan ESPN_EVENT_ID di Vercel. Sebelum 29 Nov: buat laga Indonesia Putri vs Bhutan Putri (29 Nov 19.00 dan 2 Des, cek jam kickoff), upload artwork, cek ulang SportAPI/ESPN H-1, buat ulang PSD GT (`npm run gt:psd`) dan import ulang di vMix.

## Kondisi repo

- Branch: `feat/configurable-matches` (dari `main` @ `357a593`), belum di-push.
- Semua 17 task sudah di-commit di branch ini. Lihat `git log --oneline main..`.

## Hal yang perlu diingat

- Bahasa: user menulis dalam bahasa Indonesia santai. Jawab dalam bahasa Indonesia. Kode dan komentar dalam bahasa Inggris, teks UI untuk operator dalam bahasa Indonesia.
- Commit hanya di branch ini. Akhiri pesan commit dengan `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Jangan push atau buat PR tanpa diminta.
- Jangan commit `.scoreboard/`, `.env.local`, atau `.env.neon`.
- `sed -i ''` (macOS/BSD) dipakai di plan.
- `drizzle-kit generate` dibagi dua langkah (0002 lalu 0003) supaya tidak muncul prompt interaktif soal rename kolom.
- Test: `npm test` (`node --conditions=react-server --test`) dengan PGlite. Satu file: `npm test -- test/<file>.test.js`.
- Dev server: `npm run dev` (port 3030, 127.0.0.1). Tanpa `DATABASE_URL`, state disimpan di `.scoreboard/`.
- Produksi: `https://skorina-tv.vercel.app` (Vercel + Neon `raspy-poetry-31619593`, region sin1). Setelah deploy, hapus env `SPORTAPI_FIXTURE_ID` dan `ESPN_EVENT_ID` di Vercel.
- PSD GT lama (layer `Persib_…`) harus dibuat ulang dengan `npm run gt:psd` lalu di-import ulang di vMix.

## Log

- **26 Nov 2026**: brainstorming selesai, spec dan plan ditulis. Kedua laga Indonesia vs Bhutan tidak ada di ESPN (`fifa.friendly.w`, `soccer/all`) maupun SportAPI (28 Nov–3 Des).
- **Task 1** ✅ `7c621f3`: Modul dipindah, 20 test lulus, build OK.
- **Task 2** ✅ `f0ea75e`: 6 test lulus.
- **Task 3** ✅ `5de6c10`: 2 test lulus.
- **Task 4** ⚠️ `cc38ad4`: 30 test lulus. 0003 diurutkan ulang manual: DROP match_date dulu, baru ADD PRIMARY KEY (urutan drizzle-kit gagal karena PK ganda).
- **Task 5** ✅ `b00f89d`: 13 test lulus.
- **Task 6** ✅ `de6eaa0`: 46 test lulus total.
- **Task 7** ✅ `2be15b7`: 52 test lulus. Query skor sementara masih memakai seedMatch sampai Task 8.
- **Task 8** ✅ `cde365f`: 52 test, build OK. Smoke test lokal: /api/score membawa match Persib; file skor lama dipindah ke <seed id>.json.
- **Task 9** ✅ `d7f0a64`: 52 test lulus. ESPN lewat soccer/all, kolom vMix Home/Away.
- **Task 10** ✅ `a8e8e6d`: 4 test lulus.
- **Task 11** ✅ `061e961`: Build OK. Smoke test: buat laga, validasi 422, aktifkan, artwork PNG 200 / file palsu 400, hapus laga aktif 409, origin asing 401, vMix stats Home/Away, cari ESPN, duplikat.
- **Task 12** ✅ `74da67f`: Build OK. Shell belum dipakai halaman mana pun sampai Task 13.
- **Task 13** ✅ `a5356fd`: Build OK, dicek di browser: tema gelap/terang, shortcut 1–4. Tambahan di luar plan: kontras angka shortcut di tombol +1.
- **Task 14** ⚠️ `b198541`: Dicek di browser: buat laga, validasi, upload artwork + garis bantu, cari ESPN + filter + chip, pindah laga via pil. Menyimpang dari plan: Urbanist dan skrip tema dipindah ke root layout (next/script beforeInteractive, melewati /scoreboard dan /stats); (operator)/layout.js dihapus. Error hydration 'cz-shortcut-listen' berasal dari ekstensi ColorZilla, bukan dari kode.
- **Task 15** ✅ `f7537e4`: 56 test. Dicek di browser: /scoreboard dan /stats ikut laga aktif (nama, warna, latar generik), banner 'Gol Indonesia Putri', pindah laga tanpa banner palsu. Data tes lokal dibersihkan, Persib aktif lagi.
- **Task 16** ✅ `a1c4a48`: dist/Skorina-Statistik.psd: 22 layer Skor_/Home_/Away_. Python dengan Pillow: venv di scratchpad sesi lama (PYTHON=.../venv/bin/python).
- **Task 17** ✅ `d08f5b1`: 56 test lulus, build OK, tidak ada sisa referensi Persib/Seoul selain seed. README dan docs/data-flow.md diperbarui.
