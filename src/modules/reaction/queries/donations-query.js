import 'server-only';

import { toDonations } from '../lib/donations.js';

const endpoint = 'https://backend.saweria.co/widgets/recent';
const cacheKey = Symbol.for('skorina-tv.saweria-donations');
const refreshMs = 30_000;

export function createDonationsSource({ fetch, key, now = Date.now }) {
  let donations = [];
  let nextRefresh = -Infinity;
  let pending;

  async function refresh() {
    try {
      const url = new URL(endpoint);
      url.searchParams.set('stream_key', key);
      const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) {
        const body = await response.json();
        if (Array.isArray(body?.data)) {
          donations = toDonations(body).filter((row) =>
            ![row.id, row.donator, row.currency, String(row.amount)].some((field) => field.includes(key)));
        }
      }
    } catch {
      // Keep the last good list. Fetch errors can contain the secret URL.
    }
    return { configured: true, donations };
  }

  return async function getDonations() {
    if (!key) return { configured: false, donations: [] };
    if (pending) return pending;
    const time = now();
    if (time < nextRefresh) return { configured: true, donations };

    nextRefresh = time + refreshMs;
    pending = refresh().finally(() => { pending = undefined; });
    return pending;
  };
}

function fetchFromSaweria(url, options) {
  const fetch = globalThis.fetch;
  // Next 16 attaches the full request URL to fetch traces and development metrics.
  // Its original fetch skips those, and the signal opts out of Next's request deduplication.
  return (fetch._nextOriginalFetch ?? fetch)(url, options);
}

export async function getDonations() {
  const key = process.env.SAWERIA_STREAM_KEY?.trim();
  if (!key) return { configured: false, donations: [] };
  if (globalThis[cacheKey]?.key !== key) {
    globalThis[cacheKey] = { key, read: createDonationsSource({ fetch: fetchFromSaweria, key }) };
  }
  return globalThis[cacheKey].read();
}
