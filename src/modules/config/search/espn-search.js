import { fetchEspnScoreboard } from '../../stats/api/espn.js';

const cacheKey = Symbol.for('skorina-tv.search.espn');
const cacheMs = 60_000;

export function toEspnResults(payload) {
  if (!Array.isArray(payload?.events)) return null;
  return payload.events
    .map((event) => {
      const competitors = event?.competitions?.[0]?.competitors ?? [];
      const side = (homeAway) => competitors.find((c) => c?.homeAway === homeAway)?.team?.displayName ?? '';
      return {
        id: String(event?.id ?? ''),
        home: side('home'),
        away: side('away'),
        league: String(event?.season?.slug ?? ''),
        kickoffUtc: typeof event?.date === 'string' ? event.date : null,
      };
    })
    .filter((result) => /^\d+$/.test(result.id));
}

async function load(date) {
  try {
    const response = await fetchEspnScoreboard(date.replaceAll('-', ''));
    if (!response.ok) return { error: `ESPN mengembalikan HTTP ${response.status}.` };
    const results = toEspnResults(await response.json());
    return results ? { results } : { error: 'Format respons ESPN tidak valid.' };
  } catch {
    return { error: 'ESPN belum bisa dihubungi.' };
  }
}

/** Every soccer event ESPN lists on one date (YYYY-MM-DD). No quota; cached 60 seconds anyway. */
export async function searchEspn(date) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const hit = cache.get(date);
  if (hit && Date.now() - hit.at < cacheMs) return hit.result;
  const result = await load(date);
  if (!result.error) cache.set(date, { at: Date.now(), result });
  return result;
}
