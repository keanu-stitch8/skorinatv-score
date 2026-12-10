# Fase 3: template Live Reaction (host, skor, logo tim) untuk vMix

Status: disetujui user 10 Des 2026. Belum ada plan.

## Tujuan

Overlay "SKORINA TV LIVE REACTION" (3840×2160) dipakai sebagai satu Browser input vMix di atas empat kamera host. Kotak kamera di template transparan. Overlay menampilkan nama dan IG 3–4 host, nama dan logo kedua tim, skor, jam pertandingan, dan babak dari laga aktif. Data yang sama juga tersedia sebagai baris JSON vMix untuk title GT.

Sumber desain: `~/Downloads/Template_VMix_Transparant.psd` (dan mockup `Template_VMix_Transparant.png`, berisi contoh Lion City Sailors vs Persib). Latarnya diambil dari layer PSD `Rectangle 1 copy` dan sudah disimpan di `public/reaction/background.png` (3840×2160, RGBA, bersih tanpa teks/logo). Untuk mengambilnya lagi, gunakan `ag-psd` dengan `useImageData: true` dan stub `initializeCanvas`, lalu tulis layer pertama lewat `sharp`.

## Keputusan user

- Data host disimpan **per laga** dan diisi di `/config`.
- Logo tim **diupload per laga** (tanpa logo otomatis dari ESPN).
- Pendekatan **A**: halaman `/reaction` (Browser input) plus API `/api/reaction` (`?format=vmix` untuk GT).
- Kolom berbahasa Inggris: `host1-name`, `host1-ig`, … (bukan `host1-nama`).
- Font Avenir diganti **Nunito Sans** (Google Fonts). Bebas Neue dari Google Fonts, Arial bawaan sistem.
- Jam berformat **"67 : 12"** dan tambahan waktu tampil terpisah ("+2:15").
- Istilah FIFA: `match-time` → **`match-clock`**, `match-babak` → **`match-period`**, tambahan waktu → **`match-additional-time`** (Laws of the Game: *periods of play*, *additional time*).

## 1. Data

Migrasi **0007** (0006 sudah dipakai sumber ASEAN):
- `matches.hosts jsonb not null default '[]'` berisi `[{name, ig}]`, paling banyak 4 dan berurutan host 1–4.
- Tabel `match_logos`: `match_id uuid` (FK `matches`, cascade), `side text` (`home|away`), `content bytea`, `content_type text`, `updated_at timestamptz`, PK `(match_id, side)`. Tabelnya terpisah agar daftar laga tidak ikut memuat byte gambar (pola `match_artwork`).

File store: `hosts` disimpan di `config.json` (laga lama dibaca sebagai `[]`), logo di `.scoreboard/logos/{id}-{side}`.

`parseHosts(input)` (di `config/lib/hosts.js`, fungsi murni):
- Baris yang nama dan IG-nya kosong dibuang. Hasil boleh `[]` (laga tanpa live reaction).
- Bila ada isinya, host 1–3 wajib punya nama dan IG, host 4 opsional. Kalau host 4 diisi, nama dan IG-nya wajib dua-duanya.
- Nama di-trim, maksimal 24 karakter. IG di-trim, `@` di depan dan URL `instagram.com/` dibuang, hanya boleh `[A-Za-z0-9._]` dengan panjang 1–30.
- Error per field memakai bahasa Indonesia, mis. `{ 'hosts.1.ig': 'IG host 2 wajib diisi.' }`.

Validasi logo (`inspectLogo` di `config/lib/artwork.js`, memakai pembaca ukuran yang sama): PNG atau JPEG, maksimal 1 MB, tanpa syarat rasio.

`publicMatch` menambah `hosts` (`[{name, ig}]`, IG tanpa `@`), `homeLogoUrl`, dan `awayLogoUrl` (`/api/config/matches/{id}/logo/{side}?v=<updatedAt>`, atau null). Duplikat laga ikut menyalin `hosts`, tapi logo tidak disalin (sama seperti artwork).

## 2. Operator `/config`

Kartu baru **"Live reaction"** (`config/components/reaction-card.jsx`) muncul di bawah form laga untuk laga yang sudah tersimpan, di tempat kartu artwork dirender:
- Empat baris host, masing-masing berisi input Nama dan IG (placeholder `@username`). Baris 4 berlabel "opsional". Tombol **Simpan host** memanggil `PUT /api/config/matches/{id}/hosts` dengan body `{hosts}`, lalu error per field tampil di bawah input.
- Dua slot logo (Home / Away) dengan preview di kotak gelap, tombol Upload/Ganti, dan tombol Hapus.

Endpoint baru:
- `PUT /api/config/matches/{id}/hosts` (operator) → `{match}` atau 422 `{errors}`. Host sengaja tidak dimasukkan ke form 3 langkah agar validasi `parseMatchInput` tidak berubah.
- `GET /api/config/matches/{id}/logo/{side}` (publik, `Cache-Control: immutable`), `PUT` (operator, body = byte gambar), `DELETE` (operator). Side selain `home|away` → 404.

Kartu URL vMix (`vmix-card.jsx`) ditambah `/reaction` (Browser input, 3840×2160 atau 1920×1080) dan `/api/reaction?format=vmix`.

## 3. Jam dan babak

Fungsi murni `reactionClock(score, now)` di `score/lib/periods.js` dipakai bersama oleh halaman dan API. Fungsi ini memakai `liveClock` yang sudah ada dan mengembalikan `{period, clock, additionalTime}`.

`period` (huruf kecil sesuai FIFA, ditampilkan KAPITAL karena layer PSD all caps):

| Status skor | `period` |
| --- | --- |
| Scheduled | `""` |
| LIVE, babak `1ST` / `2ND` / `ET1` / `ET2` | `first half` / `second half` / `extra time first half` / `extra time second half` |
| LIVE tanpa menit (manual, ASEAN) | `live` |
| HT | `half-time` |
| FT / AET / PENS | `full-time` / `after extra time` / `penalties` |
| Postponed / Cancelled / Suspended | `postponed` / `cancelled` / `suspended` |

`clock` dan `additionalTime`:
- LIVE dengan `clockStart` (MilkLife): `"67 : 12"` (menit : detik, dengan spasi seperti placeholder PSD `00 : 00 : 00`), berhenti di `"45 : 00"`/`"90 : 00"`/`"105 : 00"`/`"120 : 00"`. Tambahan waktu `"+2:15"`.
- LIVE dengan menit saja (ESPN, SportAPI): `"67'"`, dengan tambahan waktu `"+4"`.
- Selain itu kedua nilai `""`.

## 4. Halaman `/reaction`

- `src/app/reaction/page.js` (server: `connection()`, `getScore()`) merender `reaction/components/reaction-graphic.js` (client). Modul baru `src/modules/reaction` hanya bergantung ke `score` dan `config/lib` (arah dependensi tetap satu arah).
- Kanvas 3840×2160 diskalakan ke viewport (pola `useCanvasScale` di `stats-graphic.js`). `html`/`body` transparan (tanpa `bg-black`), supaya alpha kotak kamera tembus di vMix. Latar memakai `<img src="/reaction/background.png">`.
- Data: `useScore(initial)` (snapshot membawa `match` dengan `hosts` dan URL logo), jam lewat `useLiveClock` yang dibungkus `reactionClock`. Pindah laga aktif langsung mengganti isi overlay tanpa reload.
- Teks memakai warna putih, rata tengah, KAPITAL (kecuali IG), dan mengecil otomatis bila melebihi lebar maksimum (ukur `scrollWidth`, lalu `transform: scaleX` atau perkecil `font-size`).

Geometri dari layer PSD (piksel 3840×2160, `x` = pusat horizontal; `y` = tepi atas bbox glyph):

| Elemen | Layer PSD | Font | Ukuran | x | y | Lebar maks |
| --- | --- | --- | --- | --- | --- | --- |
| Nama host 1–4 | NAP, saldy, EDKUR, Gilbran | Nunito Sans 900 | 53 | 622 / 1487 / 2349 / 3219 | 1570 | 400 |
| IG host 1–4 | @nanatakgentar, … | Nunito Sans 500 | 32 | sama | 1628 | 400 |
| Nama home / away | Home Team / Away Team | Bebas Neue | 74 | 1411 / 2421 | 1844 | 560 |
| Skor home / away | Score Home / Score Away | Bebas Neue | 138 | 1847 / 1990 | 1811 | 120 |
| Jam (+ tambahan waktu) | Times | Nunito Sans 900 | 32 | 1921 | 1746 | 220 |
| Babak | Babak | Arial Bold | 26 | 1921 | 1953 | 250 |
| Logo home / away | Logo Club Home / Away | gambar | `contain` | pusat (928, 1842) / (2902, 1842) | | kotak ±220×270 |

Placeholder logo di PSD berukuran 124×124, sedangkan crest di mockup PNG sekitar 210×270. Ukuran akhir kotak logo dan baseline teks dicocokkan dengan menumpuk render `/reaction` (data contoh yang sama dengan mockup) di atas `Template_VMix_Transparant.png` dengan opacity 50%.

Kasus kosong: host 4 kosong membuat tab ke-4 tampil tanpa teks, dan laga tanpa host membuat keempat tab kosong. Logo kosong berarti slotnya kosong. Tanpa laga aktif, hanya latar yang tampil. Skor null tampil "–". Jam dan babak kosong berarti teksnya tidak tampil.

## 5. API `/api/reaction`

`src/app/api/reaction/route.js`, publik untuk vMix (`requireReader`), `force-dynamic`.

- Tanpa parameter: `{match, score, hosts, period, clock, additionalTime}`.
- `?format=vmix` mengembalikan `[row]`. Nama kolom mengikuti aturan vMix GT (layer + `.Text` untuk teks, layer + `.Source` untuk gambar), supaya Auto mapping mengikat berdasarkan nama:

| Kolom | Isi |
| --- | --- |
| `host1-name.Text` … `host4-name.Text` | Nama KAPITAL, `""` bila kosong |
| `host1-ig.Text` … `host4-ig.Text` | `@username`, `""` bila kosong |
| `home-name.Text`, `away-name.Text` | Nama tim |
| `home-score.Text`, `away-score.Text` | Sama dengan `toVmixScoreRow` |
| `home-logo.Source`, `away-logo.Source` | URL absolut logo (origin request), `""` bila tidak ada |
| `match-clock.Text` | `clock` |
| `match-additional-time.Text` | `additionalTime` |
| `match-period.Text` | `period` KAPITAL |

Mapper murni `toVmixReactionRow(snapshot, origin, now)` ditaruh di `reaction/mappers/vmix-reaction.js`.

## 6. Test dan verifikasi

- Unit: `parseHosts` (kosong, 3 host, 4 host, host 4 setengah terisi, IG dengan `@`/URL/karakter ilegal), `inspectLogo`, `reactionClock` (semua status di tabel, MilkLife dengan detik, ESPN dengan menit, tambahan waktu), dan `toVmixReactionRow` (kolom lengkap, host 4 kosong, logo kosong, URL absolut).
- Store: `hosts` dan logo tersimpan, terbaca, dan terhapus di PGlite dan file store. Migration test 0007.
- Browser (build di port 3031): `/reaction` di atas latar gelap, laga 3 vs 4 host, nama panjang yang mengecil, logo ada/tidak, jam MilkLife berjalan, dan pindah laga aktif. Overlay dibandingkan dengan mockup PNG. Di `/config`, simpan host dengan error validasi lalu upload/hapus logo.
- Docs: README (bagian vMix: Browser input `/reaction`, kolom `/api/reaction?format=vmix`) dan HANDOFF.

## Di luar cakupan

- PSD GT otomatis untuk template ini (`npm run gt:psd` versi reaction). Bisa dibuat nanti dengan mengganti nama layer PSD desainer ke nama kolom di atas.
- Logo otomatis dari ESPN/SportAPI.
- Animasi masuk/keluar teks.
