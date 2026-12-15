import { titleCase } from '../../score/mappers/milklife-match.js';
import { positionRank } from '../lib/positions.js';

/** MilkLife position codes (Penjaga Gawang, Belakang, Tengah, Depan) as BetsAPI position keys, so the graphic and GT stay the same. */
const positions = { PG: 'Guard', BK: 'Defender', TG: 'Midfielder', DP: 'Forward' };

const shirt = (number) => (number === '' ? Infinity : Number(number));

function players(rows) {
  return rows
    .map(({ playerID: player }) => ({
      number: /^\d+$/.test(String(player?.no_punggung ?? '')) ? String(player.no_punggung) : '',
      name: titleCase(player?.nama) ?? '',
      position: positions[player?.posisi] ?? null,
    }))
    .filter((player) => player.name)
    .sort((a, b) => positionRank(a.position) - positionRank(b.position) || (shirt(a.number) - shirt(b.number) || 0));
}

/**
 * MilkLife `dspmatch` rows (with `collect=playerID`) of one match: one row per player, `playerType` "inti" (starter) or
 * "cadangan" (bench), `clubTeamID` the team, matched to home and away through the match's `team1_player_id` and
 * `team2_player_id`. Positions are the player's registered position; there is no formation and no coach. Names come in
 * capitals or not, depending on who typed them, so they are title-cased like the team names.
 * @param {unknown} payload the `{status, data}` envelope of `dspmatch`
 * @param {{team1_player_id?: string, team2_player_id?: string} | null} match the `data` of `vpertandingan/{id}`
 * @param {{home?: string | null, away?: string | null}} [coaches]
 * @returns {import('./betsapi-lineup.js').Lineup | null} null when no starter is known
 */
export function mapMilklifeLineup(payload, match, coaches = {}) {
  const rows = payload?.status === 'success' && Array.isArray(payload.data) ? payload.data : [];
  const team = (side, id) => {
    const own = id ? rows.filter((row) => row?.clubTeamID === id) : [];
    return {
      starters: players(own.filter((row) => row.playerType === 'inti')),
      substitutes: players(own.filter((row) => row.playerType === 'cadangan')),
      coach: coaches[side] ?? null,
    };
  };
  const lineup = { home: team('home', match?.team1_player_id), away: team('away', match?.team2_player_id) };
  return lineup.home.starters.length || lineup.away.starters.length ? lineup : null;
}
