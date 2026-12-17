import { text } from '../../score/mappers/asean-page.js';

/** "PSS_SLEMAN_", "JAVA UNITED FC (-2)" → "PSS SLEMAN", "JAVA UNITED FC": how a club is matched between ID and table. */
export function ileagueTeamKey(name) {
  return String(name ?? '').toUpperCase().replace(/_/g, ' ').replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim();
}

/** BRI Super League relegates three clubs; the site marks no zones, so these are the bottom three rows. */
const relegated = 3;

const row = /<td class="noborder">(\d+)<\/td>\s*<td[^>]*>\s*<a class="standings-club"[^>]*>\s*<img src="([^"]+)"[\s\S]*?<span>([\s\S]*?)<\/span>\s*<\/a>\s*<\/td>((?:\s*<td class="noborder">-?\d+<\/td>){8})/g;

/**
 * ileague.id `/table/index/{competition}` → the league table in the shape of `mapBetsapiStandings`. The clubs of the
 * active match come from its I.League ID (`{competition}/{date}/{HOME}/{AWAY}`). The page has no round, so the round is
 * the most matches played.
 * @param {string} html
 * @param {string | null} matchId I.League ID of the active match
 * @returns {import('./betsapi-standings.js').Standings | null}
 */
export function parseIleagueStandings(html, matchId) {
  const page = String(html ?? '');
  const ids = String(matchId ?? '').split('/').slice(2).map(ileagueTeamKey).filter(Boolean);
  const rows = [...page.matchAll(row)].map(([, pos, logo, name, cells]) => {
    const [played, win, draw, loss, goalsFor, goalsAgainst, goalDiff, points] = [...cells.matchAll(/-?\d+/g)].map(Number);
    const team = text(name);
    const key = ileagueTeamKey(team);
    return {
      pos: Number(pos), teamId: key, team, logoUrl: logo, played, win, draw, loss, goalsFor, goalsAgainst, goalDiff, points,
      zone: null, highlight: ids.includes(key),
    };
  }).sort((a, b) => a.pos - b.pos);
  if (!rows.length) return null;
  for (const entry of rows.slice(-relegated)) entry.zone = 'down';
  const played = Math.max(...rows.map((entry) => entry.played));
  return {
    title: text(/<h3[^>]*>\s*Klasemen\s+([^<]+)</.exec(page)?.[1]),
    group: null,
    round: played ? { current: played, max: null } : null,
    rows,
  };
}
