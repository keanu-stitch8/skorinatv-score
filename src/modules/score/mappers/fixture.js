import { periods } from '../lib/periods.js';

function validScore(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function teamName(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** @returns {import('../types/scoreboard.js').LiveFixture | null} */
export function mapFixture(fixture, previous) {
  if (!Number.isSafeInteger(fixture.id) || fixture.id < 1) return null;

  const minute = typeof fixture.minute === 'string' || Number.isFinite(fixture.minute)
    ? String(fixture.minute)
    : null;
  const home = validScore(fixture.home_score);
  const away = validScore(fixture.away_score);
  const hasScore = home !== null && away !== null;
  const last = previous?.id === fixture.id ? previous : null;
  const status = typeof fixture.status === 'string' && Object.hasOwn(periods, fixture.status)
    ? fixture.status
    : (last?.status ?? 'Scheduled');

  return {
    id: fixture.id,
    home: hasScore ? home : (last?.home ?? null),
    away: hasScore ? away : (last?.away ?? null),
    status: status === 'LIVE' && minute === 'HT' ? 'HT' : status,
    minute,
    homeTeam: teamName(fixture.home_team) ?? last?.homeTeam ?? null,
    awayTeam: teamName(fixture.away_team) ?? last?.awayTeam ?? null,
  };
}
