/** GT layer suffix for each statistic. Must match the layer names in the PSD. */
export const gtFields = {
  possession: 'PenguasaanBola',
  shots: 'Tembakan',
  shotsOnTarget: 'TepatSasaran',
  saves: 'Penyelamatan',
  corners: 'SepakPojok',
  fouls: 'Pelanggaran',
  passes: 'Umpan',
  tackles: 'Tekel',
  yellowCards: 'KartuKuning',
  redCards: 'KartuMerah',
};

const dash = '–';

function format(key, side) {
  const value = side[key];
  if (value == null) return dash;
  if (key === 'possession') return `${value}%`;
  if (key === 'passes') return `${value}(${side.passesAccurate ?? dash})`;
  return String(value);
}

/**
 * One JSON row for the vMix GT title. Column names equal the PSD layer names
 * (Nama_Home, Skor_Home, Home_Tembakan, Away_Umpan, ...), so one title works for every match.
 */
export function toVmixStatsRow(score, stats, match) {
  const row = {
    Nama_Home: match?.homeName ?? dash,
    Nama_Away: match?.awayName ?? dash,
    Skor_Home: String(score.home ?? dash),
    Skor_Away: String(score.away ?? dash),
  };
  for (const [key, field] of Object.entries(gtFields)) {
    row[`Home_${field}`] = format(key, stats.home);
    row[`Away_${field}`] = format(key, stats.away);
  }
  return row;
}
