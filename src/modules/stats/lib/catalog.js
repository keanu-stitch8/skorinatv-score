/**
 * Every stats layer the vMix GT can bind to, in screen order. A layer keeps one name across sources;
 * `espn` is the boxscore `name`, `milklife` the statistik `keterangan`, `asean` the row label on the
 * aseanutdfc.com stats tab, `betsapi` the event stats key, and `ileague` the row label on the ileague.id stats tab
 * ("Akurasi umpan %" is worked out from the pass rows, see ileague-stats.js). Lists are summed.
 * A source serves only the layers it has a key for. `percent` values are 0–100 and shown with "%".
 * No `server-only`: the match form imports this to list the available layers.
 */
export const catalog = [
  { layer: 'PenguasaanBola', label: 'Penguasaan Bola', percent: true, espn: 'possessionPct', milklife: 'POSSESSION', asean: 'Possession (%)', betsapi: 'possession_rt', ileague: 'Penguasaan bola %' },
  { layer: 'Tembakan', label: 'Tembakan', espn: 'totalShots', milklife: 'TOTAL SHOOTS', asean: ['Shots on target', 'Shots off target', 'Blocked Shots'], betsapi: ['on_target', 'off_target', 'shots_blocked'], ileague: 'Total tembakan' },
  { layer: 'TepatSasaran', label: 'Tembakan Tepat Sasaran', espn: 'shotsOnTarget', milklife: 'SHOTS ON TARGET', asean: 'Shots on target', betsapi: 'on_target', ileague: 'Tembakan ke gawang' },
  { layer: 'TembakanMeleset', label: 'Tembakan Meleset', milklife: 'SHOTS OFF TARGET', asean: 'Shots off target', betsapi: 'off_target' },
  { layer: 'TembakanDiblok', label: 'Tembakan Diblok', espn: 'blockedShots', milklife: 'SHOTS BLOCK', asean: 'Blocked Shots', betsapi: 'shots_blocked' },
  { layer: 'AkurasiTembakan', label: 'Akurasi Tembakan', percent: true, espn: 'shotPct', asean: 'Shot Accuracy (%)', ileague: 'Akurasi tembakan %' },
  { layer: 'Penyelamatan', label: 'Penyelamatan', espn: 'saves', milklife: 'KEEPER SAVES', asean: 'Saves', betsapi: 'saves' },
  { layer: 'SepakPojok', label: 'Sepak Pojok', espn: 'wonCorners', milklife: 'CORNERS', asean: 'Corners', betsapi: 'corners', ileague: 'Tendangan sudut' },
  { layer: 'Offside', label: 'Offside', espn: 'offsides', milklife: 'OFFSIDES', asean: 'Offsides', betsapi: 'offsides', ileague: 'Offside' },
  { layer: 'Pelanggaran', label: 'Pelanggaran', espn: 'foulsCommitted', milklife: 'FOULS', asean: 'Fouls', betsapi: 'fouls', ileague: 'Pelanggaran' },
  { layer: 'KartuKuning', label: 'Kartu Kuning', espn: 'yellowCards', milklife: 'YELLOWCARD', asean: 'Yellow Cards', betsapi: 'yellowcards', ileague: 'Kartu Kuning' },
  { layer: 'KartuMerah', label: 'Kartu Merah', espn: 'redCards', milklife: 'REDCARD', asean: 'Red Cards', betsapi: 'redcards', ileague: 'Kartu Merah' },
  { layer: 'Umpan', label: 'Umpan', espn: 'totalPasses', milklife: 'TOTAL PASSES', ileague: ['Umpan sukses', 'Umpan gagal'] },
  { layer: 'UmpanSukses', label: 'Umpan Sukses', espn: 'accuratePasses', milklife: 'ACCURATE PASSES', asean: 'Accurate Passes', ileague: 'Umpan sukses' },
  { layer: 'UmpanGagal', label: 'Umpan Gagal', milklife: 'INACCURATE PASSES', ileague: 'Umpan gagal' },
  { layer: 'AkurasiUmpan', label: 'Akurasi Umpan', percent: true, espn: 'passPct', milklife: 'PASS ACCURACY', asean: 'Pass Accuracy (%)', ileague: 'Akurasi umpan %' },
  { layer: 'AkurasiUmpanSilang', label: 'Akurasi Umpan Silang', percent: true, espn: 'crossPct' },
  { layer: 'AkurasiUmpanPanjang', label: 'Akurasi Umpan Panjang', percent: true, espn: 'longballPct' },
  { layer: 'Tekel', label: 'Tekel', espn: 'totalTackles' },
  { layer: 'TekelSukses', label: 'Tekel Sukses', espn: 'effectiveTackles', ileague: 'Tekel sukses' },
  { layer: 'AkurasiTekel', label: 'Akurasi Tekel', percent: true, espn: 'tacklePct' },
  { layer: 'Intersepsi', label: 'Intersepsi', milklife: 'INTERCEPTION' },
  { layer: 'Sapuan', label: 'Sapuan', espn: 'totalClearance', milklife: 'CLEARANCES' },
  { layer: 'SapuanSukses', label: 'Sapuan Sukses', espn: 'effectiveClearance' },
  { layer: 'GolPenalti', label: 'Gol Penalti', espn: 'penaltyKickGoals' },
  { layer: 'TendanganPenalti', label: 'Tendangan Penalti', espn: 'penaltyKickShots' },
];

/** GT columns (and PSD layer names) that every match has, whatever its stats source. */
export const gtBaseColumns = ['home-name', 'away-name', 'home-score', 'away-score'];

/**
 * GT column and PSD layer name of one side of a stats layer: lowercase, words joined by "-".
 * gtColumn('home', 'PenguasaanBola') → "home-penguasaan-bola".
 * @param {'home' | 'away' | 'label' | 'track' | 'icon'} prefix
 */
export function gtColumn(prefix, layer) {
  return `${prefix}-${layer.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`;
}

/**
 * vMix data source column of a GT title field. vMix names a GT text field after its PSD layer plus ".Text",
 * and Auto mapping matches a column only by that exact name; without the suffix it falls back to column
 * order, which puts values into the wrong fields.
 * vmixField('home-score') → "home-score.Text".
 */
export function vmixField(column) {
  return `${column}.Text`;
}

/** Catalog entries a source can fill, in catalog order. */
export function layersFor(source) {
  return catalog.filter((entry) => entry[source]);
}

/**
 * Builds `{home, away}` keyed by layer from a per-side lookup. Before kickoff every value is null ("–").
 * After kickoff, missing counts default to 0 and possession to 50/50. BetsAPI omits unsupported stats
 * per match, so missing values there stay null. Round possession so both sides add up to 100.
 * @param {(entry: object, side: 'home' | 'away') => number | null} read
 */
export function buildLayers(source, read, started) {
  const fillMissing = started && source !== 'betsapi';
  const stats = { home: {}, away: {} };
  for (const entry of layersFor(source)) {
    for (const side of ['home', 'away']) {
      const value = started ? read(entry, side) : null;
      const missing = fillMissing && !entry.percent ? 0 : null;
      // Possession is rounded below, together with the other side.
      stats[side][entry.layer] = value == null ? missing : entry.layer === 'PenguasaanBola' ? value : Math.round(value);
    }
  }

  const { home, away } = stats;
  if (Object.hasOwn(home, 'PenguasaanBola')) {
    if (!fillMissing && (home.PenguasaanBola == null || away.PenguasaanBola == null)) return stats;
    const known = home.PenguasaanBola + away.PenguasaanBola > 0;
    home.PenguasaanBola = known ? Math.round(home.PenguasaanBola) : started ? 50 : null;
    away.PenguasaanBola = home.PenguasaanBola == null ? null : 100 - home.PenguasaanBola;
  }
  return stats;
}

/** "84%" → 84, "12" → 12, 7 → 7. Anything else is null. */
export function statNumber(value) {
  if (value == null || value === '') return null;
  const parsed = Number(String(value).replace('%', '').trim());
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}
