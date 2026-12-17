const count = (value) => (/^\d+$/.test(String(value ?? '')) ? Number(value) : null);
const logo = (imageId) => (/^\d+$/.test(String(imageId ?? '')) ? `https://assets.b365api.com/images/team/b/${imageId}.png` : null);

/** "Relegation…" goes down; any other promotion label (Champions League, Playoffs, …) goes up. */
function zoneOf(promotion) {
  if (typeof promotion?.name !== 'string' || !promotion.name) return null;
  return /relegation/i.test(promotion.name) ? 'down' : 'up';
}

function mapRow(row, ids) {
  const [pos, win, draw, loss, goalsFor, goalsAgainst, points] = [
    row?.pos, row?.win, row?.draw, row?.loss, row?.goalsfor, row?.goalsagainst, row?.points,
  ].map(count);
  if ([pos, win, draw, loss, goalsFor, goalsAgainst, points].includes(null) || !row.team?.name) return null;
  const teamId = String(row.team.id ?? '');
  return {
    pos, teamId, team: row.team.name, logoUrl: logo(row.team.image_id), played: win + draw + loss, win, draw, loss,
    goalsFor, goalsAgainst, goalDiff: goalsFor - goalsAgainst, points, zone: zoneOf(row.promotion), highlight: ids.includes(teamId),
  };
}

/**
 * @typedef {{pos: number, teamId: string, team: string, logoUrl: string | null, played: number, win: number, draw: number,
 *   loss: number, goalsFor: number, goalsAgainst: number, goalDiff: number, points: number, zone: 'up' | 'down' | null,
 *   highlight: boolean}} StandingRow
 * @typedef {{title: string, group: string | null, round: {current: number, max: number | null} | null, rows: StandingRow[]}} Standings
 */

/**
 * BetsAPI v2 league/table → the table holding a team of the active match (one group of a cup), or the only table.
 * @param {any} results `results` of league/table
 * @param {{homeId?: string | number, awayId?: string | number}} teams BetsAPI team ids of the active match
 * @returns {Standings | null}
 */
export function mapBetsapiStandings(results, { homeId, awayId } = {}) {
  const tables = Array.isArray(results?.overall?.tables) ? results.overall.tables : [];
  const ids = [homeId, awayId].filter((id) => id !== undefined && id !== null && id !== '').map(String);
  const holds = (table) => Array.isArray(table?.rows) && table.rows.some((row) => ids.includes(String(row?.team?.id)));
  const table = tables.find(holds) ?? (tables.length === 1 ? tables[0] : null);
  if (!table) return null;
  const rows = (Array.isArray(table.rows) ? table.rows : []).map((row) => mapRow(row, ids)).filter(Boolean)
    .sort((a, b) => a.pos - b.pos);
  if (!rows.length) return null;
  const current = count(table.currentround);
  return {
    title: String(table.name ?? '').replace(/,\s*Group\s+\S+$/i, '').trim(),
    group: typeof table.groupname === 'string' && table.groupname ? table.groupname : null,
    round: current ? { current, max: count(table.maxrounds) } : null,
    rows,
  };
}

/**
 * "Musim 26/27 · Pekan 15", "Musim 26/27 · Grup B · Pekan 4": the competition already stands at the top left of every
 * output, so only the season at the end of the table name ("Super League 26/27") is kept.
 */
export function standingsSubtitle(standings) {
  if (!standings) return '';
  const season = /(\d{2,4}\/\d{2,4}|\d{4}-\d{2}|\d{4})$/.exec(standings.title)?.[1];
  return [season && `Musim ${season}`, standings.group && `Grup ${standings.group}`, standings.round && `Pekan ${standings.round.current}`]
    .filter(Boolean).join(' · ');
}

/** +13, 0, -3 */
export function formatGoalDiff(value) {
  return value > 0 ? `+${value}` : String(value);
}
