import { text } from '../../score/mappers/asean-page.js';

/** Group headings on the site's line-up tab, as BetsAPI position keys so the graphic and GT stay the same. */
const groups = {
  'penjaga gawang': 'Guard', belakang: 'Defender', gelandang: 'Midfielder', penyerang: 'Forward', 'pemain pengganti': 'Substitute',
};

/**
 * Rows under one heading. A row holds the name in an `<a>` (with goal and substitution minutes and the captain badge in
 * nested spans, which are not part of the name) and the shirt number in a `btn-xs` span, before or after the name.
 */
function players(body, position) {
  return String(body ?? '').split(/<td[^>]*class="noborder"/).slice(1).map((row) => {
    const number = text(/<span\s[^>]*btn-xs[^>]*>([\s\S]*?)<\/span>/.exec(row)?.[1]);
    const anchor = /<a\s[^>]*>([\s\S]*?)<\/a>/.exec(row)?.[1] ?? '';
    const name = text(anchor.replace(/<span[^>]*>[\s\S]*?<\/span>/g, ' ').replace(/<p[\s>][\s\S]*?<\/p>/g, ' '));
    return { number: /^\d+$/.test(number) ? number : '', name, position };
  }).filter((player) => player.name);
}

/**
 * The "Daftar Pemain" tab (`#lineup`) of an ileague.id match page: for each team (home first, then away) starters under
 * Penjaga Gawang, Belakang, Gelandang and Penyerang, then Pemain Pengganti (no positions), and the coaches above them
 * ("-" when unknown). Before the line-ups are out the tab is empty and this returns null.
 * @returns {import('./betsapi-lineup.js').Lineup | null}
 */
export function parseIleagueLineup(html) {
  const page = String(html ?? '');
  const tab = /id="lineup">([\s\S]*?)(?:<div class="tab-pane" id="larang"|$)/.exec(page)?.[1] ?? '';
  const coaches = [...tab.matchAll(/Pelatih<br\s*\/?>\s*<h4>([\s\S]*?)<\/h4>/g)]
    .map(([, name]) => text(name)).map((name) => (name && name !== '-' ? name : null));
  const team = (index) => ({ starters: [], substitutes: [], coach: coaches[index] ?? null });
  const lineup = { home: team(0), away: team(1) };
  let side = null;
  for (const [, heading, body] of tab.matchAll(/<h4><b>([^<]*)<\/b><\/h4>([\s\S]*?)(?=<h4><b>|<\/table>|$)/g)) {
    const position = groups[text(heading).toLowerCase()];
    if (!position) continue;
    // Each team's table starts again at the goalkeeper.
    if (position === 'Guard') side = side ? 'away' : 'home';
    if (!side) continue;
    lineup[side][position === 'Substitute' ? 'substitutes' : 'starters'].push(...players(body, position));
  }
  return lineup.home.starters.length || lineup.away.starters.length ? lineup : null;
}
