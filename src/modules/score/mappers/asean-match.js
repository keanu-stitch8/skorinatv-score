/**
 * Live score of an aseanutdfc.com match from the `/live/scores` JSON the site's live tab polls: score, status
 * and minute, never cached. Team names come from the details page (read at most once a minute), or the last ones.
 * @param {ReturnType<typeof import('./asean-page.js').parseAseanScores>} scores
 * @param {ReturnType<typeof import('./asean-page.js').parseAseanDetails>} details Last details page read, or null.
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapAseanMatch(scores, details, id, previous) {
  if (!scores || typeof id !== 'string') return null;
  const last = previous?.id === id ? previous : null;
  return {
    id,
    home: scores.home,
    away: scores.away,
    status: scores.status,
    minute: scores.minute,
    homeTeam: details?.home || last?.homeTeam || null,
    awayTeam: details?.away || last?.awayTeam || null,
  };
}
