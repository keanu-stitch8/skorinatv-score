import 'server-only';

import { aseanUrl } from '../mappers/asean-page.js';

const cacheKey = Symbol.for('skorina-tv.asean.pages');
/**
 * How long one read of a page is reused. The score poll reads `live/scores` every 5 seconds; the stats query reads
 * `stats` and `live/timeline` every 15 seconds (to stay gentle with the site) and shares `live/scores`. `details`
 * is cached 5 minutes by the site, so reading it more than once a minute only repeats the same page.
 */
const reuseMs = { 'live/scores': 4_000, 'live/timeline': 14_000, stats: 14_000, details: 60_000, lineups: 55_000 };
/**
 * Tabs read past the site's 5-minute Cloudflare cache. `stats` would otherwise be up to 5 minutes late (seen live
 * on 10 Dec 2026); `lineups` too, so a line-up shows within a minute of its release. `live/scores` and `live/timeline` are never cached (`no-store`) and `details` keeps the cache:
 * it is read once a minute for the team names.
 */
const fresh = { 'live/scores': false, 'live/timeline': false, stats: true, details: false, lineups: true };

async function load(url, accept) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4500), headers: { accept } });
  return { ok: response.ok, status: response.status, html: response.ok ? await response.text() : '' };
}

/**
 * One tab of an aseanutdfc.com match page, as `{ok, status, html}` (`html` is the JSON text for `live/scores`).
 * Concurrent callers share one request; a failed read is not reused, so the next call tries again.
 * @param {string} id `{tournament}/{match}`
 * @param {'stats' | 'details' | 'live/scores' | 'live/timeline' | 'lineups'} tab
 */
export function fetchAseanPage(id, tab) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const key = `${tab}:${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < reuseMs[tab]) return hit.page;

  const accept = tab === 'live/scores' ? 'application/json' : 'text/html';
  const page = load(aseanUrl(id, tab, fresh[tab] ? Date.now() : undefined), accept);
  cache.set(key, { at: Date.now(), page });
  const forget = () => { if (cache.get(key)?.page === page) cache.delete(key); };
  page.then((value) => { if (!value.ok) forget(); }, forget);
  return page;
}
