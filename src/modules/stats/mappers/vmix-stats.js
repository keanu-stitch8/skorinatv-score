import { gtColumn, layersFor, vmixField } from '../lib/catalog.js';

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
 * One JSON row for the vMix GT title. Column names are the GT field names (PSD layer name + ".Text", see
 * vmixField) so vMix Auto mapping binds by name: home-name, away-name, home-score, away-score, then
 * home-<layer> and away-<layer> (see gtColumn) for every layer of the stats source.
 * A match without a stats source has names and score only.
 */
export function toVmixStatsRow(score, { layers }, match) {
  const row = {
    [vmixField('home-name')]: match?.homeName ?? dash,
    [vmixField('away-name')]: match?.awayName ?? dash,
    ...toVmixScoreRow(score),
  };
  for (const entry of layers) {
    row[vmixField(gtColumn('home', entry.layer))] = formatStat(entry, entry.home);
    row[vmixField(gtColumn('away', entry.layer))] = formatStat(entry, entry.away);
  }
  return row;
}

/** Score columns of a vMix row, shared by /api/score and /api/stats. */
export function toVmixScoreRow(score) {
  return {
    [vmixField('home-score')]: String(score.home ?? dash),
    [vmixField('away-score')]: String(score.away ?? dash),
  };
}
