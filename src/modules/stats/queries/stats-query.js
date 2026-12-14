import 'server-only';

import { idField, providerLabel } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchAseanPage } from '../../score/api/asean';
import { fetchBetsEvent } from '../../score/api/betsapi';
import {
  parseAseanScores, parseAseanStats, parseAseanTimeline, withAseanTimeline,
} from '../../score/mappers/asean-page';
import { isMatchFinished } from '../../score/queries/score-query';
import { fetchEspnSummary } from '../api/espn';
import { fetchMilklifeStats } from '../api/milklife';
import { mapAseanStats } from '../mappers/asean-stats';
import { mapBetsapiStats } from '../mappers/betsapi-stats';
import { mapEspnLayers } from '../mappers/espn-stats';
import { mapMilklifeStats } from '../mappers/milklife-stats';
import { toStatsLayers } from '../mappers/vmix-stats';

const cacheKey = Symbol.for('skorina-tv.stats');
const cacheMs = 20_000;

/** `read` turns a fetch Response into the mapper's input. `cacheMs` overrides the 20 seconds. */
const json = (response) => response.json();
const adapters = {
  betsapi: { request: fetchBetsEvent, read: ({ event }) => event, map: mapBetsapiStats },
  espn: { request: fetchEspnSummary, read: json, map: mapEspnLayers },
  milklife: { request: fetchMilklifeStats, read: json, map: mapMilklifeStats },
  // Every 15 seconds (gentle with the site): the stats tab (past the site's cache), with shots, saves and cards from the live timeline and
  // goals from the live scores JSON (shared with the score poll). Without those two the stats tab alone is used.
  asean: {
    request: async (id) => {
      const [stats, timeline, scores] = await Promise.all([
        fetchAseanPage(id, 'stats'),
        fetchAseanPage(id, 'live/timeline').catch(() => null),
        fetchAseanPage(id, 'live/scores').catch(() => null),
      ]);
      return { ok: stats.ok, status: stats.status, stats, timeline, scores };
    },
    read: async ({ stats, timeline, scores }) => withAseanTimeline(
      parseAseanStats(stats.html),
      timeline?.ok ? parseAseanTimeline(timeline.html) : null,
      scores?.ok ? parseAseanScores(scores.html) : null,
    ),
    map: mapAseanStats,
    cacheMs: 15_000,
  },
};

function result(source, fields = {}) {
  return { source, layers: toStatsLayers(source, null), available: false, connected: false, error: null, ...fields };
}

/**
 * Statistics of the active match from its stats source, cached for 20 seconds (ASEAN: 15) per source and ID and
 * server instance. Concurrent requests share one fetch. Without a source there are no layers. Once the match
 * is over the source is read one last time and that result is kept, like the score stops polling after FT.
 * @returns {Promise<{source: 'espn' | 'milklife' | 'asean' | 'betsapi' | null, available: boolean, connected: boolean, error: string | null,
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
  if (cached && Date.now() - cached.at < (adapters[source].cacheMs ?? cacheMs)) return cached.result;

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
  const { request, read, map } = adapters[source];
  try {
    const response = await request(id);
    if (!response.ok) return result(source, { connected: true, error: response.error ?? `${label} mengembalikan HTTP ${response.status}.` });

    const stats = map(await read(response));
    if (!stats) return result(source, { connected: true, error: `Respons ${label} tidak berisi statistik laga ini.` });

    const layers = toStatsLayers(source, stats);
    const available = layers.some((entry) => entry.home != null);
    return { source, layers, available, connected: true, error: null };
  } catch {
    return result(source, { connected: true, error: `${label} belum bisa dihubungi.` });
  }
}
