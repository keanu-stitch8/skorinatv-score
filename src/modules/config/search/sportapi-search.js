import { fetchFixtures } from '../../score/api/sportapi.js';

const cacheKey = Symbol.for('skorina-tv.search.sportapi');
const cacheMs = 60_000;

export function toSportApiResults(payload) {
  if (payload?.success !== true || !Array.isArray(payload.data)) return null;
  return payload.data
    .filter((fixture) => Number.isSafeInteger(fixture?.id) && fixture.id > 0)
    .map((fixture) => ({
      id: String(fixture.id),
      home: String(fixture.home_team ?? ''),
      away: String(fixture.away_team ?? ''),
      league: String(fixture.league_name ?? ''),
      kickoffUtc: typeof fixture.kickoff_utc === 'string' ? fixture.kickoff_utc : null,
      status: String(fixture.status ?? ''),
    }));
}

async function load(date, key) {
  try {
    const response = await fetchFixtures(date, key);
    if (response.status === 429) return { error: 'Kuota SportAPI habis.' };
    if (response.status === 401 || response.status === 403) return { error: 'SportAPI menolak API key.' };
    if (!response.ok) return { error: `SportAPI mengembalikan HTTP ${response.status}.` };
    const results = toSportApiResults(await response.json());
    return results ? { results } : { error: 'Format respons SportAPI tidak valid.' };
  } catch {
    return { error: 'SportAPI belum bisa dihubungi.' };
  }
}

/**
 * Fixtures on one date (YYYY-MM-DD). One request uses one quota unit, so results are kept for 60 seconds.
 * @returns {Promise<{results: object[]} | {error: string}>}
 */
export async function searchSportApi(date, key) {
  if (!key) return { error: 'Isi SPORTAPI_KEY di environment server dulu.' };
  const cache = (globalThis[cacheKey] ??= new Map());
  const hit = cache.get(date);
  if (hit && Date.now() - hit.at < cacheMs) return hit.result;
  const result = await load(date, key);
  if (!result.error) cache.set(date, { at: Date.now(), result });
  return result;
}
