const listItems = (node) => (Array.isArray(node?.itemListElement) ? node.itemListElement : []);
const teamId = (url) => /\/team\/([a-z0-9]+)\/details/.exec(String(url ?? ''))?.[1] ?? null;
const integer = (value) => (/^[+-]?\d+$/.test(String(value ?? '').trim()) ? Number(value) : null);

/** Every JSON-LD block of the page, parsed; a block that is not JSON is skipped. */
function jsonLd(html) {
  return [...String(html ?? '').matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/g)].flatMap((found) => {
    try {
      const data = JSON.parse(found[1]);
      return Array.isArray(data?.['@graph']) ? data['@graph'] : [data];
    } catch {
      return [];
    }
  });
}

function mapRow(item, ids) {
  const team = item?.item;
  const stat = Object.fromEntries((team?.additionalProperty ?? []).map((entry) => [entry?.name, integer(entry?.value)]));
  const values = ['rank', 'matchesPlayed', 'matchesWon', 'matchesDrawn', 'matchesLost', 'goalsFor', 'goalsAgainst', 'goalDifference', 'points']
    .map((name) => stat[name] ?? null);
  const id = teamId(team?.url);
  if (values.includes(null) || !team?.name || !id) return null;
  const [pos, played, win, draw, loss, goalsFor, goalsAgainst, goalDiff, points] = values;
  return {
    pos, teamId: id, team: team.name, logoUrl: typeof team.logo === 'string' ? team.logo : null, played, win, draw, loss,
    goalsFor, goalsAgainst, goalDiff, points, zone: null, highlight: ids.includes(id),
  };
}

/**
 * aseanutdfc.com `/{tournament}/standings` → the group holding a team of the active match, in the shape of
 * `mapBetsapiStandings`. The page carries its tables as JSON-LD (an ItemList per group of SportsTeam items). Rows have
 * no qualification mark, but the knock-out bracket on the same page names the places that go through ("4th Group B"):
 * every rank up to the highest one named is `up`. The site has no season, so the round is the most matches played.
 * @param {string} html
 * @param {{homeId: string | null, awayId: string | null}} teams site IDs of the active match (`aseanTeamIds`)
 * @returns {import('./betsapi-standings.js').Standings | null}
 */
export function parseAseanStandings(html, { homeId, awayId } = {}) {
  const nodes = jsonLd(html);
  const groups = nodes.flatMap(listItems).filter((node) => node?.['@type'] === 'ItemList' && /^Group\s+\S+$/i.test(node.name ?? ''));
  const ids = [homeId, awayId].filter(Boolean);
  const holds = (group) => listItems(group).some((item) => ids.includes(teamId(item?.item?.url)));
  const group = groups.find(holds) ?? (groups.length === 1 ? groups[0] : null);
  if (!group) return null;
  const rows = listItems(group).map((item) => mapRow(item, ids)).filter(Boolean).sort((a, b) => a.pos - b.pos);
  if (!rows.length) return null;
  const through = Math.max(0, ...[...String(html).matchAll(/\b(\d)(?:st|nd|rd|th) Group [A-Z]\b/g)].map((found) => Number(found[1])));
  for (const row of rows) row.zone = row.pos <= through ? 'up' : null;
  const page = nodes.find((node) => node?.['@type'] === 'CollectionPage');
  const played = Math.max(...rows.map((row) => row.played));
  return {
    title: String(page?.name ?? '').replace(/\s*Standings$/i, '').trim(),
    group: /^Group\s+(\S+)$/i.exec(group.name)[1],
    round: played ? { current: played, max: null } : null,
    rows,
  };
}
