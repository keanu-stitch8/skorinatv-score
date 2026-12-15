import { buildLayers } from '../lib/catalog.js';

/** Not a row on the page: successful / (successful + failed) passes, worked out from the two rows. */
const passAccuracy = 'Akurasi umpan %';

/**
 * Maps a parsed ileague.id stats tab (`parseIleagueStats`) to `{home, away}` keyed by catalog layer. A list label is
 * a sum (passes = successful + failed). The match counts as started once any row has a value; before that every
 * value is null ("–").
 * @param {ReturnType<typeof import('./ileague-page.js').parseIleagueStats>} rows
 * @returns {{home: object, away: object} | null}
 */
export function mapIleagueStats(rows) {
  if (!rows) return null;
  const value = (label, side) => rows.get(label)?.[side] ?? null;
  const read = (entry, side) => {
    if (entry.ileague === passAccuracy) {
      const done = value('Umpan sukses', side);
      const failed = value('Umpan gagal', side);
      return done === null || failed === null || done + failed === 0 ? null : (done / (done + failed)) * 100;
    }
    const values = [entry.ileague].flat().map((label) => value(label, side));
    return values.includes(null) ? null : values.reduce((sum, item) => sum + item, 0);
  };
  const started = [...rows.values()].some((row) => row.home !== null || row.away !== null);
  return buildLayers('ileague', read, started);
}
