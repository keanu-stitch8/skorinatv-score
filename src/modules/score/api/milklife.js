import 'server-only';

/** MilkLife Soccer's public competition API. No key, no quota. Responses are `{status, code, data}`. */
export const milklifeBase = 'https://milklifesoccer.com/competition/api';
const options = () => ({ cache: 'no-store', signal: AbortSignal.timeout(4500) });

/** @param {{venue?: boolean}} [include] `venue` adds `lapangan` (the pitch) to the match. */
export function fetchMilklifeMatch(id, { venue = false } = {}) {
  const query = venue ? '?collect=lapangan' : '';
  return fetch(`${milklifeBase}/vpertandingan/${encodeURIComponent(id)}${query}`, options());
}

/** Line-ups of one match, the call the match page on milklifesoccer.com makes: one row per player with the player record. */
export function fetchMilklifeLineup(id) {
  const query = new URLSearchParams({ collect: 'playerID', matchID: id, limit: '100' });
  return fetch(`${milklifeBase}/dspmatch?${query}`, options());
}
