const cancelled = ['STATUS_POSTPONED', 'STATUS_CANCELED', 'STATUS_ABANDONED'];

function period(type) {
  const { name, state } = type ?? {};
  if (name === 'STATUS_HALFTIME') return 'HT';
  if (cancelled.includes(name)) return 'Cancelled';
  if (name === 'STATUS_FINAL_PEN') return 'PENS';
  if (name === 'STATUS_FINAL_AET') return 'AET';
  return { pre: 'Scheduled', in: 'LIVE', post: 'FT' }[state] ?? null;
}

function score(value) {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return Number.isSafeInteger(number) && number >= 0 ? number : null;
}

/** "67'" → "67", "45'+2'" → "45+2". */
function clock(value) {
  const minute = typeof value === 'string' ? value.replaceAll("'", '').trim() : '';
  return minute || null;
}

/**
 * Live score from an ESPN `summary` response. ESPN puts the match score in `score` even after a
 * shootout, so PENS keeps it.
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapEspnMatch(summary, eventId) {
  const competition = summary?.header?.competitions?.[0];
  if (!competition || String(summary.header.id) !== String(eventId)) return null;

  const side = (homeAway) => competition.competitors?.find((team) => team.homeAway === homeAway);
  const home = side('home');
  const away = side('away');
  const status = period(competition.status?.type) ?? 'Scheduled';

  return {
    id: String(eventId),
    home: score(home?.score),
    away: score(away?.score),
    status,
    minute: status === 'LIVE' ? clock(competition.status?.displayClock) : null,
    homeTeam: home?.team?.displayName?.trim() || null,
    awayTeam: away?.team?.displayName?.trim() || null,
  };
}
