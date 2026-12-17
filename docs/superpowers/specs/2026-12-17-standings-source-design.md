# Sumber klasemen per laga

Disetujui user 17 Des 2026 malam ("gas"). Lanjutan `2026-12-17-standings-design.md`. Dikerjakan inline, tanpa subagent.

## Latar

Persib vs JDT (17 Des) selesai 0-0, tapi BetsAPI masih menulis event *in play* di 90' dan tabelnya belum dihitung ulang. aseanutdfc.com sudah update (JDT 10, Persib 7). User: klasemen harus punya sumber sendiri seperti skor, statistik, dan lineup.

## Keputusan

1. Kolom baru `standingsSource`: `asean` | `ileague` | `betsapi` | null ("Tanpa klasemen"). Migrasi **0017**.
2. Seperti lineup, klasemen **tidak punya pencarian sendiri**: memakai ID laga yang sudah dipilih untuk skor atau statistik.
   - ASEAN: turnamen dari `aseanMatchId` (`{turnamen}/{match}`) → `https://aseanutdfc.com/{turnamen}/standings`.
   - I.League: kompetisi dari `ileagueMatchId` (`{kompetisi}/{tanggal}/{home}/{away}`) → `https://www.ileague.id/table/index/{kompetisi}`.
   - BetsAPI: liga dari event (seperti sekarang).
3. **Default** (form baru dan backfill migrasi): ASEAN bila statistik dari ASEAN, I.League bila statistik dari I.League, selain itu BetsAPI bila laga punya event BetsAPI, selain itu null.
4. Interval baca: situs resmi tiap **60 detik**, BetsAPI tiap **2 menit**; gagal → data terakhir tetap tampil, coba lagi 60 detik kemudian.
5. Tampilan `/standings` dan kolom GT tidak berubah.
6. Di luar cakupan: kolom Form dan laga berikutnya I.League, baris klasemen di kartu Status sumber dashboard, pengaturan interval di tab Polling.

## Parser situs (dicek 17 Des, fixture di `test/fixtures/`)

**ASEAN** (`asean-standings-acc.html`): `<script type="application/ld+json">` berisi `@graph`; salah satu node `ItemList` ("SHOPEE CUP™ Group Standings") memuat `ItemList` per grup (`name: "Group B"`). Tiap `ListItem.item` adalah `SportsTeam` dengan `name`, `url` (`…/team/{id}/details`), `logo`, dan `additionalProperty` (`rank`, `matchesPlayed`, `matchesWon`, `matchesDrawn`, `matchesLost`, `goalsFor`, `goalsAgainst`, `goalDifference` "+13", `points`).
- Grup: yang memuat ID tim laga aktif; tidak ada yang cocok → satu-satunya grup, selain itu null.
- ID tim laga aktif dari halaman `details` laga: dua link `/team/{id}/details` pertama setelah `class="mid-part"` = home, away (`aseanTeamIds`).
- Zona: baris tidak punya penanda. Bagan gugur di halaman yang sama menulis "1st Group A … 4th Group B" → peringkat ≤ angka terbesar = `up`. Tanpa bagan: tanpa zona.
- Judul: nama `CollectionPage` tanpa " Standings" ("SHOPEE CUP™"). Musim tidak ada; pekan = `matchesPlayed` terbesar di grup.

**I.League** (`ileague-table-super-league.html`): judul `<h3 …>Klasemen BRI SUPER LEAGUE 2026-27`. Tiap baris `<tr>`: `<td class="noborder">{pos}</td>`, sel klub dengan `<a class="standings-club" …><img src="{logo}" …><span>{NAMA}</span></a>`, lalu 8 `<td class="noborder">`: main, menang, seri, kalah, GF, GA, GD, poin.
- Highlight: nama di ID laga I.League (`PERSIB_BANDUNG`, `PSS_SLEMAN_`) dan nama tabel dinormalkan (kapital, `_` → spasi, buang "(…)", rapatkan spasi) lalu dibandingkan. Nama tampil apa adanya, termasuk "JAVA UNITED FC (-2)".
- Zona: situs tidak menandai. Aturan BRI Super League: **3 terbawah `down`**, tanpa `up`.
- Judul: "BRI SUPER LEAGUE 2026-27"; musim "2026-27" (subjudul jadi "Musim 2026-27 · Pekan 15"); pekan = main terbesar.

Kedua parser menghasilkan bentuk `Standings` yang sama dengan `mapBetsapiStandings` (`teamId` = ID situs atau nama ternormalisasi).

## Config

- `match.js`: `standingsSources`, validasi seperti `lineupSource` ("Pilih laga {provider} dulu di sumber skor atau statistik."), ID yang dipakai klasemen tidak dibuang, `publicMatch.standingsSource`. Form lama tanpa field → default di atas.
- Store: kolom `standings_source` (schema + migrasi 0017 dengan backfill), file store `withSources` dengan default yang sama, `publicFields`, Postgres `fromRow`. Laga baru dari `config-service` null.
- `/matches`: baris **Klasemen** di Hubungkan sumber (`standings-source.jsx` `standingsFor`, pilihan ileague.id / aseanutdfc.com / BetsAPI / Tanpa klasemen), panel kanan menjelaskan halaman yang dibaca. Wizard: nilai awal, simpan, dan error ke baris klasemen. Siap siaran: item "Klasemen" (off bila tanpa).

## Test

Parser ASEAN (Grup B untuk Persib + Shan, angka JDT 4/3/1/0/14/1/+13/10, logo, zona 4 teratas, judul, pekan 4), `aseanTeamIds` (fixture details Persib vs Shan), parser I.League (18 baris, Persib baris 4, JAVA UNITED FC (-2), 3 terbawah merah, highlight dari ID laga, musim/pekan), `standingsFor`, validasi + default form lama, readiness, file store default, migrasi 0017 backfill, cache dengan TTL berbeda.
