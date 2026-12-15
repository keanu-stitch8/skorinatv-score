import 'server-only';

import { providerLabel, publicMatch } from '../../config/lib/match';
import { getActiveMatch } from '../../config/queries/config-query';
import { getPolling } from '../../config/queries/polling-query';
import { knownFinal, loadFinal, settleFinal } from '../../finals/queries/final-query';
import { fetchAseanPage } from '../../score/api/asean';
import { fetchBetsEvent, fetchBetsLineup, hasBetsToken } from '../../score/api/betsapi';
import { fetchMilklifeLineup, fetchMilklifeMatch } from '../../score/api/milklife';
import { fetchIleaguePage } from '../../stats/api/ileague';
import { parseAseanLineup } from '../mappers/asean-lineup';
import { mapBetsapiLineup } from '../mappers/betsapi-lineup';
import { parseIleagueLineup } from '../mappers/ileague-lineup';
import { mapMilklifeLineup } from '../mappers/milklife-lineup';

const cacheKey = Symbol.for('skorina-tv.lineup');
const successKey = Symbol.for('skorina-tv.lineup.success');

/** Coaches from BetsAPI event/view (shared with the score poll), when the match has a BetsAPI event. */
async function betsCoaches(id) {
  if (!id || !hasBetsToken()) return {};
  const event = await fetchBetsEvent(id).catch(() => null);
  const extra = event?.ok ? event.event?.extra : null;
  return { home: extra?.home_manager?.name ?? null, away: extra?.away_manager?.name ?? null };
}

const loaders = {
  async betsapi(match) {
    const id = match.betsapiEventId;
    const [lineup, event] = await Promise.all([fetchBetsLineup(id), fetchBetsEvent(id)]);
    if (!lineup.ok) return { lineup: null, error: lineup.error };
    return { lineup: mapBetsapiLineup(lineup.lineup, event.ok ? event.event : null), error: null };
  },
  async asean(match) {
    const [page, coaches] = await Promise.all([fetchAseanPage(match.aseanMatchId, 'lineups'), betsCoaches(match.betsapiEventId)]);
    if (!page.ok) return { lineup: null, error: `ASEAN United FC mengembalikan HTTP ${page.status}.` };
    return { lineup: parseAseanLineup(page.html, coaches), error: null };
  },
  async ileague(match) {
    const [page, coaches] = await Promise.all([fetchIleaguePage(match.ileagueMatchId), betsCoaches(match.betsapiEventId)]);
    if (!page.ok) return { lineup: null, error: `I.League mengembalikan HTTP ${page.status}.` };
    const lineup = parseIleagueLineup(page.html);
    // The site writes "-" for a coach it does not know; BetsAPI fills that in when the match has an event there.
    for (const side of ['home', 'away']) if (lineup && !lineup[side].coach) lineup[side].coach = coaches[side] ?? null;
    return { lineup, error: null };
  },
  async milklife(match) {
    const id = match.milklifeMatchId;
    // The match says which club is team1 (home); MilkLife has no coaches, BetsAPI fills them in when the match has an event there.
    const [game, rows, coaches] = await Promise.all([fetchMilklifeMatch(id), fetchMilklifeLineup(id), betsCoaches(match.betsapiEventId)]);
    const failed = [game, rows].find((response) => !response.ok);
    if (failed) return { lineup: null, error: `MilkLife mengembalikan HTTP ${failed.status}.` };
    const [gameBody, rowsBody] = await Promise.all([game.json(), rows.json()]);
    if (gameBody?.status !== 'success' || gameBody.data?.uid !== id) return { lineup: null, error: 'Laga MilkLife tidak ditemukan.' };
    return { lineup: mapMilklifeLineup(rowsBody, gameBody.data, coaches), error: null };
  },
};
const idOf = {
  betsapi: (match) => match.betsapiEventId, asean: (match) => match.aseanMatchId, ileague: (match) => match.ileagueMatchId,
  milklife: (match) => match.milklifeMatchId,
};

const fromFinal = (record) => ({ lineup: record.data ?? null, error: null, final: true, savedAt: record.savedAt });

/**
 * One read per source and match per `cacheMs` (a minute by default) and server instance. A failed read keeps the last line-up that worked.
 * An hour after full-time the last line-up is saved and served from the store; the source is not read again.
 */
function cachedLineup(source, match, cacheMs) {
  const key = `${source}:${idOf[source](match)}`;
  const known = knownFinal('lineup', match.id, key);
  if (known) return Promise.resolve(fromFinal(known));
  const cache = (globalThis[cacheKey] ??= new Map());
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < cacheMs) return cached.result;
  const result = (async () => {
    const stored = await loadFinal('lineup', match.id, key);
    if (stored) return fromFinal(stored);
    const value = await loaders[source](match).catch(() => ({ lineup: null, error: `${providerLabel[source]} belum bisa dihubungi.` }));
    if (!value.error) (globalThis[successKey] ??= new Map()).set(key, new Date().toISOString());
    const shown = value.error ? { ...value, lineup: (await cached?.result)?.lineup ?? null } : value;
    await settleFinal('lineup', match, key, shown.lineup, { canSave: !value.error || Boolean(shown.lineup) });
    return shown;
  })();
  cache.set(key, { at: Date.now(), result });
  return result;
}

/**
 * Line-ups of the active match from its line-up source: BetsAPI, aseanutdfc.com (Shopee Cup, where BetsAPI has none),
 * ileague.id (BRI Super League, the same page as its stats) or MilkLife (the match picked for score or stats), with coaches from BetsAPI when the site has none and the
 * match has a BetsAPI event.
 * `successAt` is when the source last answered without error (ISO), for the dashboard; `intervalMs` how often it is read. `final` (with `savedAt`) once the
 * line-up is saved after full-time.
 * @returns {Promise<{match: ReturnType<typeof publicMatch>, source: 'betsapi' | 'asean' | 'ileague' | 'milklife' | null, available: boolean,
 *   lineup: import('../mappers/betsapi-lineup.js').Lineup | null, error: string | null, successAt?: string | null,
 *   intervalMs?: number, final?: boolean, savedAt?: string}>}
 */
export async function getLineup() {
  const active = await getActiveMatch();
  const match = publicMatch(active);
  const source = loaders[active?.lineupSource] && idOf[active.lineupSource](active) ? active.lineupSource : null;
  if (!source) return { match, source: null, available: false, lineup: null, error: null };
  // Line-ups come out about 30–60 minutes before kickoff and rarely change after that: once a minute by default.
  const { lineupSeconds } = await getPolling();
  const intervalMs = lineupSeconds * 1000;
  const { lineup, error, final, savedAt } = await cachedLineup(source, active, intervalMs);
  if (final) return { match, source, available: Boolean(lineup), lineup, error: null, successAt: savedAt, intervalMs, final, savedAt };
  const successAt = globalThis[successKey]?.get(`${source}:${idOf[source](active)}`) ?? null;
  return { match, source, available: Boolean(lineup), lineup, error, successAt, intervalMs };
}
