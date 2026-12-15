/**
 * Live score of an aseanutdfc.com match from its details page (`parseAseanDetails`): score, status, the minute when
 * the page shows one, and team names (or the last ones).
 * @param {ReturnType<typeof import('./asean-page.js').parseAseanDetails>} details
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapAseanMatch(details, id, previous) {
  if (!details || typeof id !== 'string') return null;
  const last = previous?.id === id ? previous : null;
  return {
    id,
    home: details.homeScore,
    away: details.awayScore,
    status: details.status,
    minute: details.minute,
    homeTeam: details.home || last?.homeTeam || null,
    awayTeam: details.away || last?.awayTeam || null,
  };
}
