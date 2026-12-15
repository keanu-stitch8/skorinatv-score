import { text } from '../../score/mappers/asean-page.js';

/** Section headings on the site's line-up tab, as BetsAPI position keys so the graphic and GT stay the same. */
const groups = { goalkeepers: 'Guard', defenders: 'Defender', midfielders: 'Midfielder', forwards: 'Forward', substitutes: 'Substitute' };

/** Rows of one team's table in a section: `td.scr` is the shirt number, `td.plyr` the name ("F. Maulana"). */
function players(table, position) {
  return [...String(table ?? '').matchAll(/<td class="scr">([\s\S]*?)<\/td>\s*<td class="plyr">([\s\S]*?)<\/td>/g)]
    .map(([, number, name]) => ({ number: /^\d+$/.test(text(number)) ? text(number) : '', name: text(name), position }))
    .filter((player) => player.name);
}

/**
 * The `/match/{id}/lineups` tab of aseanutdfc.com (Opta): starters under Goalkeepers, Defenders, Midfielders and
 * Forwards, then substitutes, each with a `team-1` (home) and `team-2` (away) table. The bench has no positions.
 * Before the line-ups are out the tab says "Sorry, no data available for this match." and this returns null.
 * The site names no coach, so `coaches` (from BetsAPI, when the match has it) fills that in.
 * @param {{home?: string | null, away?: string | null}} [coaches]
 * @returns {import('./betsapi-lineup.js').Lineup | null}
 */
export function parseAseanLineup(html, coaches = {}) {
  const page = String(html ?? '');
  const team = (side) => ({ starters: [], substitutes: [], coach: coaches?.[side] ?? null });
  const lineup = { home: team('home'), away: team('away') };
  const sections = [...page.matchAll(/<h3>\s*([A-Za-z]+)\s*<\/h3>([\s\S]*?)(?=<h3>|$)/g)];
  for (const [, heading, body] of sections) {
    const position = groups[heading.toLowerCase()];
    if (!position) continue;
    const group = position === 'Substitute' ? 'substitutes' : 'starters';
    const home = /class="lu-team team-1">([\s\S]*?)<\/table>/.exec(body)?.[1];
    const away = /class="lu-team team-2">([\s\S]*?)<\/table>/.exec(body)?.[1];
    lineup.home[group].push(...players(home, position));
    lineup.away[group].push(...players(away, position));
  }
  return lineup.home.starters.length || lineup.away.starters.length ? lineup : null;
}
