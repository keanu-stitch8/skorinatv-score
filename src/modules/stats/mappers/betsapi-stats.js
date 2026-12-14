import { buildLayers, statNumber } from '../lib/catalog.js';

/** Each stat is a [home, away] pair. Total shots needs all three counts, including blocked shots. */
export function mapBetsapiStats(event) {
  if (!event) return null;
  const read = (entry, side) => {
    const index = side === 'home' ? 0 : 1;
    const values = [entry.betsapi].flat().map((key) => {
      const pair = event.stats?.[key];
      return Array.isArray(pair) ? statNumber(pair[index]) : null;
    });
    return values.includes(null) ? null : values.reduce((sum, value) => sum + value, 0);
  };
  return buildLayers('betsapi', read, event.time_status !== '0');
}
