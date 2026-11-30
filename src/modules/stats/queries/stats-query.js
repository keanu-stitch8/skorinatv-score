import 'server-only';

import { idField, providerLabel } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { isMatchFinished } from '../../score/queries/score-query';
import { fetchEspnSummary } from '../api/espn';
import { fetchMilklifeStats } from '../api/milklife';
import { mapEspnLayers } from '../mappers/espn-stats';
import { mapMilklifeStats } from '../mappers/milklife-stats';
import { toStatsLayers } from '../mappers/vmix-stats';

const cacheKey = Symbol.for('skorina-tv.stats');
const cacheMs = 20_000;

const adapters = {
  espn: { request: fetchEspnSummary, map: mapEspnLayers },
  milklife: { request: fetchMilklifeStats, map: mapMilklifeStats },
};

function result(source, fields = {}) {
  return { source, layers: toStatsLayers(source, null), available: false, connected: false, error: null, ...fields };
}

/**
 * Statistics of the active match from its stats source, cached for 20 seconds per source and ID and
 * server instance. Concurrent requests share one fetch. Without a source there are no layers. Once the match
 * is over the source is read one last time and that result is kept, like the score stops polling after FT.
 * @returns {Promise<{source: 'espn' | 'milklife' | null, available: boolean, connected: boolean, error: string | null,
 *   layers: Array<{layer: string, label: string, percent: boolean, home: number | null, away: number | null}>}>}
 */
export async function getStats() {
  const match = await getActiveMatch();
  const source = adapters[match?.statsSource] ? match.statsSource : null;
  const id = source ? match[idField[source]] : null;
  if (!id) return result(null);

  const key = `${source}:${id}`;
  const cache = (globalThis[cacheKey] ??= new Map());
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < cacheMs) return cached.result;

  // Checked only when the cache is stale, so a finished match costs one score read per 20 seconds.
  const finished = await isMatchFinished(match).catch(() => false);
  if (finished && cached?.final) {
    cached.at = Date.now();
    return cached.result;
  }

  const loading = loadStats(source, id);
  cache.set(key, { at: Date.now(), result: loading, final: finished });
  // A failed load is retried on the next request instead of being kept for 20 seconds.
  loading.then((value) => {
    if (value.error && cache.get(key)?.result === loading) cache.delete(key);
  });
  return loading;
}

async function loadStats(source, id) {
  const label = providerLabel[source];
  const { request, map } = adapters[source];
  try {
    const response = await request(id);
    if (!response.ok) return result(source, { connected: true, error: `${label} mengembalikan HTTP ${response.status}.` });

    const stats = map(await response.json());
    if (!stats) return result(source, { connected: true, error: `Respons ${label} tidak berisi statistik laga ini.` });

    const layers = toStatsLayers(source, stats);
    const available = layers.some((entry) => entry.home != null);
    return { source, layers, available, connected: true, error: null };
  } catch {
    return result(source, { connected: true, error: `${label} belum bisa dihubungi.` });
  }
}
