/**
 * Rows of the /stats preview graphic, in screen order, by catalog layer, as in the designer's GT title
 * (DATA STATISTIC 1920x1080 GT.psd). A row whose layer the stats source does not serve is left out, except
 * `always` rows (the cards), which show "–" instead: ASEAN United FC lists cards as "unavailable".
 * Broadcasts use the GT title, which can bind any layer. `short` is the label on the /stats graphic. `positive` rows mark
 * the side ahead (`statLeader`); fouls, offsides, saves and cards do not.
 */
export const statRows = [
  { layer: 'PenguasaanBola', label: 'Penguasaan Bola', kind: 'split', positive: true },
  { layer: 'Tembakan', label: 'Tembakan', short: 'Total Tembakan', positive: true },
  { layer: 'TepatSasaran', label: 'Tembakan Tepat Sasaran', short: 'Tepat Sasaran', positive: true },
  { layer: 'Penyelamatan', label: 'Penyelamatan' },
  { layer: 'SepakPojok', label: 'Tendangan Sudut', positive: true },
  { layer: 'Pelanggaran', label: 'Pelanggaran' },
  { layer: 'AkurasiUmpan', label: 'Akurasi Umpan', percent: true, positive: true },
  { layer: 'Offside', label: 'Offside' },
  { layer: 'KartuKuning', label: 'Kartu Kuning', icon: 'yellow', always: true },
  { layer: 'KartuMerah', label: 'Kartu Merah', icon: 'red', always: true },
];

/**
 * The stats result when it belongs to the match on screen, else an empty pending result (every row "–"). Stats poll
 * every 15 seconds and the score every 2, so after the active match changes the last stats can still be those of
 * the previous match.
 * @param {{matchId?: string | null} | undefined} stats
 * @param {string | null | undefined} matchId
 */
export function statsForMatch(stats, matchId) {
  if (stats && stats.matchId === matchId) return stats;
  return { source: null, layers: [], available: false, connected: false, error: null, matchId, pending: true };
}

/**
 * `{home, away}` values keyed by layer plus the rows to draw, from a stats result (`getStats()`).
 * Rows whose layer the source does not serve are left out unless marked `always`; without a stats source every
 * row stays. Missing values show "–".
 * @param {{source: string | null, layers: Array<{layer: string, home: number | null, away: number | null}>}} result
 */
export function statsView({ source, layers }) {
  const stats = { home: {}, away: {} };
  for (const entry of layers) {
    stats.home[entry.layer] = entry.home;
    stats.away[entry.layer] = entry.away;
  }
  const rows = source ? statRows.filter((row) => row.always || Object.hasOwn(stats.home, row.layer)) : statRows;
  return { stats, rows };
}

/** Text of one side of a row: "–" without data, "64%" for possession and percentages, "350(290)" for a row with a detail layer. */
export function statText(row, side) {
  const value = side[row.layer];
  if (value == null) return '–';
  if (row.kind === 'split' || row.percent) return `${value}%`;
  return row.detail && Object.hasOwn(side, row.detail) ? `${value}(${side[row.detail] ?? '–'})` : String(value);
}

/** Shares of a two-sided bar; [0, 0] when neither side has anything yet. */
export function statShare(a, b) {
  const total = (a ?? 0) + (b ?? 0);
  return total > 0 ? [(a ?? 0) / total, (b ?? 0) / total] : [0, 0];
}

const both = (row, home, away) => {
  const a = home[row.layer];
  const b = away[row.layer];
  return a == null || b == null ? null : [a, b];
};

/**
 * Comparison bar of a row, or null without data on both sides ("–" is not 0), with nothing on either side, or for
 * cards. Possession is one bar split at the home share; percentages fill each half 0–100; counts fill each half
 * against the larger side (16–8 → 1 and 0.5).
 * @returns {{split: number} | {home: number, away: number} | null}
 */
export function statBars(row, home, away) {
  const values = !row.icon && both(row, home, away);
  if (!values) return null;
  const [a, b] = values;
  if (row.kind === 'split') return a + b > 0 ? { split: a / (a + b) } : null;
  if (row.percent) return { home: Math.min(a, 100) / 100, away: Math.min(b, 100) / 100 };
  const max = Math.max(a, b);
  return max > 0 ? { home: a / max, away: b / max } : null;
}

/** The side ahead in a `positive` row: 'home', 'away', or null when level, unknown or not a metric to lead in. */
export function statLeader(row, home, away) {
  const values = row.positive && both(row, home, away);
  if (!values || values[0] === values[1]) return null;
  return values[0] > values[1] ? 'home' : 'away';
}
