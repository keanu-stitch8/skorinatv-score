# Logo global, artwork tanpa logo, dan halaman /lineup

Disetujui user 14 Des 2026. Dikerjakan inline (executing-plans), tanpa subagent.

## Keputusan

1. **Logo tim per laga dipakai semua halaman.** Upload tetap di `match_logos`; kartunya pindah dari "Live reaction" ke kartu sendiri, "Logo tim". Dipakai `/score`, `/stats`, `/reaction`, `/lineup`. Tanpa logo: hanya nama tim.
2. **Artwork hanya membawa satu merek: "Skorina TV Live Reaction" di kanan atas.** Logo tim beserta bayangannya, logo Skorina TV kiri atas, dan "Powered by Skorina" dihapus. Artwork skor juga tanpa panel besar dan titik dua. Artwork statistik tetap punya judul, kotak skor, dan panel. Nama event pindah ke tepi kiri (x 80).
3. **`/score`**: nama tim di atas logo di kiri dan kanan, kotak skor kecil di tengah. Border, titik dua, dan angka digambar kode. Status laga di bawah kotak.
4. **`/stats`**: logo digambar kode di tempat logo artwork lama.
5. **`/lineup`** (revisi user 14 Des: dua halaman, `/lineup` starting XI dan `/lineup/cadangan`, pemain dikelompokkan per posisi dengan label di samping grup, ukuran huruf sama; tata letak dari saran GPT-6.3-Astra): kedua tim satu layar. Per tim: logo, nama, 11 pemain (nomor + nama, kiper dulu, lalu bek, gelandang, penyerang), pelatih, dan cadangan lebih kecil. Satu layout 1920×1080 yang membesar ke 3840×2160 (resolusi LED sebenarnya; koreksi user 14 Des, sebelumnya disebut 2880×2160 4:3). Latar = slot artwork baru `lineup`, bila kosong artwork skor, lalu latar generik.
6. **Data lineup otomatis dari BetsAPI saja**, tanpa input manual. Tanpa data: "Lineup belum tersedia".
7. **`/api/lineup`** + `?format=vmix`: satu baris, nama kolom mengikuti pola yang ada: `home-name.Text`, `home-logo.Source`, `home-coach.Text`, `home-1-number.Text`, `home-1-name.Text`, `home-1-position.Text` … 11, `home-sub-1-…` … 15, sama untuk `away-`. Jumlah kolom tetap; yang kosong berisi "".

## Data

- `fetchBetsLineup(id)` → `/v1/event/lineup`; `results` berupa objek bila ada, `[]` bila belum ada. Pelatih dari `event/view` (`extra.home_manager`, `extra.away_manager`), memakai cache event yang sudah ada.
- `getLineup()` memakai `betsapiEventId` laga aktif, di-cache 60 detik per instance. Bila pengambilan gagal, lineup terakhir yang berhasil tetap dipakai. Browser mengecek tiap 15 detik.
- `match_artwork.kind` sudah teks dengan PK (match_id, kind), jadi kind baru **tidak butuh migrasi**.

## Task

1. Gambar: plate bersih, artwork skor, statistik, lineup, logo JDT 3D, logo Persib dan Lion City dibersihkan.
2. Store + API: kind `lineup`, `publicMatch.lineupArtworkUrl`.
3. Kartu "Logo tim", garis panduan kartu artwork, komponen `Crest` bersama.
4. Layout `/score`, `/stats`, dan posisi nama event.
5. Mapper, query, dan API lineup (TDD dengan fixture Persib vs PSS).
6. Halaman `/lineup`, sidebar, kartu URL vMix.
7. README, HANDOFF, verifikasi render di `next start` 3032.

## Deploy

Kode dan artwork baru harus naik bersamaan. Artwork lama di atas kode baru menampilkan logo dan border dobel. Deploy hanya setelah laga live selesai dan user menyetujui.
