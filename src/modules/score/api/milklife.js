import 'server-only';

/** MilkLife Soccer's public competition API. No key, no quota. Responses are `{status, code, data}`. */
export const milklifeBase = 'https://milklifesoccer.com/competition/api';
const options = () => ({ cache: 'no-store', signal: AbortSignal.timeout(4500) });

/** @param {{venue?: boolean}} [include] `venue` adds `lapangan` (the pitch) to the match. */
export function fetchMilklifeMatch(id, { venue = false } = {}) {
  const query = venue ? '?collect=lapangan' : '';
  return fetch(`${milklifeBase}/vpertandingan/${encodeURIComponent(id)}${query}`, options());
}
