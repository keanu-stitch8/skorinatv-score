import 'server-only';

import { matchesOn, parseAseanMatches, parseIleagueFixtures } from './fixture-lists.js';

/**
 * Finds the matches of one WIB day on the official sites, so the operator picks instead of pasting a URL. Both sites
 * have no quota; each page read is kept 5 minutes per server instance.
 */
const cacheKey = Symbol.for('skorina-tv.fixture-lists');
const keepMs = 5 * 60_000;
/** ileague.id weeks walked from the current one, each way. */
const maxWeeks = 6;
export const aseanTournament = 'asean-club-championship';

function page(url) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < keepMs) return hit.page;
  const read = fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000), headers: { accept: 'text/html' } })
    .then(async (response) => ({ ok: response.ok, status: response.status, html: response.ok ? await response.text() : '' }));
  cache.set(url, { at: Date.now(), page: read });
  const forget = () => { if (cache.get(url)?.page === read) cache.delete(url); };
  read.then((value) => { if (!value.ok) forget(); }, forget);
  return read;
}

/**
 * ileague.id matches on `date` (YYYY-MM-DD, WIB), the form's teams first. Starts at the current week (`/fixtures`
 * opens the running season) and walks back or forward week by week towards the date.
 * @returns {Promise<{results: object[]} | {error: string}>}
 */
export async function searchIleagueDate(date, home, away) {
  try {
    let url = 'https://www.ileague.id/fixtures';
    const seen = new Set();
    for (let step = 0; step <= maxWeeks; step += 1) {
      const read = await page(url);
      if (!read.ok) return { error: `I.League mengembalikan HTTP ${read.status}.` };
      const week = parseIleagueFixtures(read.html);
      const found = matchesOn(week.matches, date, home, away);
      if (found.length) return { results: found };
      const dates = week.matches.map((match) => match.date).sort();
      if (!dates.length || !week.competition) return { results: [] };
      const target = date < dates[0] ? week.prev : date > dates.at(-1) ? week.next : null;
      if (target == null || seen.has(target)) return { results: [] };
      seen.add(target);
      url = `https://www.ileague.id/fixtures/index/${week.competition}/${target}`;
    }
    return { results: [] };
  } catch {
    return { error: 'I.League belum bisa dihubungi.' };
  }
}

/**
 * aseanutdfc.com matches on `date` (YYYY-MM-DD, WIB) of one tournament (Shopee Cup by default), the form's teams first.
 * @returns {Promise<{results: object[]} | {error: string}>}
 */
export async function searchAseanDate(date, home, away, tournament = aseanTournament) {
  try {
    const read = await page(`https://aseanutdfc.com/${tournament}/matches`);
    if (!read.ok) return { error: `ASEAN United FC mengembalikan HTTP ${read.status}.` };
    return { results: matchesOn(parseAseanMatches(read.html, tournament), date, home, away) };
  } catch {
    return { error: 'ASEAN United FC belum bisa dihubungi.' };
  }
}
