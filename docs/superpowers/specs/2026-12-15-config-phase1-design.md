# /config fase 1: header, checklist, tab, halaman global

Sumber: `docs/ux-review/config/CONFIG-UX.md` ("Urutan implementasi" langkah 1) dan mockup `config-list.html`, `config-tampilan.html`, `config-live-reaction.html`, `config-global.html`. Masalah user: semua pengaturan ada di satu halaman yang makin panjang. Murni UI: tanpa migrasi, API, atau perubahan output/vMix.

## Yang dibuat

1. **Header laga** (`match-header.jsx`) di atas editor laga tersimpan: logo kecil kedua tim (bila ada), "Home vs Away", kompetisi · tanggal · jam WIB, lalu badge **AKTIF** atau tombol **Aktifkan** (konfirmasi), **Duplikat**, dan menu ⋯ berisi **Hapus** (hanya laga nonaktif, konfirmasi).
2. **Checklist "Siap siaran n/m"** (`readiness-checklist.jsx`, logika di `config/lib/readiness.js`), dihitung dari data laga, bukan dari kesehatan feed (itu nomor 4):
   - Skor: selalu siap; detail penyedia atau "Manual".
   - Statistik / Lineup: siap bila sumber dipilih; tanpa sumber = "Tanpa", abu-abu, tidak dihitung di penyebut.
   - Logo: siap bila dua logo ada; selain itu peringatan ("1 dari 2", "Belum ada").
   - Artwork: siap bila artwork skor dan statistik ada (lineup memakai artwork skor bila kosong); selain itu peringatan dengan yang kurang.
   - Host: siap bila host terisi (3–4); kosong = peringatan "Belum diisi".
   Klik item membuka tabnya (Skor/Statistik/Lineup → Data, Logo/Artwork → Tampilan, Host → Live reaction).
3. **Tab Data / Tampilan / Live reaction** di `?tab=` (`data` bawaan, `tampilan`, `reaction`), diganti dengan History API (tanpa request ke server). Data = form 3 langkah yang ada (tombol Aktifkan/Duplikat/Hapus pindah ke header). Tampilan = kartu Logo + tiga Artwork. Live reaction = kartu host. Semua tab tetap terpasang (disembunyikan) supaya draf form tidak hilang saat pindah tab.
4. **Laga baru** (`/config/baru`): hanya form 3 langkah + catatan bahwa logo, artwork, dan host diisi setelah disimpan.
5. **Halaman global** `/config/global`: kartu Saweria + kartu URL vMix, ikon pengaturan baru di sidebar. Dihapus dari halaman laga.
6. **Daftar laga**: dikelompokkan **Hari ini / Akan datang / Sebelumnya** (WIB), baris berisi jam, kompetisi, tim, dan badge AKTIF. Klik hanya membuka editor; tombol aktifkan pindah ke header.
7. **Top bar**: label "Output aktif" di atas nama laga aktif.
8. **Pengaman draf**:
   - Pindah ke laga lain (daftar, Baru, ⌘K tidak termasuk) saat form Data berubah dan belum disimpan → dialog "Buang perubahan?".
   - Menyimpan laga yang nama timnya diubah → dialog: **Simpan sebagai laga baru** (laga lama tetap) atau **Timpa laga ini**.

## Di luar cakupan

Pratinjau lokal sebelum upload, warna di kartu logo, riwayat host, baris sumber per kebutuhan dengan status live (langkah 2–3 CONFIG-UX), pemeriksaan sumber per laga nonaktif.
