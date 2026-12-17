# Overlay bawah `/bottom` + artwork live reaction 3/4 host

Tanggal: 17 Des 2026. Sub-proyek A dari permintaan user "upload artwork untuk 3 host dan 4 host" dan "overlay vmix di posisi bawah untuk qr code saweria, tim, skor, menit". Sub-proyek B (versi LED 2408×1036 untuk `/score`, `/stats`, `/lineup` + setelan ukuran di `/config`) dibahas terpisah setelah ini.

Sumber desain: `~/Downloads/Bottom Scoring Template_VMix.psd`, 3840×2160, transparan. Isinya satu layer gambar `Group 10` yang berisi tab SAWERIA, bar skor, tab jam, dan pita merah running text, plus lima layer teks. Membaca PSD: `ag-psd` dengan `useImageData: true` dan stub `initializeCanvas(createCanvas, createImageData)`, dengan `createImageData` mengembalikan `{ width, height, data: new Uint8ClampedArray(w*h*4) }`. Lalu tulis layer lewat `sharp`.

## Keputusan user

- Overlay bawah dan live reaction **dipisah**. `/bottom` = bar bawah. `/reaction` = artwork host + nama/IG host saja, **tanpa bar**. Keduanya digabung dengan menumpuk dua Browser input di vMix (`/bottom` di atas `/reaction`).
- Isi `/bottom`: nama tim, skor, menit, babak, **QR Saweria di tab**, **running text donasi**, **logo tim di ujung bar**. Tidak ada "Powered by SKORINA".
- Artwork 3 host / 4 host = **latar penuh tanpa strip bawah**: latar merah + kotak kamera transparan, sedangkan strip digambar `/bottom`.
- Artwork diupload **global** dan bisa **ditimpa per laga**.
- Posisi nama host **dideteksi otomatis** dari kotak kamera transparan di artwork.
- Semua ini untuk streaming (vMix, output 1920×1080). Kanvas tetap 3840×2160 dan diperkecil oleh `useCanvasScale`.

## 1. Overlay `/bottom`

Halaman `src/app/bottom/page.js` + komponen `src/modules/reaction/components/bottom-graphic.js`, transparan seperti `/reaction` sekarang (`transparentPage`).

Lapisan, dari bawah ke atas:
1. `public/bottom/strip.png`: layer `Group 10` dari PSD, ditempatkan di (-20, 1698) dan dipotong ke 3840×2160. Diekspor sekali lalu di-commit.
2. Logo tim (`Crest`), memakai aturan `logo` di `reaction-layout.js` (kotak 215×265, y 1842, 12 px di luar ujung bar x 1078/2762). Posisi ujung bar di PSD baru sama.
3. Nama tim (`teamNameBox`, Bebas 74 px, kotak dua baris), skor (Bebas 138), jam, dan babak.
4. Kartu QR Saweria di dalam tab (`saweria.card` x 285, y 1796, 293×337; tab PSD baru x 242–620, sama dengan latar lama). Datanya dari `/api/reaction/saweria` tiap 15 dtk, sama seperti `saweria-graphic.js`. Belum ada QR = kartu tidak tampil.
5. `DonationTicker` di pita merah (y 2040, mulai x 624).

Font jam dan babak mengikuti PSD: **Prompt** (Google Fonts, `next/font/google`, weight 400 = `Prompt-Regular` di PSD). Ukuran: jam 26,74 × 1,187 ≈ 32 px, y 1746. Babak sama, y 1951, kapital. Format jam tetap `reactionClock` ("67 : 12" + tambahan waktu). Teks `00 : 00 : 00` di PSD hanya placeholder. Angka y dan ukuran final dikalibrasi terhadap composite PSD seperti Task 10 live reaction.

Tanpa laga aktif: strip, QR, dan ticker tetap tampil; teks tim/skor/jam kosong.

Geometri baru ditaruh di `reaction/lib/bottom-layout.js`. Yang sama dengan `reaction-layout.js` (teamName, score, logo, saweria, donations) dipindah ke sana dan diimpor, bukan disalin. `reaction-layout.js` tinggal geometri host.

## 2. `/reaction` baru

- Lapisan: artwork terpilih (layar penuh, `object-fit: fill` 3840×2160) + nama dan IG host di bawah tiap kotak kamera.
- Dihapus dari `/reaction`: bar, skor, jam, babak, logo, ticker. `public/reaction/background.png` dan `hostX` dihapus. `reaction-graphic.js` tidak lagi memakai `useScore` untuk skor. Polling hanya untuk laga aktif, host, dan artwork, lewat `/api/reaction` yang sudah ada.
- Halaman `/reaction/saweria` dihapus karena QR sudah ada di `/bottom`. Endpoint `/api/reaction/saweria` tetap ada dan dipakai `/bottom`.
- Pemilihan artwork: jumlah host laga aktif (3 atau 4) menentukan slot `reaction-3` / `reaction-4`. Urutannya: artwork laga → artwork global → tidak ada.
- Tidak ada artwork, tidak ada laga aktif, atau laga tanpa host → halaman transparan kosong.
- Posisi teks host ke-i (kiri ke kanan) dari kotak kamera ke-i: x = tengah kotak, y huruf atas = bawah kotak + 34, `maxWidth` = min(400, 0,53 × lebar kotak). Angkanya dari latar lama: kotak lebar 761, nama 34 px di bawah kotak. Font dan ukuran nama/IG tetap seperti sekarang (Nunito 900 53 px, IG 500 32 px, `FitText`).

## 3. Upload dan deteksi kotak kamera

`inspectReactionArtwork(bytes, slot)` di `config/lib/reaction-artwork.js`:
- Harus PNG (butuh alpha), maksimal 4 MB (`maxArtworkBytes`), rasio 16:9 (toleransi sama dengan `inspectArtwork`). Disarankan 1920×1080; 3840×2160 diterima bila di bawah 4 MB.
- Decode dengan `sharp`. `sharp` ditambahkan ke `dependencies` karena sekarang hanya terpasang sebagai optional dependency Next. Gambar diperkecil ke 960×540 (alpha), lalu dicari komponen terhubung piksel alpha ≤ 8.
- Kotak kamera = komponen yang **tidak menyentuh tepi kanvas** dan luasnya ≥ 1% kanvas. Batasnya dikalikan ke koordinat kanvas 3840×2160.
- Jumlah kotak harus sama dengan slot (3 atau 4). Kalau tidak: error `Ditemukan 2 kotak kamera transparan, artwork 3 host butuh 3.`
- Hasil: `{ contentType, width, height, boxes: [{ x, y, width, height }] }`, urut dari kiri.

Penyimpanan (migrasi **0016**):
- `site_images` + `match_artwork` mendapat kolom `meta jsonb` (nullable), berisi `{ boxes }` untuk slot reaction.
- Global: `site_images` key `reaction-3`, `reaction-4`. File store: `.scoreboard/images/reaction-3` + meta di `config.json`.
- Per laga: `match_artwork` kind `reaction-3`, `reaction-4`.
- Duplikat laga menyalin artwork reaction-nya (artwork skor/statistik/lineup juga mengikuti aturan yang sudah ada).

API (operator, pola `artworkRoute`):
- Global: `GET/PUT/DELETE /api/config/reaction-artwork/[slot]`, `slot` ∈ `3`, `4`.
- Per laga: `GET/PUT/DELETE /api/config/matches/[id]/reaction-artwork/[slot]`.
- Gambar publik untuk overlay: `GET /api/reaction/artwork` mengembalikan artwork terpilih untuk laga aktif (cache sama dengan gambar lain), ditambah `boxes` dan versi (`updatedAt`) di payload `/api/reaction`, supaya overlay berganti tanpa reload.

## 4. UI `/config` dan `/matches`

- `/config` tab Umum: kartu **Artwork live reaction** dengan dua slot (3 host, 4 host). Tiap slot berisi thumbnail dengan kotak kamera terdeteksi bernomor 1–n, upload, hapus, dan error per slot. Teks bantu: "PNG 1920×1080, kotak kamera transparan."
- Kartu Live reaction di `/matches/[id]`: bagian **Artwork khusus laga ini** untuk slot yang sesuai jumlah host terpilih. Kosong = "Memakai artwork global" dengan thumbnail global, atau peringatan "Belum ada artwork 3 host" bila global juga kosong.
- Tabel URL vMix (`/config` tab Umum):
  - Tambah `/bottom` ("Bar bawah: skor, QR Saweria, running text").
  - Ubah deskripsi `/reaction` ("Kamera host; tumpuk `/bottom` di atasnya").
  - Hapus `/reaction/saweria`.
- README diperbarui.
- Permintaan user "bikin group … streaming dan led": daftar grafik (sidebar, menu Pratinjau dashboard, tabel URL vMix) dikelompokkan jadi **Streaming** (1920×1080, vMix: Live reaction, Bar bawah, Skor, Statistik, Lineup) dan **LED** (2408×1036, Resolume: Skor, Statistik, Lineup). Di sub-proyek ini grup Streaming dibuat dan `/bottom` dimasukkan ke dalamnya. Grup LED ditambahkan di sub-proyek B, bersamaan dengan grafik LED-nya, supaya tidak ada grup berisi tautan yang belum jadi.

## 5. Pengujian

- Unit `inspectReactionArtwork`: fixture PNG kecil buatan `sharp` di test dengan 3 kotak, 4 kotak, jumlah salah, kotak menyentuh tepi (diabaikan), JPEG (ditolak), rasio salah.
- Unit pemilihan artwork: laga → global → kosong; slot mengikuti jumlah host.
- Store (PGlite + file store): simpan/ambil/hapus dengan meta, global dan per laga; duplikat menyalin.
- API: 401 tanpa sesi, 422 artwork tidak valid, 200 lalu 404 setelah hapus.
- Visual dengan `next start` port 3033 dan `.scoreboard` salinan, headless Chrome 3840×2160 transparan:
  - `/bottom` dibandingkan dengan composite PSD (selisih teks ≤ 3 px).
  - `/reaction` dengan artwork uji 3 dan 4 host.
  - Tumpukan `/reaction` + `/bottom` dicek tidak bertabrakan.

## Di luar cakupan

- Versi LED 2408×1036 (sub-proyek B).
- Mengubah grafik `/score`, `/stats`, `/lineup`.
- Artwork untuk layout selain 3 dan 4 host.
