import 'server-only';

import { toDonations, toTickerSettings } from '../lib/donations.js';

const donationsEndpoint = 'https://backend.saweria.co/widgets/recent';
const settingsEndpoint = 'https://backend.saweria.co/template/running_text';
const cacheKey = Symbol.for('skorina-tv.saweria-donations');
const refreshMs = 30_000;

export function createDonationsSource({ fetch, key, now = Date.now }) {
  let donations = [];
  let settings = { texts: [], noAmount: false };
  let nextRefresh = -Infinity;
  let pending;

  async function fetchJson(endpoint) {
    try {
      const url = new URL(endpoint);
      url.searchParams.set('stream_key', key);
      const response = await fetch(url, {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(5_000),
      });
      if (response.ok) return await response.json();
    } catch {
      // Keep the last good value. Fetch errors can contain the secret URL.
    }
  }

  async function refresh() {
    const [donationsBody, settingsBody] = await Promise.all([
      fetchJson(donationsEndpoint),
      fetchJson(settingsEndpoint),
    ]);
    if (Array.isArray(donationsBody?.data)) {
      donations = toDonations(donationsBody).filter((row) =>
        ![row.id, row.donator, row.currency, String(row.amount)].some((field) => field.includes(key)));
    }
    if (typeof settingsBody?.data?.text1 === 'string') {
      const { texts, noAmount } = toTickerSettings(settingsBody);
      settings = { texts: texts.filter((text) => !text.includes(key)), noAmount };
    }
    return { configured: true, donations, ...settings };
  }

  return async function getDonations() {
    if (!key) return { configured: false, donations: [], texts: [], noAmount: false };
    if (pending) return pending;
    const time = now();
    if (time < nextRefresh) return { configured: true, donations, ...settings };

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
  if (!key) return { configured: false, donations: [], texts: [], noAmount: false };
  if (globalThis[cacheKey]?.key !== key) {
    globalThis[cacheKey] = { key, read: createDonationsSource({ fetch: fetchFromSaweria, key }) };
  }
  return globalThis[cacheKey].read();
}
