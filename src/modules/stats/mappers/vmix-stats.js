import { layersFor } from '../lib/catalog.js';

const dash = '–';

/**
 * Catalog layers of a source with their values, in catalog order. `stats` is a mapper result
 * (`{home, away}` keyed by layer) or null when there is no data yet.
 * @returns {Array<{layer: string, label: string, percent: boolean, home: number | null, away: number | null}>}
 */
export function toStatsLayers(source, stats) {
  return layersFor(source).map(({ layer, label, percent }) => ({
    layer, label, percent: Boolean(percent), home: stats?.home?.[layer] ?? null, away: stats?.away?.[layer] ?? null,
  }));
}

/** "64%" for percentages, "12" for counts, "–" before there is data. */
export function formatStat(entry, value) {
  if (value == null) return dash;
  return entry.percent ? `${value}%` : String(value);
}

/**
 * One JSON row for the vMix GT title. Column names equal the PSD layer names: Nama_Home, Nama_Away,
 * Skor_Home, Skor_Away, then Home_<Layer> and Away_<Layer> for every layer of the stats source.
 * A match without a stats source has names and score only.
 */
export function toVmixStatsRow(score, { layers }, match) {
  const row = {
    Nama_Home: match?.homeName ?? dash,
    Nama_Away: match?.awayName ?? dash,
    Skor_Home: String(score.home ?? dash),
    Skor_Away: String(score.away ?? dash),
  };
  for (const entry of layers) {
    row[`Home_${entry.layer}`] = formatStat(entry, entry.home);
    row[`Away_${entry.layer}`] = formatStat(entry, entry.away);
  }
  return row;
}
