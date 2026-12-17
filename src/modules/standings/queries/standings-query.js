import 'server-only';

import { publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchBetsEvent, fetchBetsTable, hasBetsToken } from '../../score/api/betsapi';
import { readStandings } from '../lib/standings-cache';
import { mapBetsapiStandings } from '../mappers/betsapi-standings';

/** The event (shared 4 s cache with the score poll) names the league and both teams; the table comes from league/table. */
async function loadStandings(eventId) {
  const event = await fetchBetsEvent(eventId);
  if (!event.ok) return { standings: null, error: event.error };
  const leagueId = event.event.league?.id;
  if (!leagueId) return { standings: null, error: 'Laga BetsAPI ini tidak punya liga.' };
  const table = await fetchBetsTable(String(leagueId));
  if (!table.ok) return { standings: null, error: table.error };
  const standings = mapBetsapiStandings(table.results, { homeId: event.event.home?.id, awayId: event.event.away?.id });
  return { standings, error: standings ? null : 'Liga ini belum punya klasemen di BetsAPI.' };
}

/**
 * Standings of the active match's league (its group in a cup), from its BetsAPI event. Without an event or token: empty.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, available: boolean,
 *   standings: import('../mappers/betsapi-standings.js').Standings | null, error: string | null}>}
 */
export async function getStandings() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const eventId = active?.betsapiEventId;
  if (!eventId || !hasBetsToken()) return { match, available: false, standings: null, error: null };
  const { standings, error } = await readStandings(eventId, () => loadStandings(eventId));
  return { match, available: Boolean(standings), standings, error };
}
