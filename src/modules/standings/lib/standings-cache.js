const cacheKey = Symbol.for('skorina-tv.standings');
export const standingsTtlMs = 10 * 60_000;
const retryMs = 60_000;

/**
 * One read per key (a BetsAPI event) per 10 minutes and server instance, shared by concurrent callers: a table only
 * changes after full-time. A failed read keeps the last standings that worked, with the error, and is retried after a minute.
 * @param {string} key
 * @param {() => Promise<{standings: any, error: string | null}>} load
 */
export function readStandings(key, load, { ttlMs = standingsTtlMs, now = Date.now() } = {}) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const previous = cache.get(key);
  if (previous && now - previous.at < ttlMs) return previous.result;
  const entry = { at: now, result: null };
  entry.result = (async () => {
    const value = await load().catch(() => ({ standings: null, error: 'BetsAPI belum bisa dihubungi.' }));
    if (!value.error) return value;
    entry.at = now - ttlMs + retryMs;
    return { standings: previous ? (await previous.result).standings : null, error: value.error };
  })();
  cache.set(key, entry);
  return entry.result;
}
