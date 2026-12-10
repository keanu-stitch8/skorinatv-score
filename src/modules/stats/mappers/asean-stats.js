import { buildLayers } from '../lib/catalog.js';

/**
 * Maps a parsed aseanutdfc.com stats tab (`parseAseanStats`) to `{home, away}` keyed by catalog layer. A list
 * label is a sum (total shots = on target + off target + blocked) and is unknown while any part is missing.
 * Shots, saves and cards come from the live timeline (`withAseanTimeline`); the stats tab alone writes rows it has
 * no figure for as "unavailable". Before kickoff the score is "-" and there are no rows, so every value is "–".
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
