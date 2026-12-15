import 'server-only';

import { parsePolling, resolvePolling } from '../lib/polling';
import { getConfigStore } from './config-query';

const cacheKey = Symbol.for('skorina-tv.polling');
/** Every score, stats and line-up request reads the settings; other instances see a change within this time. */
const cacheMs = 5000;

/**
 * The global polling settings, with defaults. Cached for 5 seconds per instance; a failed read uses the defaults.
 * @returns {Promise<import('../lib/polling.js').Polling>}
 */
export async function getPolling() {
  const cached = globalThis[cacheKey];
  if (cached && Date.now() - cached.at < cacheMs) return cached.value;
  const value = getConfigStore().setting('polling').then(resolvePolling, () => resolvePolling(null));
  globalThis[cacheKey] = { at: Date.now(), value };
  return value;
}

/** @returns {Promise<{polling: import('../lib/polling.js').Polling} | {errors: Record<string, string>}>} */
export async function savePolling(input) {
  const parsed = parsePolling(input);
  if (parsed.errors) return parsed;
  await getConfigStore().saveSetting('polling', parsed.value);
  delete globalThis[cacheKey];
  return { polling: parsed.value };
}
