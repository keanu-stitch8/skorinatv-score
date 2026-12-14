import { fetchBetsEvents, hasBetsToken } from '../../score/api/betsapi.js';

const cacheKey = Symbol.for('skorina-tv.search.betsapi');
const dayMs = 86_400_000;
const status = { 0: 'Belum mulai', 1: 'Live', 3: 'Selesai', 4: 'Ditunda', 5: 'Dibatalkan' };

function utcDay(start) {
  return new Date(start).toISOString().slice(0, 10).replaceAll('-', '');
}

async function load(date, now) {
  // Midnight in WIB is 17:00 on the previous UTC day. BetsAPI indexes whole UTC days.
  const start = Date.parse(`${date}T00:00:00+07:00`);
  const end = start + dayMs;
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const days = [midnight - dayMs, midnight];

  // Later lists overwrite earlier ones if a match starts or finishes during the search.
  const requests = [];
  for (const day of days) {
    if (now < day + dayMs) requests.push(fetchBetsEvents('upcoming', utcDay(day)));
  }
  if (start <= now && now < end) requests.push(fetchBetsEvents('inplay'));
  for (const day of days) {
    if (day <= now) requests.push(fetchBetsEvents('ended', utcDay(day)));
  }

  const lists = await Promise.all(requests);
  const matches = new Map();
  for (const list of lists) {
    if (!list.ok) return { error: list.error };
    for (const event of list.events) {
      const time = Number(event?.time) * 1000;
      if (!(start <= time && time < end)) continue;
      if (!/^\d+$/.test(event.id) || !event.home?.name || !event.away?.name) continue;
      const id = String(event.id);
      matches.set(id, {
        id,
        home: event.home.name,
        away: event.away.name,
        league: event.league?.name ?? '',
        kickoffUtc: new Date(time).toISOString(),
        status: status[event.time_status] ?? '',
      });
    }
  }
  const results = [...matches.values()].sort((a, b) => a.kickoffUtc.localeCompare(b.kickoffUtc));
  return { results };
}

/** Share concurrent searches and keep a complete WIB date for 60 seconds after receipt. */
export async function searchBetsapi(date) {
  if (!hasBetsToken()) return { error: 'Isi BETSAPI_TOKEN di environment server dulu.' };
  const cache = (globalThis[cacheKey] ??= new Map());
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (entry.expiresAt <= now) cache.delete(key);
  }
  if (cache.has(date)) return cache.get(date).promise;

  const entry = { promise: load(date, now), expiresAt: Infinity };
  cache.set(date, entry);
  try {
    const result = await entry.promise;
    if (!result.error) entry.expiresAt = Date.now() + 60_000;
    return result;
  } finally {
    if (entry.expiresAt === Infinity) cache.delete(date);
  }
}
