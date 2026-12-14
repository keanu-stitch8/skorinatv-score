import 'server-only';

import { publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchBetsEvent, fetchBetsLineup } from '../../score/api/betsapi';
import { mapBetsapiLineup } from '../mappers/betsapi-lineup';

const cacheKey = Symbol.for('skorina-tv.lineup');
/** Line-ups come out about 30 minutes before kickoff and rarely change after that. */
const cacheMs = 60_000;

async function loadLineup(id) {
  const [lineup, event] = await Promise.all([fetchBetsLineup(id), fetchBetsEvent(id)]);
  if (!lineup.ok) return { lineup: null, error: lineup.error };
  return { lineup: mapBetsapiLineup(lineup.lineup, event.ok ? event.event : null), error: null };
}

/** One read per event per minute and server instance. A failed read keeps the last line-up that worked. */
function cachedLineup(id) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const cached = cache.get(id);
  if (cached && Date.now() - cached.at < cacheMs) return cached.result;
  const result = loadLineup(id)
    .catch(() => ({ lineup: null, error: 'BetsAPI belum bisa dihubungi.' }))
    .then(async (value) => (value.error ? { ...value, lineup: (await cached?.result)?.lineup ?? null } : value));
  cache.set(id, { at: Date.now(), result });
  return result;
}

/**
 * Line-ups of the active match, from BetsAPI only.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, source: 'betsapi' | null, available: boolean,
 *   lineup: ReturnType<typeof mapBetsapiLineup>, error: string | null}>}
 */
export async function getLineup() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const id = active?.betsapiEventId;
  if (!id) return { match, source: null, available: false, lineup: null, error: null };
  const { lineup, error } = await cachedLineup(id);
  return { match, source: 'betsapi', available: Boolean(lineup), lineup, error };
}
