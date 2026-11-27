import { publicMatch } from '../../config/lib/match.js';
import { fetchFixture } from '../api/sportapi.js';
import { manualPeriods } from '../lib/periods.js';
import { mapFixture } from '../mappers/fixture.js';

const terminalPeriods = ['FT', 'AET', 'PENS', 'Cancelled'];

/** Lease for one upstream check. Other instances skip SportAPI until it expires. */
export const pollLeaseMs = 30_000;

export function emptyState() {
  return {
    instance: null,
    revision: 0,
    polling: true,
    mode: 'auto',
    manual: { home: 0, away: 0, status: 'Scheduled', minute: null },
    live: null,
    fixtureId: null,
    checkedAt: null,
    finished: false,
    nextCheckAt: 0,
    error: null,
    quota: null,
  };
}

export function sportApiKey() {
  return process.env.SPORTAPI_KEY?.trim() || null;
}

function fixtureOf(match) {
  return match?.sportapiFixtureId || null;
}

/** Live data belongs to one fixture. After the match points at another fixture it is stale. */
function currentLive(state, match) {
  const id = fixtureOf(match);
  return id && String(state.live?.id) === id ? state.live : null;
}

/** A match without a SportAPI fixture is always manual, whatever the stored mode says. */
export function effectiveMode(state, match) {
  return fixtureOf(match) ? state.mode : 'manual';
}

function liveInterval() {
  const seconds = Number(process.env.SPORTAPI_POLL_SECONDS || 6);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 6;
}

function headerCount(headers, name) {
  const value = headers.get(name);
  return value !== null && /^\d+$/.test(value) ? Number(value) : null;
}

/**
 * SportAPI quota from the rate-limit headers. The daily quota is per API key and resets at 00:00 UTC. Only the
 * Free plan sends the monthly `x-ratelimit-month-*` headers. Without daily headers the last quota is kept.
 * @returns {import('../types/scoreboard.js').Quota | null}
 */
export function readQuota(headers, previous) {
  const limit = headerCount(headers, 'x-ratelimit-limit');
  const remaining = headerCount(headers, 'x-ratelimit-remaining');
  if (limit === null || remaining === null) return previous;

  const monthReset = headerCount(headers, 'x-ratelimit-month-reset');
  return {
    limit,
    remaining,
    monthLimit: headerCount(headers, 'x-ratelimit-month-limit'),
    monthRemaining: headerCount(headers, 'x-ratelimit-month-remaining'),
    monthResetAt: monthReset === null ? null : new Date(monthReset * 1000).toISOString(),
  };
}

function retryTime(response) {
  const retryAfter = response.headers.get('retry-after');
  const seconds = Number(retryAfter);
  const time = retryAfter && Number.isFinite(seconds)
    ? Date.now() + seconds * 1000
    : Date.parse(retryAfter ?? '');

  return Math.max(Date.now() + 30_000, time || Date.now() + 60_000);
}

/**
 * Checks the match's SportAPI fixture once and returns the new feed fields. Mode and manual score are never
 * touched, so a store can save the result without overwriting an operator change made during the request.
 */
export async function pollFixture(state, match, key = sportApiKey()) {
  const fixtureId = fixtureOf(match);
  const poll = {
    live: currentLive(state, match),
    fixtureId,
    checkedAt: state.checkedAt,
    finished: state.finished,
    nextCheckAt: Date.now() + pollLeaseMs,
    error: state.error,
    quota: state.quota,
  };

  if (!fixtureId) return { ...poll, error: null };

  try {
    const response = await fetchFixture(fixtureId, key);

    poll.quota = readQuota(response.headers, poll.quota);

    if (response.status === 429) {
      return { ...poll, nextCheckAt: retryTime(response), error: 'Kuota SportAPI habis. Pakai kontrol manual sementara.' };
    }

    if (response.status === 401 || response.status === 403) {
      return { ...poll, nextCheckAt: Date.now() + 60_000, error: 'SportAPI menolak API key. Cek SPORTAPI_KEY di environment server.' };
    }

    if (!response.ok) {
      return { ...poll, error: `SportAPI mengembalikan HTTP ${response.status}.` };
    }

    const payload = await response.json();
    const fixture = payload?.success === true ? payload.fixture : null;
    if (!fixture || String(fixture.id) !== fixtureId) {
      return { ...poll, error: 'Respons SportAPI tidak cocok dengan fixture ID laga ini.' };
    }

    const live = mapFixture(fixture, poll.live);
    if (!live) return { ...poll, error: 'SportAPI mengirim fixture yang tidak valid.' };

    return {
      ...poll,
      live,
      checkedAt: new Date().toISOString(),
      finished: live.status === 'Cancelled' || (terminalPeriods.includes(live.status) &&
        Number.isSafeInteger(fixture.home_score) && fixture.home_score >= 0 &&
        Number.isSafeInteger(fixture.away_score) && fixture.away_score >= 0),
      error: null,
      nextCheckAt: Date.now() + (live.status === 'LIVE' ? liveInterval() : 30) * 1000,
    };
  } catch {
    return { ...poll, error: 'SportAPI belum bisa dihubungi. Skor terakhir tetap tampil.' };
  }
}

function autoAvailable(state, match) {
  const live = currentLive(state, match);
  return Boolean(fixtureOf(match) && sportApiKey() && state.polling && !state.error && state.checkedAt &&
    live && (live.status === 'Scheduled' || live.status === 'Cancelled' ||
      (live.home !== null && live.away !== null)));
}

const blankScore = () => ({ home: null, away: null, status: 'Scheduled', minute: null });

function feedError(state, match) {
  if (!fixtureOf(match)) return null;
  return sportApiKey() ? state.error : 'Isi SPORTAPI_KEY di environment server untuk mengaktifkan skor otomatis.';
}

/** @returns {import('../types/scoreboard.js').ScoreboardSnapshot} */
export function toSnapshot(state, match, storageError = null) {
  const live = currentLive(state, match);
  const mode = effectiveMode(state, match);
  return {
    instance: state.instance,
    mode,
    polling: state.polling,
    canAuto: autoAvailable(state, match),
    score: (mode === 'manual' ? state.manual : live) ?? blankScore(),
    live,
    checkedAt: state.checkedAt,
    quota: state.quota,
    interval: liveInterval(),
    error: feedError(state, match),
    storageError,
    revision: state.revision,
    match: publicMatch(match),
  };
}

/** Snapshot while no match is active. Outputs render an empty screen. */
export function noMatchSnapshot() {
  return {
    instance: null,
    mode: 'manual',
    polling: false,
    canAuto: false,
    score: blankScore(),
    live: null,
    checkedAt: null,
    quota: null,
    interval: liveInterval(),
    error: null,
    storageError: null,
    revision: 0,
    match: null,
  };
}

/**
 * Applies one operator action to the mode, manual score and SportAPI polling switch.
 * @returns {{mode: string, manual: object, polling: boolean, changed: boolean} | {error: string}}
 */
export function applyControl(state, action, match) {
  const mode = effectiveMode(state, match);
  const unchanged = { mode: state.mode, manual: state.manual, polling: state.polling, changed: false };

  if (action?.type === 'polling') {
    if (typeof action.enabled !== 'boolean') return { error: 'Status polling tidak valid.' };
    if (action.enabled === state.polling) return unchanged;
    // Kembali ke manual saat polling dihentikan, agar skor di layar tidak membeku di data feed lama.
    if (!action.enabled && mode === 'auto') {
      return { ...applyControl(state, { type: 'hold' }, match), polling: false };
    }
    return { ...unchanged, polling: action.enabled, changed: true };
  }

  if (action?.type === 'auto') {
    if (!fixtureOf(match)) return { error: 'Laga ini tidak terhubung ke SportAPI.' };
    if (mode === 'auto') return unchanged;
    if (!state.polling) return { error: 'Mulai polling SportAPI dulu sebelum kembali ke otomatis.' };
    if (!autoAvailable(state, match)) return { error: 'Tunggu sampai SportAPI mengirim data laga yang valid.' };
    return { ...unchanged, mode: 'auto', changed: true };
  }

  if (action?.type !== 'hold' && action?.type !== 'adjust' && action?.type !== 'period') {
    return { error: 'Aksi tidak dikenal.' };
  }

  if (action.type === 'adjust' &&
    (!['home', 'away'].includes(action.side) || ![-1, 1].includes(action.delta))) {
    return { error: 'Perubahan skor tidak valid.' };
  }

  if (action.type === 'period' && !manualPeriods.includes(action.status)) {
    return { error: 'Status pertandingan tidak valid.' };
  }

  let manual = { ...state.manual };
  if (mode === 'auto') {
    const live = currentLive(state, match);
    manual = {
      home: live?.home ?? 0,
      away: live?.away ?? 0,
      status: manualPeriods.includes(live?.status) ? live.status : 'Scheduled',
      minute: null,
    };
  }

  if (action.type === 'adjust') {
    manual[action.side] = Math.max(0, manual[action.side] + action.delta);
    if (action.delta > 0 && manual.status === 'Scheduled') manual.status = 'LIVE';
  } else if (action.type === 'period') {
    manual.status = action.status;
  }

  return { mode: 'manual', manual, polling: state.polling, changed: true };
}
