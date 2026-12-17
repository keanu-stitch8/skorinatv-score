import 'server-only';

import { aseanBase, aseanUrl } from '../mappers/asean-page.js';

const cacheKey = Symbol.for('skorina-tv.asean.pages');
/**
 * How long one read of a page is reused. The score poll reads `details` (score, status, minute) and the stats query
 * reads `stats`, each at most every 15 seconds to stay gentle with the site. The live tab (`.../live/...`) is disallowed
 * by the site's robots.txt and not read.
 */
const reuseMs = { stats: 14_000, details: 14_000, lineups: 55_000 };
/**
 * Every tab is read past the site's 5-minute Cloudflare cache: `stats` would otherwise be up to 5 minutes late (seen
 * live on 10 Dec 2026), `details` too, and `lineups` shows within a minute of its release.
 */
const fresh = { stats: true, details: true, lineups: true };

async function load(url, accept) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4500), headers: { accept } });
  return { ok: response.ok, status: response.status, html: response.ok ? await response.text() : '' };
}

/**
 * One tab of an aseanutdfc.com match page, as `{ok, status, html}`.
 * Concurrent callers share one request; a failed read is not reused, so the next call tries again.
 * @param {string} id `{tournament}/{match}`
 * @param {'stats' | 'details' | 'lineups'} tab
 */
export function fetchAseanPage(id, tab) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const key = `${tab}:${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < reuseMs[tab]) return hit.page;

  const page = load(aseanUrl(id, tab, fresh[tab] ? Date.now() : undefined), 'text/html');
  cache.set(key, { at: Date.now(), page });
  const forget = () => { if (cache.get(key)?.page === page) cache.delete(key); };
  page.then((value) => { if (!value.ok) forget(); }, forget);
  return page;
}

/**
 * The standings page of one aseanutdfc.com tournament (`asean-club-championship`) as `{ok, status, html}`, past the
 * site's Cloudflare cache like the match tabs. The standings query reuses a read for a minute.
 */
export async function fetchAseanStandings(tournament) {
  return load(`${aseanBase}/${encodeURIComponent(tournament)}/standings?_=${Date.now()}`, 'text/html')
    .catch(() => ({ ok: false, status: 0, html: '' }));
}
