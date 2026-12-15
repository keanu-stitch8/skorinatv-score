import { buildLayers, catalog, statNumber } from '../lib/catalog.js';

/**
 * The stats tab's rows that BetsAPI can fill, by the site's label. Not possession: BetsAPI's often reads 50–50.
 */
const fillable = catalog.filter((entry) => typeof entry.asean === 'string' && typeof entry.betsapi === 'string'
  && entry.layer !== 'PenguasaanBola');

/**
 * The aseanutdfc.com stats tab, with rows it leaves out taken from the match's BetsAPI event. While live the tab
 * misses rows such as "Shots on target" and "Saves", and its card rows can be missing even at full time; the site's
 * live tab has them but its robots.txt disallows it. Rows the tab has always win. Without an event, or before the
 * event has kicked off, the tab is returned as it is. "Shot Accuracy (%)" is then the share of shots on target, as
 * the site writes it at full time.
 * @param {ReturnType<typeof import('../../score/mappers/asean-page.js').parseAseanStats>} page
 * @param {{stats?: Record<string, [string, string]>} | null} event BetsAPI `/v1/event/view` result.
 */
export function withBetsapiStats(page, event) {
  if (!page || !event?.stats || event.time_status === '0') return page;
  const rows = new Map(page.rows);
  for (const entry of fillable) {
    if (rows.has(entry.asean)) continue;
    const pair = event.stats[entry.betsapi];
    const home = Array.isArray(pair) ? statNumber(pair[0]) : null;
    const away = Array.isArray(pair) ? statNumber(pair[1]) : null;
    if (home !== null && away !== null) rows.set(entry.asean, { home, away });
  }
  const parts = ['Shots on target', 'Shots off target', 'Blocked Shots'].map((label) => rows.get(label));
  if (!rows.has('Shot Accuracy (%)') && parts.every(Boolean)) {
    const accuracy = (side) => {
      const shots = parts.reduce((sum, part) => sum + part[side], 0);
      return shots ? (parts[0][side] / shots) * 100 : 0;
    };
    rows.set('Shot Accuracy (%)', { home: accuracy('home'), away: accuracy('away') });
  }
  return { ...page, rows };
}

/**
 * Maps a parsed aseanutdfc.com stats tab (`parseAseanStats`, filled by `withBetsapiStats`) to `{home, away}` keyed by
 * catalog layer. A list label is a sum (total shots = on target + off target + blocked) and is unknown while any part
 * is missing. Before kickoff the score is "-" and there are no rows, so every value is "–".
 * @param {ReturnType<typeof import('../../score/mappers/asean-page.js').parseAseanStats>} page
 * @returns {{home: object, away: object} | null}
 */
export function mapAseanStats(page) {
  if (!page) return null;
  const read = (entry, side) => {
    const labels = [entry.asean].flat();
    const values = labels.map((label) => page.rows.get(label)?.[side] ?? null);
    return values.includes(null) ? null : values.reduce((sum, value) => sum + value, 0);
  };
  return buildLayers('asean', read, page.home !== null || page.rows.size > 0);
}
