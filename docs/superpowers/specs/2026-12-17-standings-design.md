# Klasemen: halaman `/standings` dan `/api/standings`

Disetujui user 17 Des 2026. Dikerjakan inline (executing-plans), tanpa subagent.

## Keputusan

1. **Sumber: BetsAPI `/v2/league/table`.** Tanpa input manual.
2. **Liga otomatis dari laga aktif** (`betsapiEventId` → `event/view` → `league.id`). Tidak ada pilihan liga di `/config`. Laga tanpa event BetsAPI: "Klasemen belum tersedia".
3. **Logo otomatis dari CDN BetsAPI**: `https://assets.b365api.com/images/team/b/{image_id}.png` (PNG transparan 100×100, dicek 17 Des). Tidak ada upload logo per tim. Gambar gagal dimuat atau `image_id` kosong: perisai inisial (`components/output/crest.js`).
4. **Artwork = artwork lineup laga aktif** (`lineupArtworkUrl ?? scoreArtworkUrl`, sama dengan `/lineup`), lalu latar generik.
5. **Route `/standings`**, plus `/api/standings` dan `?format=vmix`.

## Data dari BetsAPI (dicek 17 Des)

`results.overall.tables[]`, tiap tabel: `name` ("ASEAN Club Championship 26/27, Group B" / "Super League 26/27"), `groupname`, `currentround`, `maxrounds`, `rows[]`. Tiap baris: `pos`, `win`, `draw`, `loss`, `goalsfor`, `goalsagainst`, `goalDiffTotal` (angka), `points`, `promotion` (`{name, shortname}` atau null), `team` (`{id, name, image_id, cc}`). Angka lain berupa string. `results.home`/`away` (klasemen kandang/tandang) tidak dipakai.

Fixture: `test/fixtures/betsapi-table-acc-26-27.json` (Shopee Cup, Grup A dan B, 7 tim per grup) dan `betsapi-table-super-league-26-27.json` (18 tim, zona "Champions League 2" dan "Relegation").

## Alur

- `fetchBetsTable(leagueId)` di `score/api/betsapi.js` memakai `request()` yang ada (kuota, backoff, sensor token bersama). `valid`: `results.overall.tables` berupa array.
- `getStandings()` (`standings/queries/standings-query.js`):
  1. Laga aktif tanpa `betsapiEventId` atau tanpa token → snapshot kosong dengan alasan.
  2. Hasil di-cache **10 menit per `betsapiEventId`**, termasuk lookup event. Dengan begitu, laga yang skornya bukan dari BetsAPI hanya memakai sekitar 12 request per jam (6 event + 6 tabel), bukan satu per poll browser.
  3. `fetchBetsEvent(id)` (cache 4 detik bersama polling skor) → `league.id`, `home.id`, `away.id`.
  4. `fetchBetsTable(league.id)` → `mapBetsapiStandings`.
  5. Gagal (jaringan, kuota, format): tabel terakhir yang berhasil untuk event itu tetap dipakai, beserta `error`, dan dicoba lagi setelah 1 menit (bukan 10). Belum pernah berhasil: `standings: null` + `error`.
- Snapshot: `{ match, available, standings, error }`, dengan `match = publicMatch(...)` seperti lineup.
- Browser mengecek `/api/standings` tiap 60 detik (React Query, pola `use-lineup.js`).

## Mapper `mapBetsapiStandings(results, { homeId, awayId })`

- Memilih tabel yang memuat `homeId` atau `awayId`. Tidak ada yang cocok: tabel pertama bila hanya satu tabel, selain itu null.
- Hasil:
  ```js
  {
    title: 'Super League 26/27',          // nama tabel tanpa ", Group X"
    group: 'B' | null,                     // groupname
    round: { current: 15, max: 34 } | null,
    rows: [{ pos, teamId, team, logoUrl, played, win, draw, loss, goalsFor, goalsAgainst, goalDiff, points,
             zone: 'up' | 'down' | null, highlight }],
  }
  ```
- `played = win + draw + loss`. `zone`: `promotion.name` yang mengandung "relegation" → `down`, `promotion` lain (Champions League, Playoffs, …) → `up`, null → null. `highlight`: `teamId` sama dengan `homeId` atau `awayId`.
- Baris dengan angka tidak valid dibuang; tabel tanpa baris → null.
- Subjudul tampilan (revisi user: nama kompetisi sudah ada di kiri atas): musim dari akhir `title`, ditambah "Grup B" bila ada grup, ditambah "Pekan 15" bila ada `round`. Contoh: "Musim 26/27 · Pekan 15", "Musim 26/27 · Grup B · Pekan 4".

## Tampilan `/standings` (1920×1080, membesar ke 16:9 lain)

- Geometri `standings/lib/standings-layout.js`: judul "KLASEMEN" di posisi judul lineup (top 72, 56 px) + subjudul. Satu panel selebar layar (side 80, top 168, bottom 48, radius dan border seperti panel lineup).
- Kolom: `#` · logo · Tim · Main · M · S · K · SG · Poin. Header kolom satu baris di atas.
- Tinggi baris: `min(56, floor(area / jumlah baris))`, sekitar 42 px untuk 18 tim dan 56 px untuk 7 tim. Nama tim panjang dipadatkan dengan `scaleX` seperti `Line` di lineup (komponen dipindah ke `components/output/squeeze-line.js` agar dipakai bersama; `fit-line.js` yang ada khusus status skor dan tidak dipakai).
- Dua tim laga aktif: latar baris lebih terang dan teks tebal. Zona: garis 6 px di kiri baris, hijau (`up`) atau merah (`down`).
- Kosong: "Klasemen belum tersedia" di tengah panel.
- Pratinjau: kind `standings` di `/pratinjau/[id]/[kind]` (tanpa polling, tanpa data: tampilan kosong di atas artwork).

## `/api/standings?format=vmix`

Satu baris, nama kolom mengikuti pola GT yang ada. Jumlah kolom tetap; slot kosong berisi "".

- `title.Text` ("KLASEMEN"), `league.Text` (nama tabel, misalnya "Super League 26/27"), `subtitle.Text`
- Untuk `n` = 1…20: `row{n}-pos.Text`, `row{n}-logo.Source` (URL CDN absolut), `row{n}-team.Text`, `row{n}-played.Text`, `row{n}-win.Text`, `row{n}-draw.Text`, `row{n}-loss.Text`, `row{n}-gf.Text`, `row{n}-ga.Text`, `row{n}-gd.Text` ("+13" / "0" / "-3"), `row{n}-points.Text`

Total 3 + 20 × 11 = 223 kolom. Kartu URL vMix di `/config` mendapat grup "Klasemen" (`/standings`, `/api/standings?format=vmix`) dan daftar kolom GT.

## Akses

Sama dengan `/lineup`: halaman publik untuk Browser input vMix, API lewat `requireReader`. Sidebar operator: tautan "Klasemen" di bawah lineup.

## Test

- `test/standings.test.js`: pilih Grup B untuk Persib (12629), Grup A untuk Borneo FC (384693), Super League tunggal; highlight; zona up/down/null; `played`; selisih gol; subjudul; logo URL; tabel tanpa tim cocok dan lebih dari satu tabel → null.
- `vmix-standings`: 223 kolom tetap, slot 8–20 kosong untuk grup 7 tim, `gd` bertanda.
- Query: cache 10 menit, fallback ke data terakhir saat gagal (pola test lineup).
- Verifikasi render di `next start` port 3033 dengan kedua fixture.

## Di luar cakupan

Pemilihan liga manual, upload logo per tim, klasemen kandang/tandang, versi LED 2408×1036.
