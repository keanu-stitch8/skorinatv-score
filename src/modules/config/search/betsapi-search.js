import { fetchBetsEvent, fetchBetsSearch } from '../../score/api/betsapi.js';

function schedule(event) {
  if (!/^\d+$/.test(event?.id) || !event.home?.name || !event.away?.name) return null;
  const kickoff = new Date(Number(event.time) * 1000);
  return {
    id: String(event.id),
    home: event.home.name,
    away: event.away.name,
    kickoffAt: event.time && Number.isFinite(kickoff.getTime()) ? kickoff.toISOString() : null,
    competition: event.league?.name ?? '',
  };
}

export function toBetsapiResults(payload) {
  if (payload?.success !== 1 || !Array.isArray(payload.results)) return null;
  return payload.results.map(schedule).filter(Boolean);
}

/** Pasted IDs use the shared detail lookup directly, without spending a search request. */
export async function searchBetsapi({ id, home, away, date }) {
  const response = id ? await fetchBetsEvent(id) : await fetchBetsSearch(home, away, date);
  if (!response.ok) return { error: response.error };
  const results = id ? [schedule(response.event)].filter(Boolean) : toBetsapiResults(response.payload);
  return { results };
}
