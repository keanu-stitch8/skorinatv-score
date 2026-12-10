# Handoff: pertandingan yang bisa dikonfigurasi

Dokumen ini untuk melanjutkan pekerjaan di chat baru. **Perbarui setiap kali satu task selesai**: status di tabel, commit, catatan, dan "Langkah berikutnya".

Terakhir diperbarui: 10 Des 2026. **Fase 3 Live Reaction selesai dan sudah di-deploy** (Task 1–15, 163 test, `vercel --prod` 10 Des). Sumber ASEAN United FC selesai hari yang sama (lihat Log). Fase 2 masih menyisakan Task 13 (template PSD per sumber) dan Task 15 (animasi, boleh ditunda). Semua dikerjakan dengan executing-plans tanpa subagent (user menilai subagent boros). Dev server yang sudah jalan perlu di-restart setiap kali store berubah.

## Cara melanjutkan di chat baru

1. Baca dokumen ini, lalu spec Fase 3 `docs/superpowers/specs/2026-12-10-live-reaction-design.md` (sudah disetujui user).
2. Pastikan di branch `feat/configurable-matches` (`git status` bersih). Ada sesi lain yang ikut commit di branch ini (sumber ASEAN, migrasi 0006), jadi cek `git log` dan nomor migrasi terakhir sebelum membuat 0007.
3. Plan Fase 3 `docs/superpowers/plans/2026-12-10-live-reaction.md` sudah selesai dikerjakan (lihat tabel Fase 3). Pekerjaan baru dikerjakan dengan `superpowers:executing-plans` (inline, tanpa subagent).
4. Sebelum menulis route atau page Next.js, cek `node_modules/next/dist/docs/` (aturan `AGENTS.md`). Next 16: `params` dan `searchParams` berupa Promise.
5. Setelah task selesai: test, commit, perbarui tabel Fase 3 di bawah, lalu commit bersama task-nya.

## Fase 3: template Live Reaction (selesai di branch)

Overlay "SKORINA TV LIVE REACTION" 3840×2160 untuk Browser input vMix: 3–4 host (nama + IG) di bawah kotak kamera transparan, nama dan logo kedua tim, skor, `match-clock`, `match-additional-time`, dan `match-period`. Halaman `/reaction` + API `/api/reaction` (`?format=vmix` untuk GT). Rinciannya ada di spec.

Ringkasan keputusan user (10 Des): host per laga di kartu "Live reaction" di `/config`, logo diupload per laga (tanpa logo ESPN), kolom berbahasa Inggris (`host1-name`, `host1-ig`), Nunito Sans menggantikan Avenir, jam "67 : 12" dengan tambahan waktu terpisah, babak memakai istilah FIFA ("first half", "half-time", …) yang ditampilkan kapital.

Cara cek tanpa mengganggu dev server user di 3030: `npm run build`, lalu `next start --port 3032 /Users/riski/Repo/skorina-tv` dijalankan dari folder lain supaya `.scoreboard` (file store) terpisah. Next menolak `next dev` kedua di project yang sama. Laga seed Persib memakai SportAPI, jadi jangan biarkan aktif saat tes (tiap `/api/score` bisa memakai kuota). Render 1:1 overlay: headless Chrome `--window-size=3840,2400 --default-background-color=00000000`, potong 3840×2160 di tengah.

Aset:
- PSD desainer: `~/Downloads/Template_VMix_Transparant.psd` (layer teks `Talent/*`, `Scoring Board/*`, `Logo Club/*`; geometri dan font sudah dicatat di spec bagian 4). Mockup: `~/Downloads/Template_VMix_Transparant.png`.
- Latar bersih dari layer PSD `Rectangle 1 copy` sudah ada di `public/reaction/background.png` (commit spec). Hasil imagegen Codex sempat dibuat tapi tidak dipakai karena layer PSD lebih bersih.
- Membaca PSD dengan `ag-psd` butuh stub `initializeCanvas` (lihat spec).

| # | Task | Status | Commit | Catatan |
| --- | --- | --- | --- | --- |
| 0 | Spec + latar | ✅ | lihat log | Spec `2026-12-10-live-reaction-design.md`, `public/reaction/background.png`. |
| P | Plan | ✅ | lihat log | `docs/superpowers/plans/2026-12-10-live-reaction.md`, 13 task. Baseline 123 test. |
| 1 | `parseHosts` | ✅ | `10d738c` | 130 test. `config/lib/hosts.js`. |
| 2 | `inspectLogo` | ✅ | `0933ac9` | 131 test. `readImage` dipakai bersama artwork dan logo. |
| 3 | Schema + migrasi 0007 | ✅ | `b5b5686` | 132 test. `0007_live_reaction.sql` hasil drizzle-kit tanpa edit manual. |
| 4 | Store host dan logo | ✅ | `1b45dbc` | 137 test. Postgres memakai dua alias `match_logos` (home_logo/away_logo) di satu query; file store menyimpan logo di `.scoreboard/logos/{id}-{side}`. |
| 5 | `publicMatch`, service, query | ✅ | `7dd89ea` | 140 test. Duplikat menyalin host, tidak menyalin logo. |
| 6 | API host dan logo | ✅ | `a23e474` | Smoke test 422/200/413/404/401 lewat `next start` port 3032 dengan `.scoreboard` terpisah (dev server 3030 milik user dibiarkan). |
| 7 | `reactionClock` + `useClockNow` | ✅ | `f22c641` | 142 test. `useLiveClock` kini memakai `useClockNow`. |
| 8 | `toVmixReactionRow` + `/api/reaction` | ⚠️ | `49d8c75` | 145 test. Menyimpang dari plan: origin logo dari header Host (`requestOrigin` di `operator-auth.js`), karena `request.url` di Next menulis `localhost` walau server di 127.0.0.1. `toVmixScoreRow` pindah ke `score/mappers/vmix-score.js`. |
| 9 | Halaman `/reaction` | ✅ | `6391be9` | Build OK. Render headless Chrome 1:1 identik dengan `background.png` di luar teks; kotak kamera alpha 0. `useCanvasScale` pindah ke `src/components/output/`. Kalibrasi awal (faux bold, y host) ikut commit ini. |
| 10 | Kalibrasi terhadap mockup | ✅ | `45c8fc6` | Dibandingkan per glyph dengan mockup (selisih ≤3 px): PSD memakai faux bold di semua teks → `faux` (stroke + letter-spacing) 1 px untuk IG, 2 px untuk Bebas; bayangan lembut nama tim dari mockup (PSD tanpa efek). Nama home x 1427 (mockup), skor y 1813, host y 1571/1632. capTop tetap. Nama panjang 24 karakter dan tim panjang mengecil di dalam kotak. |
| 11 | Kartu Live reaction di `/config` + URL vMix | ✅ | `019248a` | Dicek dengan headless Chrome lewat CDP (ekstensi Chrome memblokir tab: 'Cannot access a chrome-extension:// URL of different extension'): error per field host 2, 'Host tersimpan.', upload/hapus logo, error 1 MB, tema terang. IG tersimpan ditampilkan dengan '@'. |
| 12 | Verifikasi browser (port 3031) | ✅ | `77b26bb` | Build `next start` di port 3032 (bukan 3031) dengan `.scoreboard` terpisah di scratchpad, headless Chrome via CDP: jam MilkLife berdetik (+8:18 → +8:19), pindah laga aktif mengganti overlay tanpa reload (1 navigasi), laga tanpa host/logo hanya nama tim dan skor, html/body transparan + color-scheme normal, kotak kamera alpha 0. 4 vs 3 host, nama 24 karakter, tim panjang, logo ada/tidak: lihat Task 10. |
| 13 | Docs (README, HANDOFF) | ✅ | commit ini | README: kartu Live reaction, bagian "Overlay live reaction" (Browser input + kolom GT), tabel akses, `.scoreboard/logos/`. |
| 14 | Kartu QR Saweria terpisah | ✅ | lihat log | Tab merah berlabel SAWERIA tetap menyatu dengan pita merah bawah di `background.png`. Kartu QR putih tampil di posisi aslinya pada overlay transparan `/reaction/saweria`, yang dipasang di vMix di atas running text. QR diunggah dari kartu Saweria di `/config` dan berlaku untuk semua laga (tabel `site_images`, migrasi 0008, penyimpanan `.scoreboard/images/`, dan `/api/config/saweria`). Overlay mengecek `/api/reaction/saweria` tiap 15 detik dan kosong jika belum ada QR. 151 test. |
| 15 | Running text donasi Saweria | ✅ | perubahan ini | `/reaction` menampilkan hingga 20 donasi terbaru di pita bawah, termasuk tanpa laga aktif. Teks tambahan dari widget Running Text di dashboard Saweria (`text1`, dipisahkan dengan `\|`) tampil setelah donasi. Opsi `no_amount` menyembunyikan nominal. Perubahan di Saweria tampil dalam sekitar 30 detik. `/api/reaction/donations` mempertahankan data terakhir dari masing-masing endpoint saat endpoint tersebut gagal. Atur `SAWERIA_STREAM_KEY` di lingkungan server. |

Langkah berikutnya: Fase 3 sudah di-push ke `feat/configurable-matches` dan di-deploy (`skorina-gl7h75d6n`, migrasi 0006–0008 jalan di Neon produksi). Sisa: upload QR Saweria di `/config` produksi, cek di vMix asli (transparansi Browser input di atas kamera, dengan urutan `/reaction` beserta running text lalu `/reaction/saweria` di atasnya), PSD GT reaction bila dibutuhkan (di luar cakupan).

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

## Fase 2: sumber per laga, form 3 langkah, URL ramah (siap dikerjakan)

Brainstorming selesai 27 Nov. Semua keputusan ada di spec; ringkasnya:
- Form `/config` 3 langkah: (1) cari jadwal lewat tab ESPN / SportAPI / MilkLife (tempel ID) / Isi manual, (2) sumber skor SportAPI / ESPN / MilkLife / Manual, (3) statistik ESPN / MilkLife / lewati. Edit laga memakai stepper yang sama, langkah bebas diklik.
- Kolom baru `score_source`, `stats_source`, `milklife_match_id`, `milklife_label` (migrasi **0005**; 0004 sudah dipakai kuota).
- Statistik SportAPI **tidak** dipakai (terbatas, tidak live, makan kuota).
- Statistik = katalog layer per sumber (ESPN 23, MilkLife 17, nama layer sama lintas sumber). vMix menerima semua layer sumbernya. GT **teks saja**, bar dinamis tidak dipakai; artwork beda tiap laga, desainer bebas memilih layer. Foto contoh dari user (grafik SMC) hanya contoh.
- Controller hanya menampilkan kartu API yang dipakai laga.
- URL ramah `/config/{ddmmyyyy}/{kompetisi}/{home}-vs-{away}`, `/config/baru`; semua halaman noindex + `robots.txt` disallow.
- Animasi UI operator jadi task terakhir (boleh ditunda).

| # | Task | Status | Commit | Catatan |
| --- | --- | --- | --- | --- |
| 1 | Migrasi 0005 + kolom sumber | ✅ | `b4701fb` | 62 test lulus. File store membaca config lama dengan aturan backfill yang sama. |
| 2 | Validasi + `publicMatch` | ✅ | `340eefe` | 65 test. Form tanpa `scoreSource`/`statsSource` (form lama) menurunkan sumber dari ID. Duplikat = manual. Daftar laga menampilkan sumber skor + statistik. |
| 3 | Adapter skor ESPN | ✅ | `04e45ce` | 70 test. Fixture dipangkas ke header + boxscore (19 KB). POSTPONED → Cancelled sesuai spec. `LiveFixture.id` kini number atau string. |
| 4 | Adapter skor MilkLife | ✅ | `9c16d5e` | 75 test. `fetchMilklifeMatch(id, {venue})` menambah `?collect=lapangan`. Laga 29 Nov kini `hidden: 0`, kategori "women's", roundKat "Semi Final". |
| 5 | `score-service` multi-sumber | ✅ | `4b08182` | 81 test, build OK, smoke test ESPN + MilkLife asli. `pollableKey(match)` dipakai `score-query`. Interval live juga berlaku saat HT (semua sumber). `currentLive` cukup mencocokkan `live.id`. Snapshot `interval` per sumber. |
| 6 | Controller: hanya API yang dipakai | ✅ | `41068e3` | Dicek di browser (build di port 3031): SportAPI 4/4/4, MilkLife 6/6 (tersambung API asli), manual 12 + tautan pengaturan di kartu Laga. Notifikasi memakai label sumber skor + statistik. **Dev server 3030 yang sudah jalan perlu di-restart**: config store di `globalThis` masih versi lama, sehingga laga tampil manual. |
| 7 | Katalog statistik + mapper | ✅ | `efbb161` | 86 test. ESPN punya **23** layer (tabel spec memetakan 23 stat; angka 22 sebelumnya salah hitung), MilkLife 17. Mapper baru `mapEspnLayers` sementara berdampingan dengan `mapEspnStats` lama (dihapus di Task 8). Logika "–" sebelum kickoff / 0 setelah kickoff / possession 100 ada di `buildLayers` (catalog.js). |
| 8 | `stats-query`, vMix, `/stats` | ✅ | `6d68df5` | 86 test, build OK. Dicek: Persib vMix 50 kolom (ESPN 23 layer), laga sementara MilkLife SMC 38 kolom + `/stats` 9 baris tanpa Tekel. `mapEspnStats`, `espnTeams`, `gtFields`, `emptyStats` dihapus; `statRows` memakai `layer`. Kartu vMix di `/config` menampilkan kolom GT sesuai sumber statistik laga aktif. `build.mjs` hanya disesuaikan minimal (ditulis ulang di Task 13). |
| 9 | Pencarian MilkLife + `rankByTeams` | ✅ | `0f0ad94` | 89 test, build OK. Route dicek ke API asli: 200 (dua laga MilkLife), 404, 400. Kompetisi otomatis "Fifa Match Day · Semi Final · Women's" (operator bisa edit). `teamTokens` membuang fc/sc/cf/club/women/putri/wanita/timnas/uNN. |
| 10 | Form 3 langkah | ✅ | `23a9a58` | 91 test, build OK. Dicek di browser (build di 3031): Indonesia vs Bhutan via tab MilkLife → skor + statistik MilkLife (tabel 17 layer) tersimpan; Persib diganti skor ESPN → `/api/score` source espn, ID SportAPI dibuang; validasi "Isi nama kedua tim dulu.". State `.scoreboard` lokal dikembalikan ke semula setelah uji. Tambahan: `scheduleFromResult`/`sourceFromResult` (lib/match.js), `labelField` diekspor; tab awal langkah 1 saat edit = sumber skor laga (tidak memuat ESPN yang tak relevan). |
| 11 | URL ramah `/config` | ✅ | `e16565e` | 95 test, build OK. Dicek di build 3031: redirect `?new=1` → `/config/baru`, `?match=` → path laga, path asing → `/config`; duplikat dapat `-2`, pindah laga/Baru/back/hapus memperbarui URL. `resolveConfigPath` (lib/match.js) dipakai page. Beda dari plan: tidak ada `publicMatch.configPath`; tautan controller cukup ke `/config` (selalu laga aktif), jadi score-service tidak perlu daftar laga. |
| 12 | Noindex | ✅ | `5a3328c` | 97 test, build OK. Dicek di 3031: `X-Robots-Tag: noindex, nofollow, noarchive` di `/scoreboard`, `/config`, `/api/score`, `/robots.txt`; robots.txt `Disallow: /`; meta `robots` + `googlebot` di HTML. |
| 13 | Template PSD per sumber | ⬜ | | |
| 14 | Docs | ✅ | lihat log | 97 test, build OK. README: form 3 langkah, tabel sumber skor, tabel 26 layer ESPN/MilkLife (dicek otomatis terhadap `catalog.js`), URL ramah, noindex, field `/api/score` baru (`source`, `interval`, `quota`), polling per sumber. Bagian PSD masih menjelaskan PSD sekarang (satu file, baris `/stats`); perbarui setelah Task 13. `.env.example`: `ESPN_POLL_SECONDS`, `MILKLIFE_POLL_SECONDS`. `docs/data-flow.md` belum disentuh (di luar plan). |
| 15 | Animasi UI operator | ⬜ | | Detail preset ada di HANDOFF lama `git show 8b62c9b:docs/superpowers/HANDOFF.md` ("Bagian 5, Animasi"). |

### Laga MilkLife

| Laga | MilkLife match ID | Kickoff (WIB) | team1 (kandang) |
| --- | --- | --- | --- |
| Indonesia vs Bhutan | `4bbc36d4-78ac-4e26-9638-b2d87c5cb625` | **29 Nov 2026 19.30** | INDONESIA |
| Bhutan vs Indonesia | `85041da9-3b71-4bb9-aa85-e44b376a390c` | **2 Des 2026 15.30** | BHUTAN |

Event `fifa-match-day`, U-17, venue "Supersoccer Arena". Laga 29 Nov `hidden: 1` (tidak muncul di `/match/schedule`), tetapi `vpertandingan/{id}` bisa dibaca.

### Fakta API (dicek 26–27 Nov)

- **MilkLife** (publik, tanpa key/kuota), base `https://milklifesoccer.com/competition/api`, envelope `{status, code, data}`.
  - Skor `GET /vpertandingan/{id}` (`?collect=lapangan` untuk venue): `uid`, `team1_player`, `team2_player`, `team1score`, `team2score`, `team1_penalty_score`, `team2_penalty_score`, `status` (`0` belum, `5` Running, `6` Finished), `isBreak`, `plandate` (UTC ISO), `roundKat`, `kategori`, `lapangan.nama`. `minutes`/`seconds` selalu 0.
  - Statistik `GET /match/statistik?where[match]={id}&where[name][!]=substitute` (**filter `name` wajib**, tanpa itu 400). `curl -G --data-urlencode`. Hasil `[{keterangan, tim1, tim2}]`; `[]` sebelum kickoff. Label: ACCURATE PASSES, INACCURATE PASSES, TOTAL PASSES, PASS ACCURACY ("84%"), POSSESSION ("64%"), SHOTS ON TARGET, SHOTS OFF TARGET, SHOTS BLOCK, TOTAL SHOOTS, CORNERS, OFFSIDES, KEEPER SAVES, CLEARANCES, INTERCEPTION, FOULS, YELLOWCARD, REDCARD (+ SWITCHPLAYER, STARTMATCH, GOAL, HALFTIME, FULLTIME yang diabaikan). Contoh laga: `ea76a59f-633e-4684-bffd-2c212cf89845`.
- **ESPN** `site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event={id}`: `header.competitions[0].status.type.{name,state,completed}`, `competitors[].{homeAway,score,team.displayName}`, `boxscore.teams[].statistics[].{name,displayValue}` (possession `36.5`, persen lain pecahan `0.9`). Menit (`displayClock`) di summary belum terlihat saat live.
- **SportAPI** (`sportapi.ai/api`, header `X-Api-Key`): fixture punya `kickoff_utc`, `league_name`; `/fixtures/date/{date}` tanpa filter liga/tim; `/fixtures/{id}/stats` terbatas (tanpa possession/corners/red) dan kemungkinan baru ada ±1 jam setelah laga. Tidak ada endpoint cek kuota; setiap panggilan (termasuk error) = 1 request. Kuota Free 2000/hari (1000 mulai 1 Des), 14000/bulan.

## Kondisi repo

- Branch `feat/configurable-matches` sudah di-fast-forward ke `main` (`0d50c52`) dan di-push ke GitHub pada 29 Nov 2026. Vercel tidak terhubung ke git: deploy produksi lewat `vercel --prod` (deploy `skorina-mojp8lozx`, migrasi 0002–0005 jalan di Neon produksi).
- Sisa dari rencana deploy: hapus env `SPORTAPI_FIXTURE_ID` di Vercel bila sudah tidak dipakai (belum dihapus).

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
- **26–27 Nov 2026**: brainstorming Fase 2. Diperluas jadi sumber per laga (SportAPI/ESPN/MilkLife), form 3 langkah, katalog layer statistik, URL ramah, noindex. Spec `362d6f1`, plan `4c06d36`.
- **27 Nov 2026**: warna tema mengikuti skorina.id dan dial kuota SportAPI (`31f5b38` … `1a6f4e4`), migrasi 0004. Tombol skor terkunci di mode otomatis (`d177efd`). Kartu kuota ala sportapi.ai (`bf42446`), migrasi 0004 ditulis ulang jadi `0004_sportapi_quota`.
- **27 Nov 2026**: Task 11 URL ramah (`e16565e`), Task 12 noindex (`5a3328c`), Task 14 docs (commit "Document per-match sources").
- **27 Nov 2026**: tiap laga di daftar `/config`: tanggal + jam (tebal), kompetisi (bila ada), "tim vs tim", "API Skor: …", "API Statistik: …" (tanpa statistik: "–").
- **27 Nov 2026**: bar pil laga di bawah dihapus (pindah laga aktif lewat `/config` → Jadikan aktif). Sisa tombol + mengambang di pojok kanan bawah (`new-match-button.jsx`) ke `/config/baru`. `shortKickoff` dan `ActivateDialog` ikut dihapus karena tidak dipakai lagi.
- **27 Nov 2026**: tiap laga di daftar `/config` selalu punya penanda: badge "Aktif" (isi) atau tombol "Aktif" bergaris seukuran badge (dengan konfirmasi). `ConfirmButton` menerima `size`, `className`, `label`.
- **29 Nov 2026**: home `/` ditata ulang. Kolom kiri: kartu Status (4 tab status satu baris), papan skor gabungan "Home 0 – 0 Away" (status/menit di tengah, tombol −1/+1 di bawah tiap tim, footer menjelaskan kunci mode otomatis + tombol Ubah manual / Kembali ke otomatis), lalu **preview statistik** (`stats/components/stats-preview.jsx`, satu kolom, baris sama dengan grafik `/stats`, refresh 15 detik, berhenti saat tab tersembunyi). Kolom kanan: Kuota SportAPI di atas Feed (ID laga dikecilkan). Laga manual: kolom kiri penuh. `useStats` dipindah ke `stats/components/use-stats.js`; `statsView`/`statText`/`statShare` di `stats/lib/stats.js` dipakai grafik dan preview (test `stats-view.test.js`). Preview dirender page lalu dioper ke `ScoreController` lewat prop `stats`, jadi modul score tidak bergantung ke stats. 100 test lulus, build OK, dicek di browser (gelap/terang, 420 px, data ESPN asli).
- **29 Nov 2026**: menu sidebar "URL vMix" (pintasan ke `/config#vmix`) dihapus atas permintaan user; kartu URL vMix tetap di bawah `/config`.
- **29 Nov 2026**: daftar laga `/config` menulis tanggal kickoff hari ini (WIB) sebagai "Today · 19.00 WIB" (`listKickoffLabel` di `config/lib/match.js`); tanggal lain tetap "29 November 2026 · 19.00 WIB". Label lain (top bar, videotron, pencarian) tidak berubah. 101 test lulus.
- **29 Nov 2026**: tanggal pencarian ESPN/SportAPI tidak lagi reset saat pindah tab sumber. `MatchSearch` melapor lewat `onDateChange`; `ScheduleStep` dan `SourceStep` menyimpan `searchDate` (null = ikut `form.date`, setelah operator geser tanggal = tanggal itu). Tetap reset bila wizard pindah langkah (state hilang saat langkah di-unmount). 101 test lulus, build OK.
- **29 Nov 2026**: push ke `main` + deploy produksi (101 test, build OK; `/api/score`, `/scoreboard`, `/stats`, `/login` 200). Artwork statistik GCS Women's 2026 Indonesia vs Bhutan (KV dari guideline PDF, geometri 1670×941 standar) dibuat di luar repo: `~/Downloads/GCS-Womens-2026-IDN-vs-BHU-statistik.png` (3340×1882), di-upload lewat `/config` per laga.
- **29 Nov 2026**: kolom GT/vMix jadi huruf kecil dengan tanda hubung, sisi dulu: `home-name`, `away-name`, `home-score`, `away-score`, `home-<layer>`/`away-<layer>` (`gtColumn` di `stats/lib/catalog.js`, mis. `PenguasaanBola` → `home-penguasaan-bola`), sama dengan `/api/score?format=vmix`. Layer PSD `npm run gt:psd` ikut (`label-…`, `track-…`, `icon-…`). ID layer di katalog tetap CamelCase. 102 test, build OK. Title GT lama harus di-import ulang.
- **29 Nov 2026**: `/stats` tanpa bar: tiap baris "angka · label · angka" (penguasaan bola "64%", kartu pakai label teks, angka yang unggul tetap disorot warna tim). `groupPositions` jadi satu baris teks per row; PSD `npm run gt:psd` tanpa track dan ikon (33 layer). Preview statistik di `/` tetap pakai bar. 102 test, build OK.
- **29 Nov 2026**: akurasi umpan ESPN dihitung dari `accuratePasses / totalPasses` (Persib 278/323 = 86%, bukan `passPct` 0.9 = 90%); `passPct` hanya cadangan bila hitungan tidak ada atau total 0. 103 test, build OK.
- **29 Nov 2026**: setelah kickoff, penguasaan bola yang belum dikirim sumbernya (atau 0 vs 0) tampil 50% / 50%, bukan "–" (`buildLayers` di `stats/lib/catalog.js`). Sebelum kickoff tetap "–"; persentase lain tetap "–" sampai dikirim. Pemicunya MilkLife Indonesia vs Bhutan yang belum mengirim baris `POSSESSION`. 103 test, build OK.
- **29 Nov 2026**: baris `/stats` mengikuti PSD GT desainer (`~/Downloads/DATA STATISTIC 1920x1080 GT.psd`): Penguasaan Bola, Tembakan, Tembakan Tepat Sasaran, Penyelamatan, Tendangan Sudut, Pelanggaran, **Akurasi Umpan**, **Offside**, Kartu Kuning, Kartu Merah (Umpan (suks.) dan Tekel keluar). Label kapital Arial 24 px, angka di tengah kolom 126 px, garis pemisah di bawah tiap baris, kartu berupa kotak kuning/merah, tanpa sorotan warna tim. Baris tinggi tetap 39 px, ditumpuk di tengah panel (`group` di `stats-layout.js`; `panelPaddingY` dihapus). `statText` memberi "%" juga untuk baris `percent`. Preview statistik di `/` ikut baris baru. `npm run gt:psd` ikut geometri baru (angka rata tengah). 103 test lulus.
- **29 Nov 2026**: `20b3e29` di-push ke `feat/configurable-matches` (push ke `main` ditolak auto mode, belum dilakukan) dan di-deploy `vercel --prod` (`skorina-kxu1rmowx`). `/stats`, `/api/stats`, `/scoreboard`, `/api/score` 200; `/stats` produksi menampilkan 10 baris baru dengan data MilkLife live.
- **29 Nov 2026**: tombol simpan form laga `/config` dipindah ke paling kanan baris tombol (`ml-auto` di `match-wizard.jsx`): "Simpan" saat edit, "Lewati statistik" + "Buat pertandingan" di langkah terakhir laga baru. Tombol lain (Kembali, Langkah berikutnya, Jadikan aktif, Duplikat, Hapus) tetap di kiri. Artwork statistik dicek: tabel `match_artwork` Neon kosong, endpoint artwork produksi 404, fitur upload dibiarkan. Test lulus, dicek di browser.
- **30 Nov 2026**: statistik ikut berhenti setelah laga selesai, seperti skor. `matchFinished` (`score-service.js`): laga bersumber selesai bila feed `finished` untuk fixture yang sama; laga tanpa sumber skor bila status manual FT. `getStats` mengecek `isMatchFinished` (`score-query.js`) hanya saat cache 20 detik basi; setelah selesai, sumber diambil sekali lagi lalu hasil itu dipakai terus (per instance). Hasil error tetap dicoba ulang. 105 test, build OK, dicek dengan script (fetch ESPN berhenti setelah satu pembacaan pasca-FT).
- **2 Des 2026**: kolom vMix kini bernama persis seperti field GT, yaitu nama layer + `.Text` (`home-score.Text`, `home-penguasaan-bola.Text`, …) di `/api/stats?format=vmix` dan `/api/score?format=vmix` (`vmixField` di `catalog.js`, `toVmixScoreRow` di `vmix-stats.js`). Penyebabnya: Auto mapping vMix hanya mencocokkan nama yang persis sama (termasuk `.Text`); tanpa itu vMix jatuh ke urutan kolom, sehingga nilai masuk ke field yang salah (penguasaan bola tampil tanpa "%"). Layer PSD tetap tanpa `.Text`. Angka kiri `/stats` dan PSD `npm run gt:psd` rata kiri, angka kanan rata kanan. 105 test lulus, build OK. `npm run gt:psd` butuh `PYTHON=` venv dengan Pillow + numpy. Di-push ke `feat/configurable-matches` dan di-deploy `vercel --prod` (`skorina-2cf3803jc`); `/api/stats?format=vmix` produksi sudah memakai kolom `.Text`.
- **2 Des 2026**: daftar laga `/config` tidak lagi memotong kompetisi dan "tim vs tim" dengan "…"; teks panjang pindah baris (`break-words text-pretty` di `match-list.jsx`). Dicek di browser dengan "Garuda Championship Series Women's 2026 - Match #2".
- **2 Des 2026**: Bhutan vs Indonesia (MilkLife) membeku di FT 0–0 sejak 15.28 WIB, sebelum kickoff: MilkLife sempat mengirim status selesai, polling skor berhenti permanen (`finished`), dan statistik ikut membeku di angka 0 (`getStats` memakai hasil final). Sumber tanpa kuota (MilkLife, ESPN) kini tetap dicek tiap 30 detik setelah FT (`recheckAfterFinish` di `score-service.js`, opsi `recheckFinished` di `claimPoll` kedua store); status yang kembali LIVE menghapus `finished` dan statistik lanjut. SportAPI tetap berhenti setelah FT. 109 test lulus. Di-deploy (`skorina-kpck4kin8`); produksi langsung pulih ke LIVE dan statistik MilkLife masuk.
- **2 Des 2026**: menit dan status babak. Menit MilkLife dihitung di `milklife-match.js` dari `starttime` (kickoff babak 1) dan `kickofTime` (kickoff babak 2; dianggap babak 2 bila selisihnya ≥ 40 menit), dengan tambahan waktu "45+N"/"90+N"; lebih dari +15 = tanpa menit. Isi `kickofTime` selama babak 1 dan `isBreak` saat HT belum pernah direkam live. `liveClock` (`score/lib/periods.js`) memberi babak dan menit untuk semua sumber yang punya menit; di `/` dan `/scoreboard` keduanya tampil terpisah dari badge Live (permintaan user: jangan digabung). Detik ("87:23", tambahan waktu terpisah "90:00 +3:05", ESPN/SportAPI "90' +4"; menit > 90 tanpa "+" = "Perpanjangan waktu 1/2", hanya ESPN/SportAPI karena MilkLife tidak mengirim jam mulai perpanjangan) berjalan di browser lewat `useLiveClock` dari `live.clockStart` (hanya MilkLife); ESPN/SportAPI tetap "88'". Jam PC harus tepat. Mode manual tetap tanpa menit. Kolom vMix tidak berubah. 114 test lulus, build OK, dicek saat Bhutan vs Indonesia live. Belum di-deploy. Dev server 3030 sempat menampilkan "Pertandingan selesai" karena prosesnya memakai store lama di `globalThis` (sebelum `c0f3297`): restart dev server setelah store berubah.
- **2 Des 2026**: label babak dan status memakai singkatan siaran (permintaan user): `1ST`, `2ND`, `ET1`, `ET2`, `HT`, `FT`, `AET`, `PENS` (`score/lib/periods.js`), di `/`, `/scoreboard`, dan pencarian MilkLife. Pra-laga, Live, Ditunda, dst. tetap. Menggantikan "Babak 1/2", "Perpanjangan waktu 1/2", "Babak pertama selesai", dan "Pertandingan selesai" di catatan sebelumnya.
- **2 Des 2026**: peringatan hydration `cz-shortcut-listen` (ekstensi ColorZilla menambah atribut ke `<body>`) diredam dengan `suppressHydrationWarning` di `<body>` (`src/app/layout.js`); hanya berlaku untuk atribut `<body>`, mismatch di komponen tetap terlihat.
- **2 Des 2026**: rekaman akhir laga MilkLife (Bhutan vs Indonesia, 0–0). `durasi` berubah 49 → 96 pada 17.26.32 WIB (50:58 setelah `kickofTime`, cocok dengan menit 96) sementara `status` tetap 5; `status` 6 baru menyusul 17.28.48 WIB dengan `endtime` terisi. App lokal pindah ke FT sendiri (file state 17.29). `durasi` mungkin dipakai untuk menghentikan jam lebih awal, tapi baru satu pengamatan di akhir babak 2; perilakunya di akhir babak 1 belum direkam. Belum ada perubahan kode.
- **3 Des 2026**: menit/detik, label babak `1ST`/`2ND`/`FT`, dan perbaikan warning hydration di-push ke `feat/configurable-matches` (`1978586`) dan di-deploy `vercel --prod` (`skorina-60idegjb0`). 114 test lulus, build OK, tanpa migrasi baru. `main` belum diperbarui. Jam berjalan belum dicek di produksi karena tidak ada laga live. Input tambahan waktu +1 sampai +10 tidak dibuat (user: "ga usah").
- **10 Des 2026**: sumber baru **ASEAN United FC** (aseanutdfc.com, situs resmi Shopee Cup/Hyundai Cup, data Opta) untuk skor dan statistik, karena Lion City Sailors vs Persib (Shopee Cup Grup B, 10 Des 18.30 WIB) tidak ada di ESPN maupun SportAPI. SofaScore (403) dan FotMob (`matchDetails` 401 tanpa token situs) sengaja memblokir skrip, jadi tidak dipakai dan tidak diakali. Situsnya tanpa API JSON, jadi HTML yang diparse (`score/mappers/asean-page.js`). ID disimpan sebagai `{turnamen}/{match}` (kolom `asean_match_id`, `asean_label`, **migrasi 0006**). Skor dari tab `/match/{id}/stats` (`no-store`, dibaca tiap 5 detik dan dipakai bersama skor dan statistik lewat `fetchAseanPage`); status dari `/details` (Cloudflare `s-maxage=300`, dibaca paling sering sekali semenit), jadi HT/FT bisa telat sampai 5 menit dan menit tidak dikirim. Skor di fragmen saat details masih menunjukkan jam kickoff dibaca LIVE. HTTP 403/429 → berhenti 5 menit. Statistik 12 layer; total tembakan = on + off + blocked (cocok dengan Shot Accuracy situs), kartu tidak dipakai (situs menulis "unavailable"). Format status live (menit, HT) di `/details` belum pernah terlihat; parser menebak "67'", "45+2'", "HT". Form: tab **ASEAN United FC** (tempel URL laga) di langkah 1 dan pilihan sumber di langkah 2–3. Kompetisi otomatis = nama resmi dari slug URL + sponsor, tahun, dan fase dari judul halaman ("ASEAN Club Championship Shopee Cup 2026 · Group B", pilihan user); lebih dari 60 karakter → tanpa nama resmi. Nama tim tetap versi pendek dari header laga ("Persib"); nama resmi ("Persatuan Sepakbola Indonesia Bandung") ada di judul halaman bila nanti diminta. 122 test lulus, build OK, dicek di build 3031 dengan URL asli (pilih → simpan → aktif → `/api/score` source `asean` Scheduled, `/api/stats` 12 layer "–", controller kartu Feed ASEAN United FC). State `.scoreboard` lokal dikembalikan setelah uji. Belum di-deploy saat dicatat.
- **10 Des 2026**: brainstorming Fase 3 **Live Reaction** selesai. Spec ditulis di `docs/superpowers/specs/2026-12-10-live-reaction-design.md`. Latar 3840×2160 diambil dari layer PSD desainer ke `public/reaction/background.png`. Plan ditulis di chat baru.
- **10 Des 2026**: Fase 3 Live Reaction dikerjakan (Task 1–13, `10d738c` … commit docs). `/reaction` 3840×2160 transparan, `/api/reaction(?format=vmix)` 17 kolom, kartu "Live reaction" di `/config`, migrasi 0007 (`matches.hosts`, `match_logos`). Penyimpangan dari plan: origin logo dari header Host (`requestOrigin`), efek faux bold PSD ditiru dengan stroke + letter-spacing, nama home x 1427 dan bayangan nama tim mengikuti mockup. Ekstensi Chrome (claude-in-chrome) diblokir ekstensi lain di tab, jadi UI dicek dengan headless Chrome via CDP. 145 test, build OK.
- **10 Des 2026**: menu sidebar operator **Live reaction (tab baru)** (ikon kamera video) ke `/reaction`, di bawah Videotron. Teks konfirmasi pindah laga aktif menyebut overlay live reaction.
- **10 Des 2026**: kartu **URL vMix** di `/config` dikelompokkan jadi Skor, Statistik, dan Live reaction (dikerjakan Codex CLI atas permintaan user, direview Claude). Kolom GT live reaction (`reactionColumns`, 17) tampil di grup Live reaction.
- **10 Des 2026**: tiap baris host di kartu Live reaction punya dropdown **Pilih host…** berisi semua host yang pernah disimpan di laga mana pun (unik per IG, `hostRoster` di `config/lib/hosts.js`); memilih mengisi nama dan IG, input tetap bisa diketik untuk host baru. Tanpa tabel baru. 146 test.
- **10 Des 2026** (via Codex CLI): nama tim di `/reaction` rata kanan (home, tepi x 1644) dan rata kiri (away, tepi x 2217), `FitText` punya prop `align`. Logo tim maksimal 4 MB (sama dengan artwork).
- **10 Des 2026**: jarak nama tim ke skor disamakan dan dirapatkan ±24 px: tepi nama home x 1668, away x 2169 (179 px dari pusat skor 1847/1990 di kedua sisi).
- **10 Des 2026**: QR Saweria dipisah dari overlay live reaction (Task 14 Fase 3), dikerjakan Codex CLI dan direview Claude. Render dicek dengan headless Chrome lewat `next start` di port 3032 dengan store di scratchpad.
- **10 Des 2026**: Fase 3 (live reaction, QR Saweria, running text donasi + teks tambahan Saweria `text1`, perbaikan warning `<script>` di root layout lewat `InlineScript`) di-push ke `feat/configurable-matches` (`8b6a448`) dan di-deploy `vercel --prod` (`skorina-gl7h75d6n`). `SAWERIA_STREAM_KEY` sudah ada di env Production. Produksi: `/reaction`, `/reaction/saweria`, `/api/reaction/donations` (2 donasi, 6 teks), `/api/reaction?format=vmix`, `/api/score`, `/login` 200. QR Saweria produksi belum diupload. `main` belum diperbarui.
- **10 Des 2026**: `/stats` ditata ulang mengikuti mockup desainer baru `~/Downloads/Statistic Board.psd` (artwork Shopee Cup Lion City vs Persib). Geometri `stats-layout.js` kini 1920×1080 (sebelumnya 1670×941; artwork lama tetap lolos cek rasio): skor Nunito Sans Black **putih solid** 117 px tanpa gradien/bayangan (pusat x 641/1277, baseline 297), angka statistik rata tengah di x 697/1223,5 (sebelumnya rata tepi), label di x 960, baris tiap 44,8 px (baseline 416 … 819), garis pemisah 1 px yang memudar di kedua ujung (x 643–1269), kotak kartu 57×26 di atas baseline, faux bold = stroke + letter-spacing 1 px (skor 2 px). Dibandingkan per piksel dengan render PSD: selisih ≤3 px (skor di mockup memakai huruf "O", jadi lebih lebar dari angka). `gt:psd` ikut geometri baru (skala dari `artwork.width`, angka rata tengah); kotak tebakan latar generik dan garis panduan di kartu artwork `/config` memakai `scoreBoxes.box`. 163 test.
- **10 Des 2026**: layout `/stats` baru (`71a7a4c`) di-push ke `feat/configurable-matches` dan di-deploy `vercel --prod` (`skorina-ezatudj1v`). Produksi `/stats` (skor Nunito putih 117 px), `/api/stats`, `/api/score`, `/reaction`, `/login` 200.
- **10 Des 2026**: **artwork skor** + halaman output **`/score`**. Template dari user: `~/Downloads/021226 - SCORE 1920x1080.psd` (layer `home-score`/`away-score` Bebas Neue 268 px faux bold, pusat x 794,6/1143,6, baseline 647,7; panel, nama tim "LION CITY SAILORS vs PERSIB BANDUNG", dan titik dua ada di artwork). `match_artwork` dapat kolom `kind` (`stats`/`score`) dengan PK (match_id, kind) lewat **migrasi 0009** (ditulis manual karena drizzle-kit tidak tahu nama PK lama `match_artwork_pkey`); baris lama otomatis `stats`. Store `artwork/saveArtwork/removeArtwork(id, …, kind = 'stats')`, file store menyimpan `.scoreboard/artwork/{id}-score` dengan field `scoreArtworkType/UpdatedAt`. Route `/api/config/matches/[id]/score-artwork` memakai factory `config/routes/artwork-route.js` yang juga dipakai route artwork statistik. `publicMatch.scoreArtworkUrl`. `ArtworkCard` punya prop `kind`; kartu "Artwork skor" tampil di atas kartu statistik di `/config`. Menu sidebar "Grafik skor (tab baru)", URL vMix `/score` di grup Skor, skrip tema melewati `/score`. Tanpa artwork: latar generik (panel, nama tim, titik dua). Artwork contoh tanpa angka hasil ekspor PSD: `~/Downloads/Shopee-Cup-2026-LCS-vs-Persib-skor.png`. 165 test, build OK; dicek di `next start` 3032 dengan `.scoreboard` salinan di scratchpad: upload 200, GET 404→200, render 2:0 cocok dengan PSD (selisih ≤4 px karena PSD memakai huruf "o"), hapus → latar generik, artwork statistik tetap. Dev server 3030 perlu di-restart (store lama masih di memori). Belum di-deploy.
- **10 Des 2026**: `/score` kini menggambar **nama tim di atas skor** (posisi layer nama PSD: baseline 326, Montserrat ExtraBold 31 px pengganti Proxima Nova, "vs" 22 px huruf kecil, dipadatkan di atas 700 px) dan **status di bawah skor** (baseline 735, 30 px): jadwal kickoff sebelum laga, lalu `scoreStatus` di `score/lib/periods.js` memakai `reactionClock` ("second half · 67 : 12 +2:15", "half-time", "full-time"), jam berdetik lewat `useClockNow`. Artwork skor tidak lagi berisi nama tim: `~/Downloads/Shopee-Cup-2026-LCS-vs-Persib-skor.png` diekspor ulang tanpa layer nama. Garis panduan kartu Artwork skor menandai nama, angka, dan status. Latar generik tanpa baris nama. 166 test, build OK, dicek di `next start` 3032 (FT 2–0 dan laga terjadwal).
- **10 Des 2026**: atas permintaan user, nama dan angka `/score` mengapit "vs" dan titik dua: nama home rata kanan (tepi 930) dan away rata kiri (992) di kiri-kanan "vs" (x 960); angka home rata kanan dan away rata kiri dengan ujung glyph di 837 / 1092 seperti PSD (tepi box 845 / 1085 karena side bearing Bebas ±8 px), jadi skor dua digit melebar ke luar. Nama lebih dari 318 px dipadatkan ke arah "vs". Dicek di 3032 (2:0 FT, "LION CITY SAILORS vs PERSIB" terjadwal).
- **10 Des 2026**: baris kartu kuning/merah `/stats` (dan preview di `/`) kini selalu tampil (`always: true` di `statRows`), berisi "–" bila sumber tidak mengirim kartu. Pemicunya ASEAN United FC: tab stats menulis "unavailable". Data kartu sebenarnya ada di tab `/match/{id}/commentary?page=N` (ikon `yellow-card.svg`, teks "X (Tim) is shown the yellow card", 10 entri per halaman, Cloudflare `s-maxage=300`), tapi user memilih "–" daripada membaca 6–10 halaman commentary tiap menit dengan jeda 5 menit. Layer vMix/GT tidak berubah. 167 test.
- **10 Des 2026**: `/score` + artwork skor + baris kartu di-push dan di-deploy (`skorina-hxy5fd89p`, migrasi 0009 jalan di Neon produksi). Lalu atas permintaan user, menu sidebar "Videotron" (ikon monitor) diganti jadi "Grafik skor (tab baru)" ke `/score`; `/scoreboard` tidak lagi di sidebar, tetap ada di kartu URL vMix.
