/** BetsAPI calls the goalkeeper "Guard". It sends no formation, so players are only grouped by line. */
const lines = ['Guard', 'Defender', 'Midfielder', 'Forward'];
const rank = (value, list) => (list.includes(value) ? list.indexOf(value) : list.length);
const shirt = (number) => (number === '' ? Infinity : Number(number));

function players(list) {
  return (Array.isArray(list) ? list : [])
    .filter((entry) => entry?.player?.name)
    .map(({ player, shirtnumber, pos }) => ({
      number: /^\d+$/.test(shirtnumber ?? '') ? String(shirtnumber) : '', name: player.name, position: pos ?? null,
    }))
    .sort((a, b) => rank(a.position, lines) - rank(b.position, lines) || (shirt(a.number) - shirt(b.number) || 0));
}

/**
 * `results` is event/lineup: `{home, away}` once the line-ups are out, an empty list before. Coaches come from event/view.
 * @typedef {{number: string, name: string, position: string | null}} Player
 * @typedef {{starters: Player[], substitutes: Player[], coach: string | null}} TeamLineup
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
