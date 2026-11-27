import { buildLayers, statNumber } from '../lib/catalog.js';
import { emptyStats, espnStatNames } from '../lib/stats.js';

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

function number(value) {
  if (value == null || value === '') return null;
  const parsed = Number(String(value).replace('%', ''));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
}

/**
 * Maps an ESPN soccer summary to `{home, away}` statistics.
 * Sides follow ESPN's homeAway. The operator checks the event by the team names in espnTeams().
 * Before kickoff every value is null ("–"). After kickoff missing counts are 0; possession stays null until sent.
 * @returns {{home: object, away: object} | null}
 */
export function mapEspnStats(summary) {
  const teams = summary?.boxscore?.teams;
  if (!Array.isArray(teams)) return null;

  const home = teams.find((team) => team?.homeAway === 'home');
  const away = teams.find((team) => team?.homeAway === 'away');
  if (!home || !away) return null;

  const stats = emptyStats();
  for (const [side, team] of [['home', home], ['away', away]]) {
    const byName = new Map((team.statistics ?? []).map((stat) => [stat?.name, stat?.displayValue]));
    for (const [key, name] of Object.entries(espnStatNames)) {
      const value = number(byName.get(name));
      stats[side][key] = key === 'possession' || value == null ? value : Math.round(value);
    }
  }

  // Once the match has started, a count ESPN has not sent yet is zero ("–" means not started).
  const state = summary?.header?.competitions?.[0]?.status?.type?.state;
  if (state === 'in' || state === 'post') {
    for (const side of [stats.home, stats.away]) {
      for (const key of Object.keys(side)) {
        if (key !== 'possession' && side[key] == null) side[key] = 0;
      }
    }
  }

  // Whole percentages that still add up to 100. At kickoff ESPN sends 0 for both sides: not data yet.
  if (!(stats.home.possession + stats.away.possession > 0)) {
    stats.home.possession = null;
    stats.away.possession = null;
  } else {
    const home = Math.round(stats.home.possession);
    stats.home.possession = home;
    stats.away.possession = 100 - home;
  }

  return stats;
}

/** Team names as ESPN lists them, shown in /config so the operator can check the event. */
export function espnTeams(summary) {
  const teams = summary?.boxscore?.teams;
  if (!Array.isArray(teams)) return null;
  const name = (side) => teams.find((team) => team?.homeAway === side)?.team?.displayName ?? null;
  const home = name('home');
  const away = name('away');
  return home && away ? { home, away } : null;
}
