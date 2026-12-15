# Sumber lineup per laga (BetsAPI atau ASEAN United FC)

Disetujui user 15 Des 2026 ("gas", nomor 1 dari urutan kerja setelah review UX Codex).

## Masalah

`/lineup` hanya membaca BetsAPI (`event/lineup`). Untuk Shopee Cup lineup BetsAPI tidak pernah terisi (Persib vs JDT 17 Des masih `[]` per 14 Des). Situs resmi aseanutdfc.com punya tab `/match/{id}/lineups` (data Opta): starter per posisi dan cadangan, dengan nomor punggung (Lion City vs Persib 10 Des lengkap).

## Desain

- **Data**: kolom `lineup_source` (`betsapi` | `asean` | null), migrasi 0012. Laga lama yang punya `betsapi_event_id` diisi `betsapi` (perilaku lama). File store membaca hal yang sama untuk config lama.
- **Tanpa pencarian sendiri**: lineup memakai ID laga yang sudah dipilih untuk skor atau statistik (`betsapiEventId` / `aseanMatchId`). `parseMatchInput` menolak sumber lineup tanpa ID-nya dan menyimpan ID yang hanya dipakai lineup. Form lama tanpa `lineupSource` dibaca seperti backfill.
- **Parser** `parseAseanLineup(html, coaches)` di `lineup/mappers/asean-lineup.js`: `<h3>` Goalkeepers/Defenders/Midfielders/Forwards/substitutes, tiap grup `team-1` dan `team-2` berisi baris `td.scr` (nomor) dan `td.plyr` (nama, inisial depan seperti "F. Maulana"). "Sorry, no data available" atau tanpa grup → null. Posisi dipetakan ke kunci BetsAPI (Guard, Defender, Midfielder, Forward) supaya grafik dan GT tidak berubah; cadangan tanpa posisi (label kosong).
- **Pelatih**: ASEAN tidak punya; diambil dari BetsAPI `event/view` bila laga punya ID BetsAPI.
- **Polling**: tab `lineups` dibaca paling sering sekali per menit, melewati cache Cloudflare situs (`?_=`), seperti tab `stats`.
- **Config**: pilihan "Lineup" (BetsAPI, ASEAN United FC, Tanpa lineup) di langkah Statistik; opsi yang ID-nya belum dipilih dinonaktifkan dengan keterangan. Default laga baru: ASEAN bila statistik ASEAN, selain itu BetsAPI bila ada ID BetsAPI.
- **Kolom vMix lineup tidak berubah.**

## Test

Fixture asli: lineup Lion City vs Persib (lengkap) dan Persib vs JDT (belum rilis). Test parser, `parseMatchInput` (default, validasi, ID khusus lineup), store, dan migrasi backfill.
