import 'server-only';

import { milklifeBase } from '../../score/api/milklife.js';

/** Statistics of one MilkLife match. The `where[name][!]` filter is required: without it MilkLife answers 400. */
export function fetchMilklifeStats(id) {
  const query = new URLSearchParams({ 'where[match]': id, 'where[name][!]': 'substitute' });
  return fetch(`${milklifeBase}/match/statistik?${query}`, { cache: 'no-store', signal: AbortSignal.timeout(4500) });
}
