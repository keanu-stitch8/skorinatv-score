import 'server-only';

import { getActiveMatch } from '../../config/queries/config-query';
import { fetchEspnSummary } from '../api/espn';
import { emptyStats } from '../lib/stats';
import { espnTeams, mapEspnStats } from '../mappers/espn-stats';

const cacheKey = Symbol.for('skorina-tv.stats');
const cacheMs = 20_000;

function result(fields = {}) {
  return { stats: emptyStats(), available: false, connected: false, teams: null, error: null, ...fields };
}

/**
 * ESPN statistics of the active match, cached for 20 seconds per event and server instance.
 * Concurrent requests share one fetch. Without an ESPN event the graphic shows "–".
 * @returns {Promise<{stats: {home: object, away: object}, available: boolean, connected: boolean,
 *   teams: {home: string, away: string} | null, error: string | null}>}
 */
export async function getStats() {
  const eventId = (await getActiveMatch())?.espnEventId;
  if (!eventId) return result();

  const cache = (globalThis[cacheKey] ??= new Map());
  const cached = cache.get(eventId);
  if (cached && Date.now() - cached.at < cacheMs) return cached.result;

  const loading = loadStats(eventId);
  cache.set(eventId, { at: Date.now(), result: loading });
  // A failed load is retried on the next request instead of being kept for 20 seconds.
  loading.then((value) => {
    if (value.error && cache.get(eventId)?.result === loading) cache.delete(eventId);
  });
  return loading;
}

async function loadStats(eventId) {
  try {
    const response = await fetchEspnSummary(eventId);
    if (!response.ok) return result({ connected: true, error: `ESPN mengembalikan HTTP ${response.status}.` });

    const summary = await response.json();
    const stats = mapEspnStats(summary);
    if (!stats) return result({ connected: true, error: 'Respons ESPN tidak berisi statistik laga ini.' });

    const available = Object.values(stats.home).some((value) => value != null);
    return { stats, available, connected: true, teams: espnTeams(summary), error: null };
  } catch {
    return result({ connected: true, error: 'ESPN belum bisa dihubungi.' });
  }
}
