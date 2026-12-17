# Skorina TV

Scoreboard dan grafik statistik untuk podcast live reaction Skorina. Pertandingan diatur di panel operator, jadi app bisa dipakai untuk laga mana pun tanpa mengubah kode. Tiap laga memilih sumber skornya sendiri (SportAPI, ESPN, MilkLife, ASEAN United FC, BetsAPI, atau manual) dan sumber statistiknya (ESPN, MilkLife, ASEAN United FC, BetsAPI, I.League, atau tanpa statistik). Keduanya boleh berbeda, misalnya skor BetsAPI dengan statistik I.League. App bisa dijalankan lokal di PC vMix atau di Vercel + Neon.

## Jalankan di PC vMix

Install Node.js 20.9 atau lebih baru. Salin `.env.example` ke `.env.local`, lalu isi kredensial sumber yang dipakai.

```dotenv
SPORTAPI_KEY=ISI_DENGAN_API_KEY_SPORTAPI
SPORTAPI_POLL_SECONDS=6
ESPN_POLL_SECONDS=10
MILKLIFE_POLL_SECONDS=5
ASEAN_POLL_SECONDS=15
BETSAPI_TOKEN=
BETSAPI_POLL_SECONDS=5
```

SportAPI memerlukan `SPORTAPI_KEY`. BetsAPI memerlukan `BETSAPI_TOKEN` di server untuk pencarian, skor, dan statistik. ESPN, MilkLife, dan ASEAN United FC publik, tanpa key dan tanpa kuota. Tanpa `SPORTAPI_KEY`, laga bersumber skor SportAPI menampilkan peringatan dan skornya diisi manual. Variabel `*_POLL_SECONDS` mengatur jeda cek skor saat laga berjalan dan HT. Kosongkan untuk memakai nilai bawaan di atas. Setelah mengisi konfigurasi, buka terminal di folder ini dan jalankan:

```sh
npm ci
npm run studio
```

`npm run studio` membuat build produksi lalu menjalankannya di port `3030`. Gunakan `npm start` untuk menjalankan ulang build yang sudah ada, dan `npm run dev` untuk pengembangan kode.

Buka `http://127.0.0.1:3030/matches/baru`, buat pertandingan, lalu tekan **Aktifkan** di header laga.

## Atur pertandingan

Halaman `/matches` berisi daftar pertandingan di kiri (dikelompokkan **Hari ini**, **Akan datang**, **Sebelumnya**) dan laga yang dibuka di kanan. Semua output selalu mengikuti **satu pertandingan aktif**, yang namanya tertulis di top bar ("Output aktif").

- **Header laga**: logo, tim, kompetisi, kickoff, lalu badge **AKTIF** atau tombol **Aktifkan**, **Duplikat**, dan menu ⋯ berisi **Hapus** (hanya laga nonaktif). **Aktifkan** membuka konfirmasi yang menunjukkan output sekarang dan sesudahnya, plus item siap siaran yang belum lengkap.
- **Siap siaran n/m**: Skor, Statistik, Lineup, Logo (dua tim), Artwork (skor dan statistik), Host. Statistik atau lineup yang sengaja tidak dipakai tampil "Tanpa" dan tidak dihitung. Klik item untuk membuka tab yang memperbaikinya.
- Tab **Data** (sumber data, lihat di bawah), **Tampilan** (logo dan warna tim, tiga artwork), dan **Live reaction** (host dan artwork khusus laga). Tab tersimpan di URL (`?tab=tampilan`, `?tab=reaction`). Isian Data yang belum disimpan tetap ada saat pindah tab; pindah ke laga lain atau menutup halaman meminta konfirmasi dulu.
- Menyimpan laga dengan nama tim yang diubah menawarkan **Simpan sebagai laga baru**, supaya laga lama beserta logo, artwork, dan host-nya tidak tertimpa.
- **Pengaturan global** (`/config`, ikon roda gigi) berisi tab **Umum** untuk QR Saweria, artwork live reaction, dan URL vMix, **Polling** untuk interval pembaruan, dan **Host** untuk nama serta Instagram.

**Laga baru** (`/matches/baru`) dibuat dalam dua langkah: **1 Pilih laga** (kartu **Cari jadwal** dan **Detail laga**) lalu **2 Hubungkan sumber** (skor, statistik, lineup), baru **Buat pertandingan**. Di tab **Data** laga yang sudah disimpan, kartu **Sumber data** menampilkan kebutuhan, laga sumber yang dipilih, dan statusnya (untuk laga aktif: terhubung dan umur data); **Edit jadwal** dan **Ganti** membuka form yang sama.

**Pilih laga.** Pilih sumber jadwal di dropdown kartu **Cari jadwal**, lalu periksa **Detail laga**.

- **ESPN**: daftar laga sepak bola ESPN di tanggal itu langsung muncul, tanpa kuota.
- **SportAPI**: pilih tanggal lalu tekan **Cari**. Satu pencarian memakai satu request kuota dan hasilnya disimpan 60 detik.
- **MilkLife**: tempel ID laga dari milklifesoccer.com (UUID, misalnya `4bbc36d4-78ac-4e26-9638-b2d87c5cb625`). Laga yang disembunyikan dari jadwal MilkLife tetap bisa dibaca.
- **ASEAN United FC**: pilih tanggal lalu **Cari laga** untuk daftar laga Shopee Cup hari itu (dari halaman `/asean-club-championship/matches`, laga dengan nama tim yang mirip tampil paling atas), atau tempel URL halaman laga dari aseanutdfc.com, situs resmi Shopee Cup, Hyundai Cup, dan turnamen ASEAN lain (misalnya `https://aseanutdfc.com/asean-club-championship/match/d2cx60lkh9ghb52hcrm1ma2ok/details`). Laga Shopee Cup tidak ada di ESPN maupun SportAPI.
- **BetsAPI** — Pilih tanggal WIB lalu tekan **Cari**. Satu pencarian memakai beberapa request kuota BetsAPI (3.600 per jam). Hasil disimpan 60 detik.
- **Isi manual**: untuk laga yang tidak ada di API mana pun.

Di ESPN, SportAPI, dan BetsAPI, gunakan tombol ‹ › untuk pindah satu hari dan **Filter tim atau liga** untuk menyaring daftar. Jika nama tim sudah diisi di **Detail laga**, laga yang paling mirip muncul di atas dengan tanda **Paling cocok**. Klik baris laga untuk memilihnya.

Memilih laga mengisi nama tim, kompetisi, serta tanggal dan jam kickoff (WIB), lalu menjadikan API itu sumber skor dan statistiknya jika tersedia. Semua isian tetap bisa diubah. Tim kandang di kiri, tamu di kanan. Warna tim diatur di tab **Tampilan** (perisai pengganti logo dan latar generik).

**Hubungkan sumber: skor.**

| Sumber | Catatan |
| --- | --- |
| BetsAPI | Jam berjalan hingga detik saat live. Saat jam berhenti, hanya menit yang tampil. Kuota per jam, waktu reset tampil di panel operator. |
| SportAPI | Ada menit. Memakai kuota harian. |
| ESPN | Tanpa kuota. Menit kadang kosong saat live. |
| MilkLife | Tanpa kuota. Menit dan detik dihitung dari jam mulai tiap babak, bisa selisih sedikit dari jam wasit. Jam PC yang membuka halaman harus tepat. Tekan **HT** bila HT tidak terbaca. |
| ASEAN United FC | Tanpa kuota. Skor, status, dan nama tim dicek tiap 15 detik dari halaman laga (`/details`) aseanutdfc.com. Situsnya meng-cache halaman itu 5 menit, jadi app menambahkan query acak (`?_=`) agar tiap cek langsung ke server situs. Menit hanya tampil bila halamannya menulis menit (saat live situsnya bisa hanya menulis "Playing"); tekan **HT**/**FT** sendiri bila perlu. Tab live situs (`/live/...`) tidak dibaca karena dilarang robots.txt situsnya. Bila situs menolak (HTTP 403/429), app berhenti mencoba selama 5 menit. Untuk Shopee Cup, skor dan jam sebaiknya dari BetsAPI. |
| Manual | Operator mengisi skor sendiri. |

**Hubungkan sumber: statistik.** ESPN (hingga 23 statistik), MilkLife (17 statistik, mulai kickoff), ASEAN United FC (statistik resmi Opta dari tab `/stats`, tiap 15 detik; saat live tab itu belum punya tepat sasaran dan penyelamatan, dan baris kartu kadang tidak ada, jadi baris yang tidak ada diisi dari event BetsAPI laga itu bila ada; penguasaan bola tidak pernah dari BetsAPI), BetsAPI (hingga 11 statistik; untuk BRI Super League tanpa pelanggaran, offside, dan penyelamatan), I.League (14 statistik dari situs resmi ileague.id, termasuk pelanggaran dan offside, dibaca tiap 30 detik; situsnya sendiri memperbarui angka kira-kira tiap satu sampai dua menit dan tidak punya penyelamatan; pilih tanggal lalu **Cari laga** (membaca Jadwal ileague.id per pekan, laga dengan nama tim yang mirip form tampil paling atas), atau tempel URL halaman laga lalu tekan **Cek**; skor di halaman itu tidak live, jadi I.League hanya untuk statistik), atau **Tanpa statistik** (grafik hanya nama tim dan skor). Statistik SportAPI tidak dipakai karena terbatas, tidak live, dan memakai kuota. Baris statistik juga menampilkan nama layer vMix yang tersedia dari sumber terpilih (**Layer vMix GT**), dengan tombol salin.

**Hubungkan sumber: lineup.** I.League, ASEAN United FC, BetsAPI, MilkLife, atau tanpa lineup, memakai laga yang sudah dipilih untuk skor atau statistik (lihat "Lineup" di bawah).

Sumber yang laganya belum dipilih menampilkan pencarian yang diurutkan menurut kemiripan nama tim. Tiap baris menulis **Laga cocok**, **Tim terbalik**, atau **Periksa tim** dengan membandingkan nama tim laga sumber dengan form. Hanya ID dan label laga yang disimpan.

- **Logo & warna tim**: logo home dan away laga ini, di-upload sekali dan dipakai di `/score`, `/stats`, `/bottom`, dan `/lineup`. PNG atau JPEG maksimal 4 MB, rasio bebas. Paling rapi PNG berlatar transparan tanpa ruang kosong di tepi. Tanpa logo, `/score` dan `/stats` menggambar perisai berwarna tim dengan inisialnya. Warna tim tersimpan sendiri sesaat setelah dipilih.
- **Pratinjau artwork**: tombol **Pratinjau** di kartu Artwork menampilkan output sebenarnya (`/pratinjau/{id}/{score|stats|lineup|cadangan|standings|reaction}`, hanya untuk operator, tanpa polling, skor kosong); **Garis panduan** menampilkan artwork dengan garis putus-putus posisi elemen.
- **Artwork skor**: PNG atau JPEG 16:9 (1920×1080 atau 3840×2160), maksimal 4 MB, cukup berupa latar dan logo acara di kanan atas. Jangan sertakan logo tim, nama tim, nama event, kotak skor, atau titik dua karena semuanya digambar `/score`. Pratinjau menandai posisinya dengan garis putus-putus. Tanpa artwork, halaman memakai latar generik.
- **Artwork statistik**: PNG atau JPEG dengan rasio 16:9 (1920×1080 atau 3840×2160), maksimal 4 MB, berisi judul, dua kotak skor, dan panel statistik. Jangan sertakan logo tim dan nama event karena keduanya digambar `/stats` (nama event dari kolom **Kompetisi**, di kiri atas, maksimal dua baris). Pratinjau menandai posisinya dengan garis putus-putus. Tanpa artwork, `/stats` menggambar latar generik berisi nama tim, kompetisi, dan tanggal.
- **Artwork lineup**: latar kedua halaman lineup, 16:9 (1920×1080 atau 3840×2160), maksimal 4 MB, tanpa logo tim. Opsional: tanpa ini `/lineup` memakai artwork skor.
- **Live reaction**: pilih **Tanpa host**, **3 host**, atau **4 host**, lalu isi nama dan IG per kamera dari kiri ke kanan (nama host lama muncul sebagai saran dan mengisi IG-nya). Menu ⋯ menggeser atau mengosongkan kamera. Pratinjau overlay di kanan mengikuti draf; perubahan baru tersimpan lewat **Tinjau perubahan**. Nama maksimal 24 karakter. IG boleh ditulis dengan `@` atau ditempel sebagai link instagram.com; yang disimpan hanya username-nya.
- **Duplikat** (`/matches/duplikat/{id}`) membuat laga baru dari laga ini: cari jadwal baru (tim, kompetisi, dan jam terisi dari laga asal), lalu pilih yang dipakai ulang: logo dan warna per tim (ikut pindah sisi bila kandang dan tamu bertukar, dikosongkan bila lawan berganti), host, dan artwork. Setelah itu **Hubungkan sumber** dan **Buat pertandingan**. Skor, jam, ID sumber, dan status aktif laga asal tidak disalin.
- Tombol **Aktifkan** di header laga memindahkan output ke laga itu setelah konfirmasi. Laga aktif ditandai badge **AKTIF** di header dan di daftar laga. Grafik dan overlay mengikuti laga aktif tanpa reload input vMix. Bar bawah memeriksa skor setiap 2 detik dan overlay kamera host memeriksa perubahan setiap 5 detik.
- Laga aktif tidak bisa dihapus. Aktifkan laga lain dulu.

### URL pengaturan laga

Setiap laga punya alamat yang bisa dibaca dan dibagikan ke operator lain. Tautan lama ke detail laga, form baru, dan duplikat di bawah `/config/` dialihkan ke `/matches/`. Tautan `/config/global` dialihkan ke `/config`.

| URL | Isi |
| --- | --- |
| `/matches` | Laga aktif (atau laga pertama bila belum ada yang aktif) |
| `/matches/baru` | Form laga baru |
| `/config` | QR Saweria, artwork live reaction, URL vMix, polling, dan database host |
| `/config?tab=hosts` | Nama dan akun Instagram host |
| `/matches/duplikat/{id}` | Duplikat laga |
| `/matches/{ddmmyyyy}/{kompetisi}/{kandang}-vs-{tamu}` | Laga itu, misalnya `/matches/25112026/afc-champions-league-two/persib-bandung-vs-fc-seoul` |

Alamat dihitung dari tanggal kickoff WIB, kompetisi, dan nama tim: huruf kecil, aksen dibuang, karakter lain jadi `-`, dan kompetisi kosong jadi `tanpa-kompetisi`. Alamat tidak disimpan, jadi ikut berubah setelah laga diedit. Laga kembar mendapat akhiran `-2`, `-3` menurut urutan dibuat. Alamat yang tidak dikenal dialihkan ke `/matches`, begitu juga tautan lama `?match=<id>` (ke alamat laganya) dan `?new=1` (ke `/matches/baru`).

Kartu **Streaming** di `/config` berisi tabel semua URL output (Grup, Output, jenis input Browser atau JSON, URL, salin) dengan filter Semua/Browser/JSON. Tombol **Kolom GT laga aktif** membuka daftar kolom GT.

### Database host

Di [tab Host](/config?tab=hosts), cari, tambah, edit, atau hapus profil. Satu akun Instagram hanya bisa terdaftar sekali. Daftar awal diambil dari riwayat pertandingan, memakai nama dari laga dengan kickoff paling akhir untuk setiap akun.

Di **Pertandingan → Live reaction**, buka pemilih di kolom nama kamera lalu cari nama atau akun Instagram. Memilih profil mengisi kedua kolom. Akun baru yang diketik manual ikut masuk database setelah host laga disimpan. Mengedit atau menghapus profil tidak mengubah susunan host pada laga yang sudah disimpan, termasuk laga aktif.

## Panel operator

`http://127.0.0.1:3030/` adalah **Kontrol siaran** untuk laga aktif: kartu skor (logo, skor, jam dan babak, tombol skor, tombol status Pra-laga/Live/HT/FT), **Statistik utama** (lima baris pertama, **Lihat semua** untuk sisanya), lalu **Status sumber**, kuota, dan feed skor di kanan. **Pratinjau grafik** membuka output di tab baru.

- Tekan `1` atau `2` untuk menambah gol kandang atau tamu. Tombol `3` dan `4` mengoreksi skor. Di mode manual tombol skor dan status langsung berlaku. Di mode otomatis tombol skor terkunci, dan tombol status perlu diklik dua kali dalam 4 detik sebelum skor pindah ke manual. Jam dari BetsAPI atau MilkLife tetap berjalan di mode manual sampai status diganti.
- Di mode otomatis, **Koreksi manual** membuka tombol skor (skor pindah ke manual).
- Dashboard hanya menampilkan kartu API yang dipakai laga aktif. Kartu **Feed skor** menampilkan nama laga dari sumber skor, ID-nya, dan waktu cek terakhir. Switch di kartu itu menyalakan atau menghentikan polling. Kartu kuota muncul untuk sumber skor SportAPI (harian) dan BetsAPI (per jam). Laga manual hanya menampilkan kontrol skor dan tautan **Buka pengaturan laga**.
- Kartu **Status sumber** di kanan atas menampilkan sumber skor, statistik, dan lineup laga aktif: kapan terakhir berhasil dibaca (membaca cache server tidak mereset umurnya), error terakhir, dan **Telat** bila lewat tiga interval tanpa bacaan baru saat LIVE atau HT (skor BetsAPI 15 detik, statistik I.League 90 detik, ASEAN United FC 45 detik, sumber statistik lain 60 detik). Lineup menulis **Belum rilis**, **Sebagian** (kurang dari 11 starter), atau **Lengkap**. Setelah FT statusnya **Selesai**. Badge "n perlu dicek" muncul bila ada yang telat, error, berhenti, atau sebagian.
- **Kembali ke otomatis** tersedia setelah sumber skor mengirim data laga yang valid.
- Top bar berisi nama laga aktif ("Output aktif"), pencarian laga (⌘K atau Ctrl+K), toggle Terang/Gelap, jam WIB, dan lonceng notifikasi untuk error feed skor, kuota SportAPI atau BetsAPI di bawah 200, error sumber statistik, dan error penyimpanan.

Mode dan skor manual tersimpan per laga, jadi berganti laga aktif tidak mengubah skor laga lain.

## Hubungkan title vMix lewat JSON

Buka **Data Sources Manager → Add → JSON** dan tempel URL berikut pada PC vMix.

```text
http://127.0.0.1:3030/api/score?format=vmix
```

Kolomnya `home-score.Text` dan `away-score.Text`, persis nama field GT title (nama layer + `.Text`), sehingga **Column: Auto** di **Title Editor → Data Source** langsung memasang tiap field berdasarkan nama. vMix hanya mencocokkan nama yang sama persis; tanpa `.Text` ia jatuh ke urutan kolom dan nilainya masuk ke field yang salah. Kedua kolom mengikuti skor aktif dari panel operator dalam mode otomatis maupun manual. URL lama `/api/sportapi?format=vmix` tetap berfungsi.

## Grafik skor

`/score` menggambar semua isi grafik di atas artwork skor laga aktif (1920×1080, bisa diperbesar ke ukuran input berapa pun): kompetisi dan tanggal kickoff di kiri atas, nama tim di atas logonya di kiri dan kanan, dan kotak skor bergaris tepi tanpa warna latar di tengah. Kedua angka putih, tanpa sorotan untuk tim yang unggul. Logo digambar di kotak persegi 530×530 (logo berupa artboard persegi 1024×1024), sama dengan `/stats`. Nama tim ada di kotak selebar 600 px yang muat dua baris (44 px; di `/stats` 400 px, 38 px): nama yang tidak muat satu baris dipecah jadi dua oleh browser (`text-wrap: balance`), tidak dipadatkan, dan ukurannya selalu sama di kedua sisi. Aturan yang sama berlaku untuk nama tim di `/bottom` (pita merah, dua baris Bebas) dan header `/lineup`; nama host dan nama pemain tetap satu baris (tidak ada ruang untuk baris kedua) dan hanya dipadatkan bila tidak muat. Status di bawah kotak, sebelum kickoff kosong, berisi babak dan jam ("SECOND HALF · 67 : 12 +2:15"), "HALF-TIME", atau "FULL-TIME", dengan istilah yang sama seperti bar bawah. Angka memakai Bebas Neue, nama dan status Montserrat ExtraBold. Geometrinya ada di `src/modules/score/lib/score-layout.js`. Sebelum kickoff skor tampil "–". Pasang di vMix sebagai Web Browser input:

```text
http://127.0.0.1:3030/score
```

## Lineup

Dua halaman menampilkan kedua tim laga aktif berdampingan, dengan ukuran huruf yang sama: `/lineup` untuk starting XI dan `/lineup/cadangan` untuk pemain cadangan. Tiap tim berisi logo, nama, pelatih, dan pemain yang dikelompokkan per posisi (Kiper, Bek, Gelandang, Penyerang). Pasang masing-masing sebagai Web Browser input 1920×1080, atau 3840×2160 untuk LED; URL-nya sama dan grafiknya menyesuaikan:

```text
http://127.0.0.1:3030/lineup
http://127.0.0.1:3030/lineup/cadangan
```

Sumbernya dipilih per laga di langkah **Lineup** (langkah 4 tab Data) `/matches`: **BetsAPI**, **ASEAN United FC** (tab lineups aseanutdfc.com, data Opta, untuk Shopee Cup yang lineup-nya tidak ada di BetsAPI), **I.League** (tab Daftar Pemain ileague.id), **MilkLife**, atau tanpa lineup. Lineup tidak punya pencarian sendiri: ia memakai laga sumber itu yang sudah dipilih untuk skor atau statistik, jadi pilihan tanpa laga itu nonaktif. Laga baru otomatis memakai ASEAN atau I.League bila statistiknya dari situs itu, selain itu BetsAPI bila ada laga BetsAPI, selain itu MilkLife bila skor atau statistiknya dari MilkLife. Server mengecek paling sering sekali per menit. Lineup biasanya masuk 30–60 menit sebelum kickoff; sebelum itu layar menulis "Lineup belum tersedia". aseanutdfc.com tidak menyebut pelatih (diambil dari BetsAPI bila laga punya event BetsAPI) dan tidak menulis posisi pemain cadangan, jadi cadangan tampil tanpa label posisi. **MilkLife** dibaca dari API yang sama dengan halaman detail laga milklifesoccer.com (`dspmatch`): starter dan cadangan per tim dengan posisi terdaftar pemain (PG/BK/TG/DP → Kiper/Bek/Gelandang/Penyerang), cadangan ikut berposisi; nama ditulis kapital di awal kata karena MilkLife mencampur huruf besar dan kecil. MilkLife tidak punya pelatih (diambil dari BetsAPI bila laga punya event BetsAPI). Tidak ada formasi dan tidak ada input manual.

Untuk title GT, tambahkan Data Source JSON:

```text
http://127.0.0.1:3030/api/lineup?format=vmix
```

| Kolom (`home-` dan `away-`) | Isi |
| --- | --- |
| `home-name.Text`, `home-coach.Text` | Nama tim dan pelatih |
| `home-logo.Source` | URL lengkap logo, kosong bila tidak ada |
| `home-1-number.Text`, `home-1-name.Text`, `home-1-position.Text` … `home-11-…` | Nomor, nama, dan posisi starter |
| `home-sub-1-number.Text`, `home-sub-1-name.Text`, `home-sub-1-position.Text` … `home-sub-15-…` | Nomor, nama, dan posisi cadangan |

Jumlah kolom selalu sama (162). Slot yang tidak terisi berisi teks kosong.

## Klasemen

`/standings` menampilkan klasemen liga laga aktif di atas artwork lineup (artwork skor bila tidak ada): posisi, logo, tim, Main, M, S, K, SG, dan Poin. Kedua tim laga aktif disorot. Garis hijau di kiri baris menandai zona promosi atau playoff, garis merah zona degradasi. Pasang sebagai Web Browser input 1920×1080, atau 3840×2160 untuk LED:

```text
http://127.0.0.1:3030/standings
```

Datanya dari BetsAPI `league/table`, memakai event BetsAPI laga aktif (liga dan kedua timnya). Untuk turnamen bergrup seperti Shopee Cup, yang tampil grup tempat tim laga aktif berada. Server membaca BetsAPI paling sering sekali per 10 menit per laga, karena klasemen hanya berubah setelah laga selesai. Bila gagal, tabel terakhir tetap tampil dan server mencoba lagi semenit kemudian. Logo diambil otomatis dari CDN BetsAPI, tanpa upload. Tim yang tidak punya logo di sana tampil dengan perisai inisial. Laga tanpa event BetsAPI menampilkan "Klasemen belum tersedia".

Untuk title GT, tambahkan Data Source JSON:

```text
http://127.0.0.1:3030/api/standings?format=vmix
```

| Kolom | Isi |
| --- | --- |
| `title.Text` | "KLASEMEN" |
| `league.Text` | Nama liga dari BetsAPI, misalnya "Super League 26/27" |
| `subtitle.Text` | Musim, grup, dan pekan, misalnya "Musim 26/27 · Grup B · Pekan 4" |
| `row1-pos.Text`, `row1-team.Text` … `row20-…` | Posisi dan nama tim |
| `row1-logo.Source` | URL logo di CDN BetsAPI (tim tanpa logo: gambar transparan 1×1) |
| `row1-played.Text`, `row1-win.Text`, `row1-draw.Text`, `row1-loss.Text` | Main, menang, seri, kalah |
| `row1-gf.Text`, `row1-ga.Text`, `row1-gd.Text`, `row1-points.Text` | Gol memasukkan, kemasukan, selisih ("+13", "0", "-3"), poin |

Jumlah kolom selalu sama (223). Slot yang tidak terisi berisi teks kosong.

## Overlay live reaction

Di vMix, buat dua input **Add Input → Web Browser** berukuran **1920×1080**. Susun dari bawah ke atas dengan kamera host di lapisan paling bawah, lalu `/reaction`, lalu `/bottom`. Kedua overlay bisa dipakai sendiri-sendiri.

| Input | URL lokal | Isi |
| --- | --- | --- |
| Kamera host | `http://127.0.0.1:3030/reaction` | Artwork dengan kotak kamera transparan, nama dan Instagram host |
| Bar bawah | `http://127.0.0.1:3030/bottom` | Logo dan nama tim, skor, jam, babak, QR Saweria, dan teks berjalan |

### Artwork kamera host

1. Di **Pengaturan global → Umum → Artwork live reaction**, unggah satu PNG untuk **3 host** dan satu untuk **4 host**. Gunakan gambar penuh tanpa bar bawah, rasio 16:9, minimal 1920×1080, maksimal 4 MB. Ukuran 3840×2160 juga bisa dipakai.
2. Buat 3 atau 4 kotak kamera transparan yang terpisah dan tidak menyentuh tepi gambar. Luas tiap kotak minimal 1% dari gambar. Sisakan ruang di bawah kotak untuk nama dan Instagram. Periksa nomor kotak yang terdeteksi pada pratinjau.
3. Di **Pertandingan → Live reaction**, isi host dari kiri ke kanan sesuai nomor kamera, lalu simpan. Untuk mengganti artwork hanya pada laga itu, unggah PNG di **Artwork khusus laga ini**. Hapus gambar khusus untuk kembali memakai artwork global.

`/reaction` memilih artwork sesuai jumlah host yang tersimpan, lalu menempatkan nama dan Instagram di tengah bawah setiap kotak. Jika tidak ada laga aktif, host, atau artwork untuk jumlah host tersebut, overlay transparan kosong. Perubahan diperiksa setiap 5 detik.

### Bar bawah dan Saweria

`/bottom` memeriksa skor setiap 2 detik. Jam tampil sebagai `67 : 12` untuk sumber yang mengirim detik atau `67'` untuk sumber yang hanya mengirim menit, dengan tambahan waktu di sebelahnya (`+2:15` atau `+4`). Babak tampil dalam huruf kapital. Tanpa laga aktif, bar bawah, QR, dan teks berjalan tetap tersedia.

Unggah gambar di **Pengaturan global → Umum → QR Saweria**. Bar bawah memeriksa perubahan setiap 15 detik. Kartu QR di tab SAWERIA hanya tampil jika ada gambar.

Running text di pita merah bawah menampilkan nama dan nominal hingga 20 donasi Saweria terbaru, termasuk saat belum ada laga aktif. Teks tambahan dari pengaturan widget Running Text di dashboard Saweria (`text1`, pisahkan antaritem dengan `|`) tampil setelah donasi. Opsi `no_amount` menyembunyikan nominal donasi. Perubahan di dashboard Saweria tampil dalam sekitar 30 detik. Salin nilai parameter `streamKey=` dari URL widget di dashboard Saweria, lalu simpan sebagai `SAWERIA_STREAM_KEY` di `.env.local` dan di Environment Variables Vercel untuk deployment. Pita kosong jika belum ada donasi maupun teks tambahan, atau jika key belum diatur.

### Data vMix GT

Data laga dan host juga tersedia untuk title GT lewat data source JSON. Nama kolomnya nama layer ditambah `.Text` untuk teks dan `.Source` untuk gambar, sehingga **Column: Auto** memasang tiap field berdasarkan nama:

```text
http://127.0.0.1:3030/api/reaction?format=vmix
```

| Kolom | Isi |
| --- | --- |
| `host1-name.Text` … `host4-name.Text` | Nama host, kapital, kosong bila tidak ada |
| `host1-ig.Text` … `host4-ig.Text` | `@username`, kosong bila tidak ada |
| `home-name.Text`, `away-name.Text` | Nama tim |
| `home-score.Text`, `away-score.Text` | Skor, sama dengan `/api/score?format=vmix` |
| `home-logo.Source`, `away-logo.Source` | URL lengkap logo, kosong bila tidak ada |
| `match-clock.Text` | Jam pertandingan |
| `match-additional-time.Text` | Tambahan waktu |
| `match-period.Text` | Babak, kapital |

Tanpa `?format=vmix`, `/api/reaction` mengembalikan `{match, score, hosts, artwork, period, clock, additionalTime}`. Nilai `artwork` berisi `url`, `updatedAt`, dan `boxes` dalam koordinat 3840×2160, atau `null` bila tidak ada artwork terpilih. Belum ada PSD GT otomatis untuk template ini. Untuk membuatnya, ganti nama layer PSD desainer dengan nama kolom di atas (tanpa `.Text`/`.Source`).

## Deploy (Vercel + Neon)

Versi online membuat vMix cukup membaca URL HTTPS. PC vMix tidak perlu Node.js atau Git. Pertandingan, artwork, skor, mode, dan jadwal polling disimpan di Neon Postgres, sehingga semua instance Vercel memakai state yang sama dan data tetap ada setelah redeploy.

1. Proyek Neon **Skorina TV** (`raspy-poetry-31619593`, region `aws-ap-southeast-1`) sudah dibuat dan di-link lewat `.neon`. Ambil connection string ke `.env.neon`, bukan `.env.local`, agar `npm run dev` tidak mengubah data produksi. `neon link` ikut menulis ke `.env.local`, jadi hapus baris `DATABASE_URL` dari sana setelah link ulang.

   ```sh
   neon env pull --file .env.neon -s postgres
   node --env-file=.env.neon scripts/migrate.mjs
   ```

2. Push ke GitHub, lalu import repo ke Vercel. `vercel.json` sudah mengunci Function Region ke Singapura (`sin1`), sama dengan region Neon.
3. Tambahkan Environment Variables di Vercel.

   | Variabel | Isi |
   | --- | --- |
   | `DATABASE_URL` | URL pooled Neon (host berakhiran `-pooler`). Dipakai app. |
   | `DATABASE_URL_UNPOOLED` | URL direct Neon. Dipakai migrasi saat build. |
   | `OPERATOR_PASSWORD` | Password panel operator. Buat dengan `openssl rand -base64 24`. |
   | `SPORTAPI_KEY` | API key SportAPI.ai. |
   | `BETSAPI_TOKEN` | Token server jika memakai BetsAPI. |
   | `BETSAPI_POLL_SECONDS` | Opsional. Bawaan `5`. |
   | `SAWERIA_STREAM_KEY` | Opsional. Stream key dari URL widget di dashboard Saweria. |
   | `SPORTAPI_POLL_SECONDS` | `6` |
   | `ESPN_POLL_SECONDS`, `MILKLIFE_POLL_SECONDS`, `ASEAN_POLL_SECONDS` | Opsional. Bawaan `10`, `5`, dan `15`. |

4. Deploy. Script `vercel-build` menjalankan migrasi sebelum `next build`. Build gagal bila `DATABASE_URL` belum diisi.
5. Tempel URL ini di **Data Sources Manager → Add → JSON** vMix. Panel operator ada di `https://<nama-project>.vercel.app` dan meminta password.

   ```text
   https://<nama-project>.vercel.app/api/score?format=vmix
   ```

**Upgrade dari versi Persib vs FC Seoul.** Migrasi 0002 menjadikan Persib vs FC Seoul pertandingan pertama yang aktif dan memindahkan skornya. Setelah deploy, hapus `SPORTAPI_FIXTURE_ID` dan `ESPN_EVENT_ID` dari Environment Variables Vercel karena keduanya sekarang diatur per laga di `/matches`. Artwork Persib tidak ikut dimigrasi. Upload `public/stats/background.png` di `/matches` bila masih dibutuhkan.

| Akses | Lokal tanpa `OPERATOR_PASSWORD` | Vercel dengan `OPERATOR_PASSWORD` |
| --- | --- | --- |
| `GET /api/score`, `/api/stats`, `/api/lineup`, `/api/reaction`, artwork, logo, `/score`, `/stats`, `/lineup`, `/reaction`, `/bottom` | Hanya `127.0.0.1` | Publik, hanya baca |
| Panel operator `/`, `/matches`, `/config`, `POST /api/score`, `/api/config/*` | Hanya `127.0.0.1` | Wajib login, sesi 12 jam |

Polling skor, dari sumber mana pun, dikoordinasikan lewat kolom `next_check_at`. Request yang jatuh tempo mengambil lease 30 detik secara atomik di Postgres, lalu memanggil sumber skor setelah respons terkirim. Request lain di instance mana pun hanya membaca skor, sehingga vMix dan beberapa tab operator tidak memanggil API untuk pengecekan yang sama. Mengganti sumber atau ID laga langsung memicu pengecekan baru, walaupun laga lama sudah selesai.

Switch polling di kartu feed mengatur apakah app memanggil sumber skor untuk laga aktif. Statusnya tersimpan per laga, jadi tetap sama setelah reload, di perangkat lain, dan setelah redeploy. Default-nya aktif. Saat dihentikan, skor otomatis ditahan ke mode manual dan polling skor berhenti. Pencarian dan statistik tetap bisa memakai kuota BetsAPI. Untuk menghemat kuota SportAPI, hentikan polling sebelum laga dan mulai lagi sekitar 15 menit sebelum kickoff.

Tanpa `DATABASE_URL`, app tetap berjalan di PC vMix dan menyimpan state ke `.scoreboard/` (`config.json`, `artwork/`, `logos/`, dan satu file skor per laga). Mode ini menjadi cadangan bila internet venue putus.

## Grafik statistik pertandingan

Tambahkan **Add Input → Web Browser** di vMix dengan URL berikut. Ukuran 1920×1080 cocok karena artwork berasio hampir 16:9.

```text
https://skorina-tv.vercel.app/stats
```

Latar adalah artwork laga aktif. App menggambar kompetisi dan tanggal, logo tim, nama tim di atas logonya sejajar kotak skor, skor di dua kotak, dan isi panel statistik. Tidak ada badge UNGGUL/MENANG. Tim kandang di kiri, tamu di kanan. Tiap baris hanya teks: angka kandang, label, dan angka tamu, tanpa bar dan tanpa penanda tim yang unggul. Laga tanpa artwork memakai latar generik dengan posisi kotak dan panel yang sama: kotak berwarna tim dengan inisialnya, pita gelap "STATISTIK PERTANDINGAN", dan angka tim yang unggul di kotak putih.

- Skor berasal dari `/api/score`, jadi ikut mode otomatis atau manual operator.
- Statistik berasal dari ESPN, MilkLife, ASEAN United FC, atau BetsAPI. Tiap instance server menyimpan hasil selama 20 detik (ASEAN United FC 15 detik). Halaman mengambil `/api/stats` tiap 15 detik. Setelah laga selesai (sumber skor melaporkan hasil akhir, atau laga manual di-set FT), statistik diambil sekali lagi lalu hasil itu dipakai terus tanpa memanggil sumbernya.
- Halaman `/stats` menggambar baris tetap (penguasaan bola, tembakan, dan seterusnya). Baris yang tidak dikirim sumbernya ditiadakan, misalnya Tekel untuk MilkLife, kecuali kartu kuning dan merah yang selalu tampil. ASEAN United FC tidak punya angka kartu ("unavailable" di situsnya), jadi barisnya berisi "–". Di dalam panel tiap baris berisi angka Nunito Sans (lebih besar untuk tiga baris pertama), dan label Montserrat, tanpa bar. Preview di dashboard masih menampilkan bar berwarna tim (penguasaan bola satu bar terbagi, akurasi umpan skala 0–100 per sisi, hitungan lain dibagi nilai terbesar pasangan) dan menebalkan sisi yang unggul. Halaman ini untuk pratinjau. Siaran memakai title GT di bawah, yang tetap memakai tata letak lama.
- Sebelum kickoff atau tanpa sumber statistik, semua angka tampil “–”. MilkLife baru mengirim statistik setelah kickoff. BetsAPI menampilkan “–” untuk data yang tidak dikirim, termasuk total tembakan bila salah satu dari tiga komponennya kosong. Untuk sumber lain setelah kickoff, hitungan yang belum dikirim tampil 0 dan penguasaan bola tampil 50% / 50%. Persentase lain tetap "–" sampai sumbernya mengirim angkanya.
- API ESPN dan MilkLife tidak resmi dan bisa berubah. Halaman aseanutdfc.com dibaca dari HTML-nya, jadi ikut rusak bila tata letak situsnya berubah. Bila gagal, panel menampilkan "–", skor tetap berjalan, dan lonceng di panel operator menampilkan errornya.

### Layer statistik per sumber

Nama layer sama di semua sumber, jadi satu title GT bisa dipakai lintas laga selama layernya tersedia. Di GT dan JSON vMix, nama layer ditulis huruf kecil dengan tanda hubung dan diawali sisinya, misalnya `PenguasaanBola` menjadi `home-penguasaan-bola` dan `away-penguasaan-bola`. Daftar lengkapnya ada di `src/modules/stats/lib/catalog.js`. Persentase dikirim sebagai angka 0–100.

| Layer | Statistik | ESPN | MilkLife | ASEAN | BetsAPI |
| --- | --- | :-: | :-: | :-: | :-: |
| `PenguasaanBola` | Penguasaan Bola (%) | ✓ | ✓ | ✓ | ✓ |
| `Tembakan` | Tembakan | ✓ | ✓ | ✓ | ✓ |
| `TepatSasaran` | Tembakan Tepat Sasaran | ✓ | ✓ | ✓ | ✓ |
| `TembakanMeleset` | Tembakan Meleset |  | ✓ | ✓ | ✓ |
| `TembakanDiblok` | Tembakan Diblok | ✓ | ✓ | ✓ | ✓ |
| `AkurasiTembakan` | Akurasi Tembakan (%) | ✓ |  | ✓ |  |
| `Penyelamatan` | Penyelamatan | ✓ | ✓ | ✓ | ✓ |
| `SepakPojok` | Sepak Pojok | ✓ | ✓ | ✓ | ✓ |
| `Offside` | Offside | ✓ | ✓ | ✓ | ✓ |
| `Pelanggaran` | Pelanggaran | ✓ | ✓ | ✓ | ✓ |
| `KartuKuning` | Kartu Kuning | ✓ | ✓ |  | ✓ |
| `KartuMerah` | Kartu Merah | ✓ | ✓ |  | ✓ |
| `Umpan` | Umpan | ✓ | ✓ |  |  |
| `UmpanSukses` | Umpan Sukses | ✓ | ✓ | ✓ |  |
| `UmpanGagal` | Umpan Gagal |  | ✓ |  |  |
| `AkurasiUmpan` | Akurasi Umpan (%) | ✓ | ✓ | ✓ |  |
| `AkurasiUmpanSilang` | Akurasi Umpan Silang (%) | ✓ |  |  |  |
| `AkurasiUmpanPanjang` | Akurasi Umpan Panjang (%) | ✓ |  |  |  |
| `Tekel` | Tekel | ✓ |  |  |  |
| `TekelSukses` | Tekel Sukses | ✓ |  |  |  |
| `AkurasiTekel` | Akurasi Tekel (%) | ✓ |  |  |  |
| `Intersepsi` | Intersepsi |  | ✓ |  |  |
| `Sapuan` | Sapuan | ✓ | ✓ |  |  |
| `SapuanSukses` | Sapuan Sukses | ✓ |  |  |  |
| `GolPenalti` | Gol Penalti | ✓ |  |  |  |
| `TendanganPenalti` | Tendangan Penalti | ✓ |  |  |  |


### Versi GT Title (PSD)

`Skorina-Statistik.psd` (1920×1080, 8-bit) berisi artwork sebagai satu layer gambar dan layer teks asli. Satu title bisa dipakai untuk semua laga karena nama layernya generik. Import teks sebagai field data memerlukan vMix edisi Advanced atau lebih tinggi. Font teks adalah Arial Bold dan Arial Black (skor), yang tersedia di Windows dan macOS.

Tambahkan data source JSON berikut di vMix. Nama kolomnya sama dengan nama field GT, yaitu nama layer (huruf kecil dengan tanda hubung) ditambah `.Text`: `home-name.Text`, `away-name.Text`, `home-score.Text`, `away-score.Text`, lalu `home-<layer>.Text` dan `away-<layer>.Text` untuk setiap layer sumber statistik laga aktif (tabel di atas), misalnya `home-tembakan.Text`. Dengan begitu **Column: Auto** memasang semua field berdasarkan nama, apa pun urutan layer di PSD. Layer PSD tetap bernama tanpa `.Text` (`home-tembakan`), karena vMix menambahkannya sendiri. `/api/score?format=vmix` memakai `home-score.Text` dan `away-score.Text` yang sama. Laga ESPN mengirim 50 kolom, laga MilkLife 38, dan laga tanpa statistik hanya nama dan skor. `Umpan` kini angka saja, tanpa umpan sukses dalam kurung. Kolom GT untuk laga aktif juga tercantum di kartu **URL vMix** di `/config`.

```text
https://skorina-tv.vercel.app/api/stats?format=vmix
```

PSD tidak berisi layer `home-name` dan `away-name` karena halaman `/stats` memakai logo tim. Tambahkan layer teks dengan nama itu di Photoshop bila diperlukan. Title GT lama dengan layer `Persib_…`, `Seoul_…`, atau format lama `Skor_Home`/`Home_…` harus dibuat ulang (`npm run gt:psd`) dan di-import ulang sekali.

PSD saat ini hanya berisi baris yang digambar `/stats`. Untuk layer lain di tabel, tambahkan layer teks dengan nama kolomnya (misalnya `home-intersepsi`) di Photoshop. Artwork tiap laga boleh memilih layer mana saja yang ditampilkan.

Buat ulang PSD dengan `npm run gt:psd`. Hasilnya ada di `dist/` (diabaikan Git). Skrip memakai geometri yang sama dengan halaman `/stats` (`src/modules/stats/lib/stats-layout.js`), sedangkan nama layer diambil dari kolom JSON vMix. Artwork pratinjau default-nya `public/stats/background.png`. Pakai `--artwork=<file>` untuk artwork laga lain. Pratinjau teks digambar oleh `scripts/gt-psd/render.py`, yang butuh Python dengan Pillow dan numpy (`PYTHON=/path/ke/python npm run gt:psd`).

```sh
npm run gt:psd                                        # tanpa folder, kotak teks
npm run gt:psd -- --artwork=artwork-indonesia.png     # artwork laga lain
npm run gt:psd -- dist/stat-point.psd --point-text    # point text
npm run gt:psd -- dist/stat-folder.psd --folders      # dengan folder
```

Default-nya tanpa folder, karena layer di dalam folder bisa hilang saat import di GT.

## API lokal dan SportAPI.ai

Untuk mengecek respons JSON, buka URL ini di browser pada PC vMix atau jalankan perintah berikut di PowerShell.

```powershell
curl.exe http://127.0.0.1:3030/api/score
```

| Field `GET /api/score` | Isi |
| --- | --- |
| `match` | Laga aktif: nama dan warna tim, kompetisi, kickoff, sumber data, dan URL artwork. `null` bila belum ada laga aktif. |
| `mode` | `auto` atau `manual`. Laga bersumber skor manual selalu `manual`. |
| `source` | Sumber skor laga aktif: `sportapi`, `espn`, `milklife`, `asean`, `betsapi`, atau `null` untuk manual. |
| `interval` | Jeda cek skor (detik) saat laga berjalan dan HT, dari `*_POLL_SECONDS` sumber itu. |
| `score` | Skor yang ditampilkan. `home` untuk tim kandang, `away` untuk tim tamu, plus `status` dan `minute`. Angka bisa `null` sebelum tersedia. MilkLife dan BetsAPI menyediakan `clockStart` (titik nol jam laga, ISO 8601) yang dipakai halaman untuk menampilkan detik. |
| `live` | Data terakhir dari sumber skor untuk laga aktif, termasuk `id`, `homeTeam`, dan `awayTeam`. Bisa `null` sebelum data masuk. |
| `checkedAt` | Waktu pengecekan feed terakhir yang berhasil dalam format ISO 8601. |
| `quota` | Sisa kuota SportAPI harian (dan bulanan pada paket Free) atau BetsAPI per jam (`period` bernilai `hour` dan `resetAt` dalam ISO 8601). `null` bila belum diketahui. |
| `error` | Pesan jika feed bermasalah atau API key belum diisi. Skor valid terakhir tetap tersedia di `score`. |

Next.js mengirim API key dari `.env.local` sebagai header `X-Api-Key`. Polling mengambil detail satu fixture (`https://sportapi.ai/api/fixtures/<id>`). Pencarian di `/matches` memakai `https://sportapi.ai/api/fixtures/date/<YYYY-MM-DD>`. Lihat [dokumentasi fixture SportAPI](https://sportapi.ai/docs#fixtures) untuk kontrak upstream.

Feed SportAPI bisa tiba puluhan detik setelah gol. Pada jeda bawaan 6 detik, tiga jam polling live memakai paling banyak sekitar 1.800 request. Sebelum laga, app polling tiap 30 detik. Saat laga berjalan dan HT, app memakai jeda `*_POLL_SECONDS` sumbernya. Tab operator dan grafik berbagi polling upstream yang sama. Setelah hasil akhir, SportAPI berhenti dan sumber skor otomatis lain tetap dicek tiap 30 detik.

Pencarian BetsAPI menggabungkan jadwal dari dua tanggal UTC yang mencakup satu hari WIB. Server mengambil hingga 8 halaman per tanggal UTC untuk masing-masing endpoint `/v1/events/upcoming` dan `/v1/events/ended` yang relevan, ditambah `/v1/events/inplay` untuk hari ini. Server menyaring laga berdasarkan waktu kickoff WIB dan menyimpan hasil pencarian selama 60 detik.

Skor serta statistik berbagi satu permintaan `/v1/event/view` per ID laga pada instance server yang sama. Hasil yang berhasil dipakai ulang selama 4 detik. Saat kuota habis, server menunggu waktu reset dari BetsAPI. Jika token ditolak, server mencoba lagi setelah 60 detik.

ESPN dibaca dari `site.api.espn.com/apis/site/v2/sports/soccer/all/summary?event=<id>`, MilkLife dari `https://milklifesoccer.com/competition/api/vpertandingan/<id>`. Keduanya publik dan tidak resmi. ASEAN United FC dibaca dari HTML `https://aseanutdfc.com/<turnamen>/match/<id>/details` (skor, status, nama tim), `/stats` (statistik), dan `/lineups`; `/live/...` tidak dibaca karena dilarang robots.txt situsnya.

## Mesin pencari

Semua halaman dan API dijaga agar tidak diindeks. `robots.txt` berisi `Disallow: /`, setiap halaman membawa meta `robots` `noindex, nofollow`, dan setiap respons, termasuk JSON vMix dan artwork, membawa header `X-Robots-Tag: noindex, nofollow, noarchive`.

Lihat [data flow scoreboard](docs/data-flow.md) untuk alur server dan browser. Jalankan `npm test` untuk memeriksa validasi pertandingan dan artwork, URL pengaturan laga, store config dan skor (Postgres diuji dengan PGlite), migrasi, adapter skor SportAPI/ESPN/MilkLife/ASEAN United FC/BetsAPI, katalog dan pemetaan statistik, lease polling, pencarian dan pencocokan nama tim, serta `robots.txt`.
