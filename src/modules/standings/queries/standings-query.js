import 'server-only';

import { providerLabel, publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { fetchAseanPage, fetchAseanStandings } from '../../score/api/asean';
import { fetchBetsEvent, fetchBetsTable, hasBetsToken } from '../../score/api/betsapi';
import { aseanTeamIds } from '../../score/mappers/asean-page';
import { isFinished, knownFinal, loadFinal, readNote, settleFinal, writeNote } from '../../finals/queries/final-query';
import { fetchIleagueTable } from '../../stats/api/ileague';
import { readStandings } from '../lib/standings-cache';
import { includesMatch, playedBefore, playedOf } from '../lib/standings-final';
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

const fromFinal = (record) => ({ standings: record.data ?? null, error: null, final: true, savedAt: record.savedAt });
const beforeKind = 'standings-before';

/**
 * Standings belong to one match, like its stats and line-up: before full-time each read notes how many matches both
 * teams have played; after full-time the source is read until the table holds the result (both have played one more),
 * and that table is saved for good. Without a count from before full-time, the table is saved once the time after
 * full-time (tab Polling) has passed. Resolves to `{pending}`: over, and not saved yet.
 */
async function settleStandings(match, key, standings) {
  if (!standings) return { pending: false };
  if (!(await isFinished(match))) {
    const kept = await readNote(beforeKind, match.id, key);
    const played = playedBefore(kept, playedOf(standings));
    if (played) await writeNote(beforeKind, match.id, key, played);
    // A record left by a full-time read by mistake is dropped.
    await settleFinal('standings', match, key, standings);
    return { pending: false };
  }
  const ready = includesMatch(await readNote(beforeKind, match.id, key), standings);
  const { finished, saved } = await settleFinal('standings', match, key, standings, { ready });
  return saved ? { saved } : { pending: finished };
}

/**
 * Standings of the active match from its standings source (aseanutdfc.com, ileague.id or BetsAPI), the group holding
 * its teams in a cup. Without a source or the match it needs: empty. `final` (with `savedAt`) once the table after the
 * match is saved; `pending` while the match is over and the source does not hold its result yet.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, source: 'betsapi' | 'asean' | 'ileague' | null, available: boolean,
 *   standings: import('../mappers/betsapi-standings.js').Standings | null, error: string | null, final?: boolean,
 *   savedAt?: string, pending?: boolean}>}
 */
export async function getStandings() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const source = sources[active?.standingsSource] ? active.standingsSource : null;
  const id = source && sources[source].id(active);
  if (!id) return { match, source: null, available: false, standings: null, error: null };
  const { load, ttlMs } = sources[source];
  const key = `${source}:${id}`;
  const done = (value) => ({ match, source, available: Boolean(value.standings), ...value });
  const known = knownFinal('standings', active.id, key);
  if (known) return done(fromFinal(known));
  const failed = { standings: null, error: `${providerLabel[source]} belum bisa dihubungi.` };
  const value = await readStandings(`${active.id}:${key}`, async () => {
    const stored = await loadFinal('standings', active.id, key);
    if (stored) return fromFinal(stored);
    const read = await load(id).catch(() => failed);
    if (read.error) return read;
    const { saved, pending } = await settleStandings(active, key, read.standings);
    return saved ? fromFinal(saved) : { ...read, pending };
  }, { ttlMs });
  return done(value);
}
