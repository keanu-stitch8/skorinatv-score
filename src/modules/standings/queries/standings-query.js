import 'server-only';

import { providerLabel, publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchAseanPage, fetchAseanStandings } from '../../score/api/asean';
import { fetchBetsEvent, fetchBetsTable, hasBetsToken } from '../../score/api/betsapi';
import { aseanTeamIds } from '../../score/mappers/asean-page';
import { fetchIleagueTable } from '../../stats/api/ileague';
import { readStandings } from '../lib/standings-cache';
import { parseAseanStandings } from '../mappers/asean-standings';
import { mapBetsapiStandings } from '../mappers/betsapi-standings';
import { parseIleagueStandings } from '../mappers/ileague-standings';

const noTable = 'Belum ada klasemen untuk laga ini.';

/**
 * Each standings source: the ID it reads from the active match, how often (official sites every minute, BetsAPI every
 * two minutes: one table request each), and how it loads. A loader resolves to `{standings, error}`.
 */
const sources = {
  betsapi: {
    id: (match) => (hasBetsToken() ? match.betsapiEventId : null),
    ttlMs: 120_000,
    // The event (shared 4 s cache with the score poll) names the league and both teams.
    async load(eventId) {
      const event = await fetchBetsEvent(eventId);
      if (!event.ok) return { standings: null, error: event.error };
      const leagueId = event.event.league?.id;
      if (!leagueId) return { standings: null, error: 'Laga BetsAPI ini tidak punya liga.' };
      const table = await fetchBetsTable(String(leagueId));
      if (!table.ok) return { standings: null, error: table.error };
      const standings = mapBetsapiStandings(table.results, { homeId: event.event.home?.id, awayId: event.event.away?.id });
      return { standings, error: standings ? null : noTable };
    },
  },
  asean: {
    id: (match) => match.aseanMatchId,
    ttlMs: 60_000,
    // `{tournament}/{match}`: the tournament's standings page, and the match page for the site IDs of both teams.
    async load(id) {
      const [page, details] = await Promise.all([fetchAseanStandings(id.split('/')[0]), fetchAseanPage(id, 'details')]);
      if (!page.ok) return { standings: null, error: `ASEAN United FC mengembalikan HTTP ${page.status}.` };
      const standings = parseAseanStandings(page.html, details.ok ? aseanTeamIds(details.html) : {});
      return { standings, error: standings ? null : noTable };
    },
  },
  ileague: {
    id: (match) => match.ileagueMatchId,
    ttlMs: 60_000,
    // `{competition}/{date}/{home}/{away}`: the competition's table, both clubs named by the ID itself.
    async load(id) {
      const page = await fetchIleagueTable(id.split('/')[0]);
      if (!page.ok) return { standings: null, error: `I.League mengembalikan HTTP ${page.status}.` };
      const standings = parseIleagueStandings(page.html, id);
      return { standings, error: standings ? null : noTable };
    },
  },
};

/**
 * Standings of the active match from its standings source (aseanutdfc.com, ileague.id or BetsAPI), the group holding
 * its teams in a cup. Without a source or the match it needs: empty.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, source: 'betsapi' | 'asean' | 'ileague' | null, available: boolean,
 *   standings: import('../mappers/betsapi-standings.js').Standings | null, error: string | null}>}
 */
export async function getStandings() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const source = sources[active?.standingsSource] ? active.standingsSource : null;
  const id = source && sources[source].id(active);
  if (!id) return { match, source: null, available: false, standings: null, error: null };
  const { load, ttlMs } = sources[source];
  const failed = { standings: null, error: `${providerLabel[source]} belum bisa dihubungi.` };
  const { standings, error } = await readStandings(`${source}:${id}`, () => load(id).catch(() => failed), { ttlMs });
  return { match, source, available: Boolean(standings), standings, error };
}
