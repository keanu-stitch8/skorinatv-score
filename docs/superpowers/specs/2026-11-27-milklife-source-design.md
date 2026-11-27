# Fase 2: sumber data per laga (SportAPI, ESPN, MilkLife), form 3 langkah, URL ramah

Status: disetujui user 27 Nov 2026. Tenggat: laga Indonesia vs Bhutan 29 Nov 2026 19.30 WIB (MilkLife).

## Tujuan

Operator membuat laga lewat form 3 langkah: cari jadwal, pilih sumber skor, pilih sumber statistik (opsional). Skor bisa dari SportAPI, ESPN, MilkLife, atau manual. Statistik bisa dari ESPN atau MilkLife. vMix menerima semua layer statistik yang tersedia di sumbernya.

## 1. Data dan validasi

Migrasi `0005` di tabel `matches`:
- `milklife_match_id text`, `milklife_label text`
- `score_source text not null default 'manual'`: `manual | sportapi | espn | milklife`
- `stats_source text`: `espn | milklife | null`
- Backfill: `score_source='sportapi'` bila `sportapi_fixture_id` terisi, `stats_source='espn'` bila `espn_event_id` terisi.

`parseMatchInput`:
- `scoreSource` wajib salah satu nilai di atas. Selain `manual`, ID penyedianya wajib ("Pilih laga ESPN untuk sumber skor.").
- `statsSource` opsional. Bila diisi, ID-nya wajib.
- ID MilkLife UUID ("ID laga MilkLife harus UUID."). SportAPI/ESPN tetap angka.
- ID penyedia yang tidak dipakai skor maupun statistik dibuang (null) saat simpan.

`publicMatch` menambah `scoreSource`, `statsSource`, `configPath`. `sportapi`/`espn` boolean tetap ada, diturunkan dari sumber (`sportapi = scoreSource==='sportapi'`, `espn = statsSource==='espn'`), ditambah `milklife`.

Pencarian (semua di belakang route guard):
- `/api/config/search/espn?date=` dan `/sportapi?date=` tetap, hasil memuat `{id, home, away, league, kickoffUtc}`.
- Baru `/api/config/search/milklife?id=<uuid>` → `{id, home, away, kickoffAt, competition, venue, status}`, 404 bila tidak ada. Nama tim title-case.

## 2. Form 3 langkah (`/config`)

- Stepper (1) Jadwal → (2) Skor → (3) Statistik. Laga baru: berurutan (Lanjut, Lewati di langkah 3, Buat pertandingan). Edit: semua langkah bisa diklik, Simpan selalu ada. Error server membuka langkah yang bersangkutan. Kartu artwork dan vMix tetap di bawah.
- Langkah 1: tab ESPN (default, langsung tampil per tanggal) | SportAPI (tombol Cari, 1 kuota) | MilkLife (tempel ID + Cek) | Isi manual. Memilih laga mengisi kartu Detail laga (nama + warna tim, kompetisi, tanggal, jam; semua bisa diedit) dan menyimpan ID penyedia. Chip "Dari ESPN · #id".
- Langkah 2: kartu pilihan SportAPI / ESPN / MilkLife / Manual, dengan catatan singkat (kuota, menit, HT manual MilkLife). Default = sumber langkah 1 (Isi manual → Manual). Sumber tanpa ID membuka panel cari di sumber itu dengan tanggal langkah 1, diurutkan kecocokan nama tim, teratas berlabel "Paling cocok". Memilih di sini hanya menyimpan ID.
- Langkah 3: ESPN / MilkLife / Tanpa statistik, mekanisme sama. Default = sumber langkah 1 atau 2 bila ESPN/MilkLife. Menampilkan tabel "Layer vMix tersedia" (no, label, `Home_…`, `Away_…`, contoh nilai) dengan tombol salin.
- Komponen: `match-wizard.jsx`, `schedule-step.jsx`, `source-step.jsx` (langkah 2 dan 3), `match-search.jsx` (dari `source-picker`), `milklife-lookup.jsx`, `stats-layers.jsx`; fungsi murni `lib/team-match.js`. `match-form.jsx` dan `source-picker.jsx` dihapus.

## 3. Skor dari tiga sumber

- `score-service`: `scoreSource(match)` → `{kind, id}` menggantikan `fixtureOf`. `pollFixture` meneruskan ke `pollSportApi` (kode sekarang), `pollEspn`, `pollMilklife`. Manual tidak polling. Lease, `claimPoll`, `savePoll`, mode auto/manual tidak berubah. `currentLive` mencocokkan sumber + ID.
- Semua adapter menghasilkan `live = {id, home, away, status, minute, homeTeam, awayTeam}`.

| | SportAPI | ESPN | MilkLife |
| --- | --- | --- | --- |
| Endpoint | `/fixtures/{id}` | `soccer/all/summary?event={id}` | `/competition/api/vpertandingan/{id}` |
| Kuota | ya | tidak | tidak |
| Interval LIVE/HT | 6 dtk `SPORTAPI_POLL_SECONDS` | 10 dtk `ESPN_POLL_SECONDS` | 5 dtk `MILKLIFE_POLL_SECONDS` |
| Lainnya | 30 dtk | 30 dtk | 30 dtk |
| Menit | ada | `status.displayClock` bila ada, else null | null |

- Status ESPN: `state pre`→Scheduled, `STATUS_HALFTIME`→HT, `state in`→LIVE, `STATUS_FINAL_PEN`→PENS (skor adu penalti dari `shootoutScore`), `STATUS_FINAL_AET`→AET, `state post` lainnya→FT, `STATUS_POSTPONED|CANCELED|ABANDONED`→Cancelled.
- Status MilkLife: `0`→Scheduled, `5`+`isBreak=1`→HT, `5`→LIVE, `6`→FT (PENS bila ada skor penalti), lainnya status terakhir. `team1` = kandang.
- `finished` saat FT/AET/PENS/Cancelled. Error dalam bahasa Indonesia per sumber. `SPORTAPI_KEY` hanya disyaratkan untuk SportAPI. Snapshot menambah `source`.
- Controller: hanya kartu API yang dipakai yang tampil. Kartu Feed berjudul sesuai sumber dan tidak tampil di laga manual. Kartu Kuota SportAPI hanya di laga `scoreSource=sportapi`. Kartu yang tersisa melebar.
- Risiko: menit ESPN di summary belum terlihat saat live; deteksi HT MilkLife belum terverifikasi (operator bisa tekan HT); status MilkLife bergantung admin.

## 4. Statistik: katalog per sumber, GT teks saja

Grafik ditayangkan sebagai title GT vMix dari PSD per laga. Hanya teks yang terhubung data, jadi bar dinamis tidak dipakai. Desainer bebas memilih layer.

Katalog berurutan (`stats/lib/catalog.js`). Nama layer sama lintas sumber:

| # | Layer | ESPN `name` | MilkLife `keterangan` |
| --- | --- | --- | --- |
| 1 | PenguasaanBola % | possessionPct | POSSESSION |
| 2 | Tembakan | totalShots | TOTAL SHOOTS |
| 3 | TepatSasaran | shotsOnTarget | SHOTS ON TARGET |
| 4 | TembakanMeleset | – | SHOTS OFF TARGET |
| 5 | TembakanDiblok | blockedShots | SHOTS BLOCK |
| 6 | AkurasiTembakan % | shotPct | – |
| 7 | Penyelamatan | saves | KEEPER SAVES |
| 8 | SepakPojok | wonCorners | CORNERS |
| 9 | Offside | offsides | OFFSIDES |
| 10 | Pelanggaran | foulsCommitted | FOULS |
| 11 | KartuKuning | yellowCards | YELLOWCARD |
| 12 | KartuMerah | redCards | REDCARD |
| 13 | Umpan | totalPasses | TOTAL PASSES |
| 14 | UmpanSukses | accuratePasses | ACCURATE PASSES |
| 15 | UmpanGagal | – | INACCURATE PASSES |
| 16 | AkurasiUmpan % | passPct | PASS ACCURACY |
| 17 | AkurasiUmpanSilang % | crossPct | – |
| 18 | AkurasiUmpanPanjang % | longballPct | – |
| 19 | Tekel | totalTackles | – |
| 20 | TekelSukses | effectiveTackles | – |
| 21 | AkurasiTekel % | tacklePct | – |
| 22 | Intersepsi | – | INTERCEPTION |
| 23 | Sapuan | totalClearance | CLEARANCES |
| 24 | SapuanSukses | effectiveClearance | – |
| 25 | GolPenalti | penaltyKickGoals | – |
| 26 | TendanganPenalti | penaltyKickShots | – |

- ESPN mengirim persen sebagai pecahan (`0.9`) kecuali possession (`36.5`). MilkLife mengirim string `"84%"`. Mapper menormalkan ke angka 0–100.
- Format: persen `64%`, possession dibulatkan dan berjumlah 100, hitungan angka bulat. Sebelum ada data `–`. Begitu ada data, hitungan yang belum terkirim = 0. MilkLife `[]` sebelum kickoff.
- `stats-query`: pilih adapter dari `statsSource`, cache 20 dtk per sumber+ID. `getStats()` → `{source, layers: [{key, label, home, away}]}` (hanya layer sumber itu).
- JSON vMix (`/api/stats?format=vmix`): `Nama_Home`, `Nama_Away`, `Skor_Home`, `Skor_Away`, lalu `Home_<Layer>`/`Away_<Layer>` semua layer sumber, urut katalog. Laga tanpa sumber: hanya nama dan skor. `Umpan` kini angka saja (dulu `323(278)`).
- Halaman `/stats` tidak dirombak: tetap menggambar baris yang ada sekarang, dari sumber mana pun, dan baris tanpa data ditiadakan. Untuk pratinjau, bukan siaran.
- `npm run gt:psd` menghasilkan `dist/Skorina-Statistik-ESPN.psd` dan `dist/Skorina-Statistik-MilkLife.psd`: hanya layer teks (`Nama_*`, `Skor_*`, `Home_/Away_` katalog, contoh nilai), tanpa artwork dan `Track_`.

## 5. URL ramah dan noindex

- Route `src/app/(operator)/config/[[...slug]]/page.js`: `/config` (laga aktif), `/config/baru`, `/config/{ddmmyyyy}/{kompetisi}/{home}-vs-{away}`. Contoh `/config/25112026/afc-champions-league-two/persib-bandung-vs-fc-seoul`.
- Slug dihitung dari data (tanggal WIB, huruf kecil, aksen dibuang, non-alfanumerik → `-`, kompetisi kosong → `tanpa-kompetisi`). Tidak disimpan. Laga kembar: akhiran `-2`, `-3` menurut urutan dibuat. Fungsi `matchPath(match, matches)` di `config/lib/match.js`.
- Setelah Simpan, `router.replace` ke path baru. `?match=<uuid>` dan `?new=1` dialihkan. Path yang tidak cocok → `/config`.
- `src/app/robots.js` (`Disallow: /`), metadata root `robots: {index: false, follow: false, nocache: true}`, header `X-Robots-Tag: noindex, nofollow, noarchive` untuk `/:path*` di `next.config.mjs`.

## 6. Animasi UI operator (terakhir, boleh ditunda)

Sesuai keputusan sebelumnya di HANDOFF: GSAP + `@gsap/react`, preset di `src/components/shell/motion.js`, hanya `/` dan `/config`, `prefers-reduced-motion` → fade.

## Test

`node --test` + PGlite, fixture respons asli di `test/fixtures/` (ESPN summary Persib `401912753`, MilkLife `vpertandingan` dan `statistik` laga SMC `ea76a59f-…`): adapter skor ESPN/MilkLife (semua status, penalti, ID tidak cocok), mapper statistik (sebelum kickoff, persen, possession 100), `parseMatchInput`, migrasi 0005 (backfill Persib), `matchPath` (kembar), `rankByTeams`, kolom vMix per sumber, robots.

## Di luar cakupan

Daftar laga MilkLife per event (cukup tempel ID), statistik SportAPI (terbatas, tidak live, makan kuota), bar statistik dinamis di GT, input statistik manual.
