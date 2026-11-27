import { buildLayers, statNumber } from '../lib/catalog.js';

/**
 * Maps MilkLife `match/statistik` to `{home, away}` keyed by catalog layer. tim1 is the home side.
 * MilkLife returns `[]` until kickoff. Event rows such as GOAL or FULLTIME have no layer and are ignored.
 * @returns {{home: object, away: object} | null}
 */
export function mapMilklifeStats(payload) {
  if (payload?.status !== 'success' || !Array.isArray(payload.data)) return null;
  const rows = new Map(payload.data.map((row) => [row?.keterangan, row]));
  const read = (entry, side) => statNumber(rows.get(entry.milklife)?.[side === 'home' ? 'tim1' : 'tim2']);
  return buildLayers('milklife', read, payload.data.length > 0);
}
