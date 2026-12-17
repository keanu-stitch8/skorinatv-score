import 'server-only';

const cacheKey = Symbol.for('skorina-tv.betsapi');
const reuseMs = 4_000;

export function hasBetsToken() {
  return Boolean(process.env.BETSAPI_TOKEN?.trim());
}

/** BetsAPI reports the end of the current hourly window in Unix seconds. */
export function readBetsQuota(headers) {
  const count = (name) => {
    const value = headers.get(`x-ratelimit-${name}`);
    return /^\d+$/.test(value) ? Number(value) : null;
  };
  const limit = count('limit');
  const remaining = count('remaining');
  if (limit === null || remaining === null) return null;
  const reset = count('reset');
  const resetAt = reset === null ? null : new Date(reset * 1000).toJSON();
  return { limit, remaining, period: 'hour', resetAt };
}

function cache() {
  return (globalThis[cacheKey] ??= { events: new Map(), backoff: null });
}

/** Search, stats and score spend the same quota. Keep the retry deadline even when stats asks first. */
async function request(path, params, valid = Array.isArray) {
  const token = process.env.BETSAPI_TOKEN?.trim();
  if (!token) return { ok: false, error: 'Isi BETSAPI_TOKEN di environment server.' };
  const shared = cache();
  if (shared.backoff?.retryAt > Date.now()) return { ok: false, ...shared.backoff };

  const url = new URL(path, 'https://api.b365api.com');
  url.search = new URLSearchParams({ ...params, token });
  let response;
  try {
    // Keep the token-bearing URL out of Next's dev fetch metrics.
    response = await fetch(url, {
      cache: 'no-store', signal: AbortSignal.timeout(4500), redirect: 'error', next: { internal: true },
    });
  } catch {
    // A fetch exception can include the full URL with its token.
    return { ok: false, error: 'BetsAPI belum bisa dihubungi.' };
  }

  const { headers, status } = response;
  const quota = readBetsQuota(headers);
  const payload = await response.json().catch(() => null);
  if (status === 429 || headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(headers.get('x-ratelimit-reset')) * 1000;
    shared.backoff = {
      quota, retryAt: Number.isFinite(reset) && reset > Date.now() ? reset : Date.now() + 60_000,
      error: 'Kuota BetsAPI habis. Tunggu kuota direset atau pakai kontrol manual.',
    };
    return { ok: false, ...shared.backoff };
  }
  if (status === 401 || status === 403 || (payload?.success === 0 && /auth|token|api[_ ]?key/i.test(payload.error))) {
    shared.backoff = {
      quota, retryAt: Date.now() + 60_000,
      error: 'BetsAPI menolak token. Cek BETSAPI_TOKEN di environment server.',
    };
    return { ok: false, ...shared.backoff };
  }
  if (payload?.success === 0) {
    const detail = [payload.error, payload.error_detail].filter((text) => typeof text === 'string').join(' · ');
    const safe = detail.replace(/([?&]token=)[^&\s]+/gi, '$1[…]').replaceAll(token, '[…]').replaceAll(encodeURIComponent(token), '[…]');
    return { ok: false, quota, error: safe ? `BetsAPI: ${safe}` : 'Permintaan BetsAPI gagal.' };
  }
  if (!response.ok) return { ok: false, quota, error: `BetsAPI mengembalikan HTTP ${status}.` };
  if (payload?.success !== 1 || !valid(payload.results)) {
    return { ok: false, quota, error: 'Format respons BetsAPI tidak valid.' };
  }
  return { ok: true, quota, payload, receivedAt: Date.now() };
}

/** One football list for a UTC day, or the unpaged live list. */
export async function fetchBetsEvents(kind, day) {
  const params = { sport_id: '1', skip_esports: '1' };
  if (kind === 'inplay') {
    const live = await request('/v1/events/inplay', params);
    return live.ok ? { ok: true, events: live.payload.results } : live;
  }

  const fetchPage = (page) => request(`/v1/events/${kind}`, { ...params, day, page });
  const first = await fetchPage(1);
  if (!first.ok) return first;
  const total = Number(first.payload.pager?.total);
  const perPage = Number(first.payload.pager?.per_page);
  if (!Number.isInteger(total) || total < 0 || !Number.isInteger(perPage) || perPage <= 0) {
    return { ok: false, error: 'Format respons BetsAPI tidak valid.' };
  }
  const pages = Math.min(8, Math.ceil(total / perPage));
  if (pages <= 1) return { ok: true, events: first.payload.results };
  const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, i) => fetchPage(i + 2)));
  const failed = rest.find((page) => !page.ok);
  if (failed) return failed;
  return { ok: true, events: [first, ...rest].flatMap((page) => page.payload.results) };
}

async function loadEvent(id) {
  const result = await request('/v1/event/view', { event_id: id });
  if (!result.ok) return result;
  const event = result.payload.results[0];
  if (event?.id !== id) {
    return { ok: false, quota: result.quota, error: 'Respons BetsAPI tidak cocok dengan ID laga ini.' };
  }
  return { ok: true, quota: result.quota, event, receivedAt: result.receivedAt };
}

/** One in-flight read per event. The four seconds start on receipt so a slow request is still shared. */
export function fetchBetsEvent(id) {
  const { events } = cache();
  const now = Date.now();
  for (const [key, entry] of events) {
    if (entry.expiresAt <= now) events.delete(key);
  }
  if (hasBetsToken() && events.has(id)) return events.get(id).promise;

  const entry = { promise: loadEvent(id), expiresAt: Infinity };
  events.set(id, entry);
  const forget = () => { if (events.get(id) === entry) events.delete(id); };
  entry.promise.then((result) => {
    if (result.ok) entry.expiresAt = result.receivedAt + reuseMs;
    else forget();
  }, forget);
  return entry.promise;
}

/** `lineup` is `{home, away}` once the line-ups are out and an empty list before that. */
export async function fetchBetsLineup(id) {
  const result = await request('/v1/event/lineup', { event_id: id }, (results) => Boolean(results) && typeof results === 'object');
  return result.ok ? { ok: true, quota: result.quota, lineup: result.payload.results } : result;
}

/** League table of a BetsAPI league: `results.overall.tables`, one table per group. */
export async function fetchBetsTable(leagueId) {
  const valid = (results) => Boolean(results) && !Array.isArray(results) && typeof results === 'object';
  const result = await request('/v2/league/table', { league_id: leagueId }, valid);
  return result.ok ? { ok: true, quota: result.quota, results: result.payload.results } : result;
}
