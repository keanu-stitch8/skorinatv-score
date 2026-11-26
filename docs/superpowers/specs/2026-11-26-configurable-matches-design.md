# Skorina TV: pertandingan yang bisa dikonfigurasi

Tanggal: 26 November 2026
Status: disetujui di percakapan, menunggu review spec

## Tujuan

App saat ini hanya untuk Persib vs FC Seoul. Nama tim, tanggal, fixture SportAPI, event ESPN, artwork statistik, dan kolom vMix (`Skor_Persib`, `Seoul_Umpan`) ditulis langsung di kode. Setelah perubahan ini, app bisa dipakai untuk setiap episode podcast live reaction tanpa mengubah kode. Operator membuat pertandingan di panel, memilih satu yang aktif, dan semua output vMix mengikuti laga aktif tersebut.

Kasus pertama yang harus jalan: Timnas Putri Indonesia vs Bhutan di Kudus, 29 November dan 2 Desember 2026. Kedua laga tidak ada di SportAPI maupun ESPN, jadi harus bisa berjalan penuh secara manual.

## Keputusan

| Topik | Keputusan |
| --- | --- |
| Jumlah laga | Banyak pertandingan tersimpan, **satu aktif**. URL vMix tetap sama. |
| Artwork statistik | Upload per pertandingan di panel, disimpan di Neon (lokal: `.scoreboard/`). |
| Kolom vMix GT | Generik: `Nama_Home`, `Skor_Home`, `Home_Tembakan`, `Away_Umpan`, dan seterusnya. |
| Sumber data | Opsional per laga. Operator menekan **Cari**, lalu memilih laga dari daftar SportAPI atau ESPN. |
| Statistik tanpa ESPN | Tampil "–". Tidak ada input statistik manual. |
| Struktur | Tiga modul: `config`, `score`, `stats`. `stats` tidak punya controller. |
| UI operator | Gaya dashboard kaca seperti template Havena: dibangun ulang dengan shadcn + Tailwind, tanpa menyalin kode atau aset template. |

Di luar cakupan: beberapa laga live bersamaan, input statistik manual, login per pengguna, dan perubahan tampilan output siaran selain nama, warna, dan artwork.

## Struktur modul

```
src/modules/
  config/                 pertandingan + koneksi API
    lib/match.js          format kickoff WIB, validasi input pertandingan
    lib/artwork.js        validasi PNG/JPEG (magic bytes, ukuran, rasio)
    stores/               postgres-store.js, file-store.js
    services/             config-service.js (CRUD, set aktif, duplikat)
    search/               sportapi-search.js, espn-search.js
    queries/              config-query.js (server-only, pilih store)
    components/           halaman /config, form, dialog cari, pil laga
  score/                  skor live (pindahan modul scoreboard sekarang)
    api/sportapi.js
    lib/periods.js        label status (dari lib/match.js sekarang)
    mappers/fixture.js
    services/score-service.js
    stores/               postgres-store.js, file-store.js (per match ID)
    queries/score-query.js
    components/           controller operator, output videotron, use-score.js
  stats/                  statistik, tanpa controller
    api/espn.js
    lib/stats.js, lib/stats-layout.js
    mappers/espn-stats.js, mappers/vmix-stats.js
    queries/stats-query.js
    components/           stats-graphic.js, latar generik
src/components/
  shell/                  kerangka operator: top bar, sidebar, pil laga, tema
```

Aturan dependensi satu arah: `score` dan `stats` membaca laga aktif dari `config`. `stats` membaca skor lewat API publik `score` (`getScore`, `useScore`), sedangkan `score` tidak pernah mengimpor `stats`. `config` tidak mengimpor `score` atau `stats`, kecuali client API (`score/api`, `stats/api`) untuk pencarian dan geometri artwork (`stats/lib/stats-layout.js`).

## Data

### Pertandingan

Tabel baru `matches`:

| Kolom | Tipe | Keterangan |
| --- | --- | --- |
| `id` | uuid PK | `defaultRandom()` |
| `home_name`, `away_name` | text | Wajib, 1–40 karakter |
| `home_color`, `away_color` | text | `#RRGGBB`, default `#2F6BFF` dan `#E5364D` |
| `competition` | text | Opsional, maks 60 karakter |
| `kickoff_at` | timestamptz | Wajib. Form mengisi tanggal + jam WIB. |
| `sportapi_fixture_id` | text null | Angka. Kosong berarti skor manual. |
| `sportapi_label` | text null | Nama laga dari SportAPI saat dipilih, untuk verifikasi operator |
| `espn_event_id` | text null | Angka. Kosong berarti statistik "–". |
| `espn_label` | text null | Nama laga dari ESPN saat dipilih |
| `created_at`, `updated_at` | timestamptz | |

Tabel `match_artwork` (dipisah supaya daftar pertandingan tidak memuat byte gambar): `match_id` PK FK `matches.id` `ON DELETE CASCADE`, `content` bytea, `content_type`, `width`, `height`, `updated_at`.

Tabel `active_match`: satu baris (`id = 1`, `match_id` FK, `ON DELETE RESTRICT`).

### Skor

Kolom kunci `scoreboards.match_date` diganti `match_id` (uuid, FK `matches.id`, `ON DELETE CASCADE`). Semua kolom lain tetap. Baris skor dibuat saat laga pertama kali dibaca. Laga tanpa `sportapi_fixture_id` selalu diperlakukan sebagai mode manual (mode efektif), apa pun isi kolom `mode`.

### Migrasi 0002

1. Buat `matches`, `match_artwork`, dan `active_match`.
2. Isi Persib Bandung vs FC Seoul (ID tetap di migrasi, kickoff 2026-11-25 19.15 WIB, AFC Champions League Two, fixture `18612737`, ESPN `401912753`) dan jadikan aktif.
3. Ubah baris `scoreboards` `match_date = '2026-11-25'` ke ID Persib, rename kolom, tambah FK. Baris dengan tanggal lain dihapus.

Artwork Persib tidak diisi oleh migrasi karena SQL tidak bisa membaca file. Bila perlu, operator meng-upload `public/stats/background.png` lewat `/config`.

### Mode lokal (tanpa `DATABASE_URL`)

`.scoreboard/config.json` menyimpan `{ matches: [...], activeId }`. Artwork disimpan di `.scoreboard/artwork/<id>`, skor di `.scoreboard/<matchId>.json`. Saat pertama jalan tanpa file config, app membuat laga Persib yang sama seperti migrasi supaya perilakunya tidak berubah. File skor lama `.scoreboard/2026-11-25.json` di-rename ke `<id Persib>.json`.

### Environment

Tetap dipakai: `SPORTAPI_KEY`, `SPORTAPI_POLL_SECONDS`, `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `OPERATOR_PASSWORD`.
Dihapus: `SPORTAPI_FIXTURE_ID` dan `ESPN_EVENT_ID`. Isinya pindah ke form.

## Alur data

### Pertandingan aktif

`getActiveMatch()` membaca laga aktif dan menyimpannya di memori 2 detik per instance. Perubahan dari instance yang sama langsung menghapus cache itu. Instance lain ikut berubah paling lama 2 detik kemudian. Snapshot skor membawa objek `match`:

```js
match: {
  id, homeName, awayName, homeColor, awayColor, competition,
  kickoffAt, kickoffLabel, // "29 November 2026 · 19.00 WIB"
  sportapi: boolean, espn: boolean,
  artworkUrl: string | null, // /api/config/matches/<id>/artwork?v=<updatedAt>
}
```

Output `/scoreboard` dan `/stats` membaca nama, warna, dan artwork dari snapshot. Begitu laga aktif diganti, output ikut pindah pada refresh berikutnya (maksimal 2 detik), tanpa reload input vMix. Karena tiap laga punya `instance` sendiri, `keepLatestSnapshot` langsung menerima snapshot laga baru.

### Skor (`score`)

- Store skor di-cache per `matchId` di `globalThis`, bukan satu store global.
- SportAPI hanya dipanggil bila laga aktif punya `sportapi_fixture_id` dan `SPORTAPI_KEY` terisi. Pencarian per tanggal saat polling dan regex `persib|seoul` dihapus. Validasinya cukup ID fixture di respons sama dengan yang dikonfigurasi.
- `mapFixture` ikut menyimpan `homeTeam` dan `awayTeam` dari SportAPI. Panel feed menampilkannya supaya operator bisa melihat kalau fixture yang dipilih salah.
- Laga tanpa fixture: `canAuto = false`, mode selalu manual, panel feed menampilkan *"Laga ini manual. Hubungkan SportAPI di Pertandingan."*, dan tombol polling serta otomatis disembunyikan.
- Fixture ID yang berubah ditangani modul `score` sendiri, tanpa panggilan dari `config`. Data `live` yang ID-nya berbeda dari fixture laga diabaikan. Kalau `scoreboards.fixture_id` berbeda dari fixture laga, `claimPoll` langsung mengambil lease walaupun `finished` atau `next_check_at` belum jatuh tempo, lalu menulis fixture baru dan `finished = false` dalam update yang sama. Kalau fixture dihapus, mode efektif menjadi manual dan skor manual yang tersimpan yang tampil.
- Logika polling, lease, mode, dan aksi operator yang sudah ada tidak berubah.

### Statistik (`stats`)

- Statistik diambil dari ESPN dengan path `soccer/all/summary?event=<id>`, jadi league slug tidak diperlukan.
- Cache 20 detik di memori, dikunci per event ID.
- Laga tanpa ESPN: `{ stats: emptyStats(), available: false, error: null, connected: false }`.
- `mapEspnStats` tidak lagi mencocokkan nama tim. Mapper mengembalikan `homeTeam` dan `awayTeam` dari ESPN untuk ditampilkan di `/config`.

### Pencarian (`config/search`)

- `GET /api/config/search/sportapi?date=YYYY-MM-DD` memanggil `fixtures/date` sekali (satu kuota) dan di-cache 60 detik per tanggal. Hasilnya `{ id, home, away, league, kickoffUtc, status }[]`.
- `GET /api/config/search/espn?date=YYYY-MM-DD` memanggil `soccer/all/scoreboard?dates=YYYYMMDD` (tanpa kuota) dan di-cache 60 detik. Hasilnya `{ id, name, league, kickoffUtc }[]`, dengan `league` diambil dari `season.slug`.
- Filter nama tim dilakukan di browser. Dialog membuka tanggal kickoff WIB, dan ada tombol ±1 hari untuk laga yang tanggal UTC-nya berbeda.

## Endpoint

| Endpoint | Akses | Isi |
| --- | --- | --- |
| `GET /api/score` | Publik baca (lokal: 127.0.0.1) | Snapshot + `match` |
| `POST /api/score` | Operator | Aksi skor: `adjust`, `hold`, `auto`, `period`, `polling` |
| `GET /api/score?format=vmix` | Publik baca | `[{ "home-score", "away-score" }]` (tidak berubah) |
| `/api/sportapi` | sama | Alias `/api/score`, supaya data source vMix lama tetap jalan |
| `GET /api/stats` | Publik baca | Statistik laga aktif |
| `GET /api/stats?format=vmix` | Publik baca | `Nama_Home`, `Nama_Away`, `Skor_Home`, `Skor_Away`, `Home_<Field>`, `Away_<Field>` |
| `GET /api/config/matches` | Operator | Daftar laga + `activeId` |
| `POST /api/config/matches` | Operator | Buat laga |
| `PATCH /api/config/matches/[id]` | Operator | Ubah laga |
| `DELETE /api/config/matches/[id]` | Operator | Hapus laga (ditolak bila aktif) |
| `POST /api/config/matches/[id]/duplicate` | Operator | Salin nama, warna, kompetisi, dan kickoff. ID API, artwork, dan skor tidak ikut. Form laga baru langsung terbuka. |
| `PUT /api/config/active` | Operator | `{ matchId }` |
| `PUT /api/config/matches/[id]/artwork` | Operator | Body gambar mentah, `Content-Type: image/png` atau `image/jpeg` |
| `DELETE /api/config/matches/[id]/artwork` | Operator | |
| `GET /api/config/matches/[id]/artwork` | Publik baca | `Cache-Control: public, max-age=31536000, immutable` (URL memakai `?v=`) |
| `GET /api/config/search/sportapi` | Operator | Lihat bagian pencarian |
| `GET /api/config/search/espn` | Operator | Lihat bagian pencarian |

Semua endpoint operator memakai `isOperator`, `sameOrigin` untuk method tulis, dan sesi yang sudah ada.

## Validasi dan error

- **Form:** nama wajib dan dipotong spasi, warna harus `#RRGGBB`, kickoff harus tanggal yang valid, ID API harus angka atau kosong. Error dikirim per field (`{ errors: { homeName: '...' } }`) dan ditampilkan di bawah input.
- **Artwork:** harus PNG atau JPEG menurut magic bytes, bukan header. Ukuran maksimal 4 MB, di bawah batas body Vercel 4,5 MB. Rasio harus 1670:941 ±1%. Ukuran 2× seperti 3340×1882 diterima karena kanvas `/stats` menskalakan gambar. Pesan error menyebut ukuran yang diterima dan yang diharapkan.
- **Menghapus laga aktif** ditolak dengan pesan *"Pilih laga lain sebagai aktif dulu."*.
- **Tanpa laga aktif** (misalnya mode lokal dengan file config rusak): `/` menampilkan tombol **Buat pertandingan**. `/scoreboard` dan `/stats` menampilkan latar kosong tanpa error di layar siaran.
- **Pencarian gagal** (HTTP error, kuota habis, timeout): dialog menampilkan pesan, dan form tetap bisa disimpan tanpa ID.
- **Pesan error di kode** tidak lagi menyebut Persib atau Seoul.

## UI operator (`/` dan `/config`)

Gaya mengikuti dashboard Havena. Kode dan aset template tidak disalin.

- **Tema:** Urbanist (`next/font/google`). Mode gelap jadi default, dengan latar cokelat gelap hangat dan aksen oranye. Mode terang memakai krem. Token warna lewat variabel shadcn di `globals.css`. Toggle Light/Dark disimpan di `localStorage` dan diterapkan sebelum paint supaya tidak berkedip.
- **Kartu kaca:** radius sekitar 24px, latar semi transparan, `backdrop-blur`, border tipis.
- **Latar halaman:** artwork laga aktif dengan blur dan gelap. Kalau tidak ada artwork, latarnya gradasi gelap.
- **Top bar:** avatar inisial "SK", teks *Operator Skorina*, pencarian ⌘K (command palette untuk lompat ke laga, membuka `/config?match=<id>`), toggle tema, dan lonceng notifikasi.
- **Lonceng:** error feed SportAPI, kuota di bawah 200, error ESPN, dan error penyimpanan. Angka di lonceng menunjukkan jumlah peringatan aktif.
- **Sidebar ikon melayang:** Skor (`/`), Pertandingan (`/config`), Statistik (`/stats`, tab baru), Videotron (`/scoreboard`, tab baru), URL vMix (`/config#vmix`).
- **Pil laga di bawah:** laga diurutkan menurut kickoff. Laga aktif berwarna oranye. Klik pil lain membuka dialog *"Videotron dan grafik statistik langsung pindah ke laga ini."* (Batal / Pindah). Tombol **+** membuka form laga baru.

### `/`: controller skor

Grid kartu:

1. **Info laga:** kompetisi, tanggal, jam WIB, status (`LIVE · 67'`).
2. **Feed SportAPI:** toggle polling, status, ID fixture, nama laga dari SportAPI, cek terakhir.
3. **Kuota:** sisa request.
4. **Dua kartu tim:** nama dan aksen warna tim, skor besar, tombol −/+ dengan shortcut 1–4 seperti sekarang.
5. **Status dan mode:** segmented control Pra-laga, Live, HT, FT; badge mode; tombol Tahan skor atau Kembali ke otomatis.

### `/config`: pertandingan

- Daftar laga di kiri, form di kanan. Di HP keduanya ditumpuk.
- **Kartu Tim:** nama + pemilih warna untuk kandang dan tamu.
- **Kartu Jadwal:** kompetisi, tanggal, jam WIB.
- **Kartu Sumber data:** chip terhubung (`✓ Indonesia W vs Bhutan W · #19234567 [×]`) atau **Cari**. Dialog cari SportAPI menampilkan peringatan kuota.
- **Kartu Artwork:** pratinjau dengan garis bantu kotak skor dan panel statistik dari `stats-layout.js`, plus Ganti dan Hapus.
- **Tombol:** Duplikat, Hapus, Simpan.
- **Kartu URL vMix** (`#vmix`): URL output dan data source dengan tombol salin, plus daftar kolom GT.

## Output siaran

- **`/scoreboard`:** layout tetap. Nama tim dari config dipecah per kata dengan `text-wrap: balance`. Garis aksen kiri dan kanan memakai warna tim. Kompetisi dan kickoff dari config. Teks "Gol <tim>" memakai nama dari config.
- **`/stats`:** memakai artwork laga aktif. Kalau artwork kosong, app menggambar latar generik di kanvas 1670×941 dengan geometri yang sama: gradasi gelap, header kompetisi dan tanggal, nama tim di kiri dan kanan, serta bingkai kotak skor dan panel statistik. Warna bar statistik mengikuti warna tim. `aria-label` memakai nama tim.
- **PSD GT:** `npm run gt:psd` memakai nama layer generik (`Skor_Home`, `Home_Tembakan`, ...) dan opsi `--artwork <file>` (default `public/stats/background.png`). Output default `dist/Skorina-Statistik.psd`.

## Testing

Memakai `node --test` dan PGlite seperti sekarang.

- **`config/lib`:** validasi form (field wajib, warna, ID), format kickoff WIB, validasi artwork (PNG/JPEG asli, file palsu, ukuran, rasio, ukuran 2×).
- **Store config Postgres + file:** CRUD, set aktif, tolak hapus laga aktif, duplikat, simpan/baca/hapus artwork, cascade hapus skor.
- **Migrasi:** database dengan baris `scoreboards` lama (2026-11-25) di-upgrade, lalu dicek bahwa laga Persib aktif dan skor lamanya tetap ada.
- **Score service:** laga manual tanpa fixture (tidak ada fetch, `canAuto` false, mode manual), ganti fixture mengosongkan feed, validasi ID respons, `homeTeam` dan `awayTeam` tersimpan. Test polling dan aksi yang sudah ada tetap lulus.
- **Store skor:** dua laga punya state terpisah, ganti laga aktif tidak mengubah skor laga lain, dan ganti fixture langsung memicu polling walaupun fixture lama sudah selesai.
- **Stats:** mapper ESPN tanpa cek nama, laga tanpa ESPN, kolom vMix generik.
- **Pencarian:** parsing respons SportAPI dan ESPN dari fixture JSON di `test/fixtures`, plus cache 60 detik.
- **Manual di browser** (`npm run dev`): buat laga Indonesia vs Bhutan, upload artwork, cari ID, aktifkan, ubah skor dengan 1–4, lalu cek `/scoreboard`, `/stats`, dan kedua URL vMix. Cek juga mode terang/gelap dan tampilan HP.

## Rollout

1. Deploy. `vercel-build` menjalankan migrasi 0002, dan laga Persib menjadi aktif.
2. Hapus `SPORTAPI_FIXTURE_ID` dan `ESPN_EVENT_ID` dari environment Vercel.
3. Buat laga Indonesia vs Bhutan (29 Nov), duplikat untuk 2 Des, upload artwork, lalu aktifkan laga 29 Nov.
4. Di vMix: data source skor tidak perlu diubah. Data source statistik memakai kolom baru, jadi buat ulang PSD dengan `npm run gt:psd` dan import ulang title GT.
5. Perbarui README: konfigurasi lewat `/config`, kolom vMix baru, dan env yang dihapus.
