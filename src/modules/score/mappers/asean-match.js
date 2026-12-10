/**
 * Live score of an aseanutdfc.com match. The score comes from the `/stats` fragment, which the site never
 * caches; the status comes from the details page, which the site caches for 5 minutes, so HT and FT can show up
 * to 5 minutes late. A score on the fragment while the details page still shows the kickoff time means the
 * match has started. The details minute is just as stale, so no minute is sent: the scoreboard shows "Live".
 * @param {ReturnType<typeof import('./asean-page.js').parseAseanStats>} stats
 * @param {ReturnType<typeof import('./asean-page.js').parseAseanDetails>} details Last details page read, or null.
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapAseanMatch(stats, details, id, previous) {
  if (!stats || typeof id !== 'string') return null;
  const last = previous?.id === id ? previous : null;
  const home = stats.home ?? details?.homeScore ?? null;
  const away = stats.away ?? details?.awayScore ?? null;

  let status = details?.status ?? last?.status ?? 'Scheduled';
  if (status === 'Scheduled' && home !== null && away !== null) status = 'LIVE';

  return {
    id,
    home,
    away,
    status,
    minute: null,
    homeTeam: details?.home || last?.homeTeam || null,
    awayTeam: details?.away || last?.awayTeam || null,
  };
}
