import 'server-only';

/** ESPN's public site API. `soccer/all` resolves any league, so an event ID is enough. No key, no published quota. */
const base = 'https://site.api.espn.com/apis/site/v2/sports/soccer/all';
const options = () => ({ cache: 'no-store', signal: AbortSignal.timeout(4500) });

export function fetchEspnSummary(eventId) {
  return fetch(`${base}/summary?event=${encodeURIComponent(eventId)}`, options());
}

/** @param {string} date YYYYMMDD */
export function fetchEspnScoreboard(date) {
  return fetch(`${base}/scoreboard?dates=${encodeURIComponent(date)}`, options());
}
