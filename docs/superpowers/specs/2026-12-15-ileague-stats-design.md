# Sumber statistik I.League (ileague.id)

Disetujui user 14–15 Des 2026 ("ok coba test jd ada 2 sumber yah").

## Masalah

BetsAPI tidak mengirim pelanggaran, offside, penyelamatan, total tembakan, dan tembakan diblok untuk BRI Super League (dicek di `event/view` Persib vs PSS menit 82–88 dan di halaman web BetsAPI; PSIM vs Arema sama). Akibatnya 5 dari 9 baris `/stats` berisi "–". Kuncinya memang tidak ada (`fouls`, `offsides` dipakai di docs dan muncul di laga Shopee Cup), jadi bukan salah nama.

## Sumber

Situs resmi liga, `https://www.ileague.id/result/detail/{kompetisi}/{tanggal}/{kandang}/{tamu}`, contoh `BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_`. HTML server-rendered, `cache-control: no-store`, tanpa API JSON. robots.txt mengizinkan `*`.

Blok `<div class="row match-stats">` berisi `<li>` dengan tiga `<span>`: nilai kandang, label, nilai tamu (urutan DOM; kelas `left`/`right` tidak konsisten di baris pertama). 12 label: Penguasaan bola %, Tembakan ke gawang, Total tembakan, Akurasi tembakan %, Umpan sukses, Umpan gagal, Tendangan sudut, Tekel sukses, Offside, Pelanggaran, Kartu Kuning, Kartu Merah.

Pengamatan:
- Live (Persib vs PSS, 20.47–20.50 WIB): angka berubah sekali dalam ~3 menit (umpan 445→476, pelanggaran 8→9).
- Sebelum kickoff: label ada, nilai kosong.
- Skor di halaman tidak live (0:0 saat laga 3–2), jadi **skor tetap dari sumber skor** (BetsAPI). Hanya statistik yang dipakai.
- URL laga yang tidak ada mengarah ke beranda (HTTP 200, tanpa `match-stats`).
- Tidak ada penyelamatan dan tembakan diblok.

## Desain

Sumber statistik keenam, `ileague` (label "I.League"), hanya untuk statistik.

- **ID**: path setelah `/result/detail/`, huruf besar dipertahankan. Operator menempel URL halaman laga (seperti ASEAN). `ileagueMatchId(input)` menerima URL atau ID; `isIleagueMatchId` memeriksa bentuk `{kompetisi}/{YYYY-MM-DD}/{kandang}/{tamu}`.
- **Data**: kolom `ileague_match_id`, `ileague_label` (migrasi 0011), file store, `parseMatchInput`, `statsSources`, `providerLabel`, `idField`, `labelField`.
- **Parser** (`stats/mappers/ileague-page.js`): `parseIleagueStats(html)` → `{label: [home, away]}` atau null bila bukan halaman laga; `parseIleagueDetails(html, id)` → `{home, away, competition, kickoffAt}` dari `<title>` ("…, HOME vs AWAY"), tanggal di ID, dan "Kick Off <b>19:00 WIB</b>".
- **Katalog**: kunci `ileague` untuk 13 layer: PenguasaanBola, Tembakan, TepatSasaran (= "Tembakan ke gawang"), AkurasiTembakan, Umpan (sukses + gagal), UmpanSukses, UmpanGagal, AkurasiUmpan (dihitung: sukses / (sukses + gagal), dibulatkan), SepakPojok, TekelSukses, Offside, Pelanggaran, KartuKuning, KartuMerah. Laga dianggap mulai bila ada satu nilai terisi.
- **Polling**: adapter di `stats-query.js` dengan `cacheMs` 30 detik, timeout 8 detik. Bila satu baca gagal, hasil terakhir yang berhasil tetap dikirim bersama `error` (hanya untuk sumber ini).
- **Config**: kartu I.League di langkah Statistik dengan input URL + tombol Cek (`/api/config/search/ileague?url=`), seperti ASEAN. Tidak ditambahkan ke langkah jadwal.
- **/stats**: tanpa perubahan tampilan; baris mengikuti layer yang tersedia, jadi 9 baris terisi (Penyelamatan hilang).

## Test

Fixture HTML asli: live menit 88, FT 4–2, sebelum kickoff (Arema vs Persib), dan beranda (URL salah). Test parser, mapper (termasuk akurasi umpan dan pra-laga), `ileagueMatchId`, `parseMatchInput` dengan sumber `ileague`, dan store.
