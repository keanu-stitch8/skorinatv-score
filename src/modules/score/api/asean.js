import 'server-only';

import { aseanUrl } from '../mappers/asean-page.js';

const cacheKey = Symbol.for('skorina-tv.asean.pages');
/**
 * How long one read of a page is reused. The score poll and the stats query both read `stats` every 5 seconds,
 * so they share one request. `details` is cached 5 minutes by the site, so reading it more than once a minute
 * only repeats the same page.
 */
const reuseMs = { stats: 4_000, details: 60_000 };
/**
 * Tabs read past the site's 5-minute Cloudflare cache. `stats` carries the score, which would otherwise be up to
 * 5 minutes late (seen live on 10 Dec 2026). `details` keeps the cache: it is read once a minute for the status.
 */
const fresh = { stats: true, details: false };

async function load(url) {
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(4500), headers: { accept: 'text/html' } });
  return { ok: response.ok, status: response.status, html: response.ok ? await response.text() : '' };
}

/**
 * One tab of an aseanutdfc.com match page, as `{ok, status, html}`. Concurrent callers share one request;
 * a failed read is not reused, so the next call tries again.
 * @param {string} id `{tournament}/{match}`
 * @param {'stats' | 'details'} tab
 */
export function fetchAseanPage(id, tab) {
  const cache = (globalThis[cacheKey] ??= new Map());
  const key = `${tab}:${id}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < reuseMs[tab]) return hit.page;

  const page = load(aseanUrl(id, tab, fresh[tab] ? Date.now() : undefined));
  cache.set(key, { at: Date.now(), page });
  const forget = () => { if (cache.get(key)?.page === page) cache.delete(key); };
  page.then((value) => { if (!value.ok) forget(); }, forget);
  return page;
}
