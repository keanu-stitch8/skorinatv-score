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
    const value = statNumber(values[side].get(entry.espn));
    return value != null && entry.percent && entry.layer !== 'PenguasaanBola' ? value * 100 : value;
  };
  const state = summary?.header?.competitions?.[0]?.status?.type?.state;
  return buildLayers('espn', read, state === 'in' || state === 'post');
}
