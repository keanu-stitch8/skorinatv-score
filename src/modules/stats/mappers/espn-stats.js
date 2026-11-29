import { buildLayers, statNumber } from '../lib/catalog.js';

/**
 * Maps an ESPN soccer summary to `{home, away}` keyed by catalog layer. Sides follow ESPN's homeAway.
 * ESPN sends percentages as fractions (`0.9`) except possession (`36.5`).
 * @returns {{home: object, away: object} | null}
 */
export function mapEspnLayers(summary) {
  const teams = summary?.boxscore?.teams;
  if (!Array.isArray(teams)) return null;
  const sides = {
    home: teams.find((team) => team?.homeAway === 'home'),
    away: teams.find((team) => team?.homeAway === 'away'),
  };
  if (!sides.home || !sides.away) return null;

  const values = Object.fromEntries(Object.entries(sides).map(([side, team]) => [
    side, new Map((team.statistics ?? []).map((stat) => [stat?.name, stat?.displayValue])),
  ]));
  const read = (entry, side) => {
    // passPct comes with one decimal (0.9), so 86% and 90% look the same. The counts are exact.
    if (entry.layer === 'AkurasiUmpan') {
      const accurate = statNumber(values[side].get('accuratePasses'));
      const total = statNumber(values[side].get('totalPasses'));
      if (accurate != null && total > 0) return (accurate / total) * 100;
    }
    const value = statNumber(values[side].get(entry.espn));
    return value != null && entry.percent && entry.layer !== 'PenguasaanBola' ? value * 100 : value;
  };
  const state = summary?.header?.competitions?.[0]?.status?.type?.state;
  return buildLayers('espn', read, state === 'in' || state === 'post');
}
