import { positionRank } from '../lib/positions.js';

const shirt = (number) => (number === '' ? Infinity : Number(number));

function players(list) {
  return (Array.isArray(list) ? list : [])
    .filter((entry) => entry?.player?.name)
    .map(({ player, shirtnumber, pos }) => ({
      number: /^\d+$/.test(shirtnumber ?? '') ? String(shirtnumber) : '', name: player.name, position: pos ?? null,
    }))
    .sort((a, b) => positionRank(a.position) - positionRank(b.position) || (shirt(a.number) - shirt(b.number) || 0));
}

/**
 * BetsAPI sends no formation, so players are only sorted by position, then by shirt number.
 * `results` is event/lineup: `{home, away}` once the line-ups are out, an empty list before. Coaches come from event/view.
 * @typedef {{number: string, name: string, position: string | null}} Player
 * @typedef {{starters: Player[], substitutes: Player[], coach: string | null}} TeamLineup
 * @typedef {{home: TeamLineup, away: TeamLineup}} Lineup
 * @returns {{home: TeamLineup, away: TeamLineup} | null} null when no starter is known
 */
export function mapBetsapiLineup(results, event) {
  const team = (side) => ({
    starters: players(results?.[side]?.startinglineup),
    substitutes: players(results?.[side]?.substitutes),
    coach: event?.extra?.[`${side}_manager`]?.name ?? null,
  });
  const lineup = { home: team('home'), away: team('away') };
  return lineup.home.starters.length || lineup.away.starters.length ? lineup : null;
}
