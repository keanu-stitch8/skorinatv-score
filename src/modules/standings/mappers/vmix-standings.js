import { formatGoalDiff, standingsSubtitle } from './betsapi-standings.js';

/** Fixed so the columns never change between leagues: 20 covers an 18-team league and every cup group. */
const slots = Array.from({ length: 20 }, (_, i) => i + 1);
const fields = [
  ['pos', 'Text', (row) => row.pos],
  ['logo', 'Source', (row) => row.logoUrl],
  ['team', 'Text', (row) => row.team],
  ['played', 'Text', (row) => row.played],
  ['win', 'Text', (row) => row.win],
  ['draw', 'Text', (row) => row.draw],
  ['loss', 'Text', (row) => row.loss],
  ['gf', 'Text', (row) => row.goalsFor],
  ['ga', 'Text', (row) => row.goalsAgainst],
  ['gd', 'Text', (row) => formatGoalDiff(row.goalDiff)],
  ['points', 'Text', (row) => row.points],
];

export const standingsColumns = ['title.Text', 'league.Text', 'subtitle.Text', ...slots.flatMap((n) => fields.map(([name, kind]) => `row${n}-${name}.${kind}`))];

/**
 * One row for the standings GT title. Columns are GT field names (layer + ".Text", or ".Source" for images) so vMix
 * Auto mapping binds by name. Empty slots are "". Logos are absolute BetsAPI CDN URLs.
 * @param {{standings: import('./betsapi-standings.js').Standings | null}} snapshot
 */
export function toVmixStandingsRow({ standings }) {
  // The GT has no competition line of its own, so the table name ("Super League 26/27") comes along.
  const values = { 'title.Text': 'KLASEMEN', 'league.Text': standings?.title ?? '', 'subtitle.Text': standingsSubtitle(standings) };
  for (const n of slots) {
    const row = standings?.rows[n - 1];
    for (const [name, kind, read] of fields) values[`row${n}-${name}.${kind}`] = row ? String(read(row) ?? '') : '';
  }
  return values;
}
