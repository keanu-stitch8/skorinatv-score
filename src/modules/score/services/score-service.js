import { idField, providerLabel, publicMatch } from '../../config/lib/match.js';
import { settleMsOf } from '../../config/lib/polling.js';
import { fetchEspnSummary } from '../../stats/api/espn.js';
import { fetchAseanPage } from '../api/asean.js';
import { fetchBetsEvent, hasBetsToken } from '../api/betsapi.js';
import { fetchMilklifeMatch } from '../api/milklife.js';
import { fetchFixture } from '../api/sportapi.js';
import { manualPeriods } from '../lib/periods.js';
import { mapAseanMatch } from '../mappers/asean-match.js';
import { parseAseanDetails, parseAseanScores } from '../mappers/asean-page.js';
import { mapBetsapiMatch } from '../mappers/betsapi-match.js';
import { mapEspnMatch } from '../mappers/espn-match.js';
import { mapFixture } from '../mappers/fixture.js';
import { mapMilklifeMatch } from '../mappers/milklife-match.js';

const terminalPeriods = ['FT', 'AET', 'PENS', 'Cancelled'];

/** Lease for one upstream check. Other instances skip the provider until it expires. */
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
    finishedAt: null,
    nextCheckAt: 0,
    error: null,
    quota: null,
  };
}

export function sportApiKey() {
  return process.env.SPORTAPI_KEY?.trim() || null;
}

/**
 * The provider the score is polled from, or null for a manual match.
 * @returns {{kind: 'sportapi' | 'espn' | 'milklife' | 'asean' | 'betsapi', id: string} | null}
 */
export function scoreSource(match) {
  const kind = match?.scoreSource;
  const id = kind && kind !== 'manual' ? match[idField[kind]] : null;
  return id ? { kind, id } : null;
}

/** Key the poll lease is held under (`fixture_id` column). Switching source or ID polls again at once. */
export function sourceKey(match) {
  const source = scoreSource(match);
  return source ? `${source.kind}:${source.id}` : null;
}

/**
 * Whether a finished fixture is still checked (every 30 seconds): until an hour after it was first read as over, the
 * same rule as stats and line-ups. Sources can report a final status by mistake (MilkLife sent "finished" before
 * kickoff on 2 Dec 2026) or correct a score after the whistle.
 */
export function recheckDue(state, now = Date.now(), settleMs = settleMsOf(null)) {
  return !state.finished || (Boolean(state.finishedAt) && now - Date.parse(state.finishedAt) < settleMs);
}

function missingCredential(kind) {
  if (kind === 'sportapi' && !sportApiKey()) return 'SPORTAPI_KEY';
  if (kind === 'betsapi' && !hasBetsToken()) return 'BETSAPI_TOKEN';
  return null;
}

/** A source that can poll now. */
export function pollableKey(match) {
  const source = scoreSource(match);
  if (!source || missingCredential(source.kind)) return null;
  return sourceKey(match);
}

/** Live data belongs to one fixture. After the match points at another fixture it is stale. */
function currentLive(state, match) {
  const id = scoreSource(match)?.id;
  return id && String(state.live?.id) === id ? state.live : null;
}

/**
 * The match is over: its score source reported a final result for the current fixture, or a match without a
 * score source was set to FT by the operator.
 */
export function matchFinished(state, match) {
  if (!scoreSource(match)) return state.manual?.status === 'FT';
  return Boolean(state.finished) && state.fixtureId === sourceKey(match);
}

/** A match without a score source is always manual, whatever the stored mode says. */
export function effectiveMode(state, match) {
  return scoreSource(match) ? state.mode : 'manual';
}

const intervalSettings = {
  sportapi: ['SPORTAPI_POLL_SECONDS', 6],
  espn: ['ESPN_POLL_SECONDS', 10],
  milklife: ['MILKLIFE_POLL_SECONDS', 5],
  asean: ['ASEAN_POLL_SECONDS', 5],
  betsapi: ['BETSAPI_POLL_SECONDS', 5],
};

/**
 * Seconds between checks while the match is live or at half-time: the global setting, else the source's own.
 * @param {import('../../config/lib/polling.js').Polling | null} [polling]
 */
function liveInterval(kind = 'sportapi', polling = null) {
  if (polling?.scoreSeconds) return polling.scoreSeconds;
  const [name, fallback] = intervalSettings[kind] ?? intervalSettings.sportapi;
  const seconds = Number(process.env[name] || fallback);
  return Number.isSafeInteger(seconds) && seconds > 0 ? seconds : fallback;
}

/** Live and HT at the live interval; before kickoff and after full-time at the "Jadwal" setting (30 seconds). */
function nextCheck(kind, status, polling) {
  const seconds = status === 'LIVE' || status === 'HT' ? liveInterval(kind, polling) : polling?.scheduledSeconds ?? 30;
  return Date.now() + seconds * 1000;
}

const knownScore = (live) => live.home !== null && live.away !== null;
const isFinished = (live) => live.status === 'Cancelled' || (terminalPeriods.includes(live.status) && knownScore(live));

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

// A source switch can leave the previous provider's quota in storage until the first poll completes.
function sourceQuota(quota, match) {
  if (!quota) return null;
  return match?.scoreSource === (quota.period === 'hour' ? 'betsapi' : 'sportapi') ? quota : null;
}

/**
 * Checks the match's score source once and returns the new feed fields. Mode and manual score are never
 * touched, so a store can save the result without overwriting an operator change made during the request.
 * `polling` is the global polling settings (null for the defaults).
 */
export async function pollFixture(state, match, key = sportApiKey(), polling = null) {
  const source = scoreSource(match);
  const poll = {
    live: currentLive(state, match),
    fixtureId: sourceKey(match),
    checkedAt: state.checkedAt,
    finished: state.finished,
    nextCheckAt: Date.now() + pollLeaseMs,
    error: state.error,
    quota: sourceQuota(state.quota, match),
  };

  if (!source) return { ...poll, error: null, finishedAt: null };
  const result = await pollers[source.kind](poll, source.id, key, polling);
  // The first read as over starts the hour; a read back to live clears it.
  const finishedAt = result.finished ? (state.finished && state.finishedAt) || new Date(Date.now()).toISOString() : null;
  return { ...result, finishedAt };
}

async function pollSportApi(poll, fixtureId, key, polling) {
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
      nextCheckAt: nextCheck('sportapi', live.status, polling),
    };
  } catch {
    return { ...poll, error: 'SportAPI belum bisa dihubungi. Skor terakhir tetap tampil.' };
  }
}

/** ESPN and MilkLife: no key and no quota, so only the HTTP status and the payload can fail. */
function keylessPoller(kind, label, request, map) {
  return async (poll, id, _key, polling) => {
    try {
      const response = await request(id);
      if (!response.ok) {
        return { ...poll, nextCheckAt: Date.now() + 30_000, error: `${label} mengembalikan HTTP ${response.status}.` };
      }
      const live = map(await response.json(), id, poll.live);
      if (!live) return { ...poll, error: `Respons ${label} tidak cocok dengan ID laga ini.` };
      return {
        ...poll,
        live,
        checkedAt: new Date().toISOString(),
        finished: isFinished(live),
        error: null,
        nextCheckAt: nextCheck(kind, live.status, polling),
      };
    } catch {
      return { ...poll, error: `${label} belum bisa dihubungi. Skor terakhir tetap tampil.` };
    }
  };
}

/** Five minutes: how long to stay away after aseanutdfc.com refuses a request (403 or 429). */
const aseanBackoffMs = 300_000;

/**
 * aseanutdfc.com: score, status and minute from the uncached `live/scores` JSON, team names from the details page
 * (read at most once a minute, see `fetchAseanPage`). A refused request is not retried for 5 minutes.
 */
async function pollAsean(poll, id, _key, polling) {
  try {
    const [scoresPage, detailsPage] = await Promise.all([
      fetchAseanPage(id, 'live/scores'),
      fetchAseanPage(id, 'details').catch(() => null),
    ]);
    if (!scoresPage.ok) {
      const refused = scoresPage.status === 403 || scoresPage.status === 429;
      return {
        ...poll,
        nextCheckAt: Date.now() + (refused ? aseanBackoffMs : 30_000),
        error: refused
          ? `ASEAN United FC menolak request (HTTP ${scoresPage.status}). Dicoba lagi 5 menit lagi; pakai skor manual.`
          : `ASEAN United FC mengembalikan HTTP ${scoresPage.status}.`,
      };
    }
    const details = detailsPage?.ok ? parseAseanDetails(detailsPage.html) : null;
    const live = mapAseanMatch(parseAseanScores(scoresPage.html), details, id, poll.live);
    if (!live) return { ...poll, error: 'Halaman ASEAN United FC tidak berisi skor laga ini.' };
    return {
      ...poll,
      live,
      checkedAt: new Date().toISOString(),
      finished: isFinished(live),
      error: null,
      nextCheckAt: nextCheck('asean', live.status, polling),
    };
  } catch {
    return { ...poll, error: 'ASEAN United FC belum bisa dihubungi. Skor terakhir tetap tampil.' };
  }
}

async function pollBetsapi(poll, id, _key, polling) {
  try {
    const result = await fetchBetsEvent(id);
    poll.quota = result.quota ?? poll.quota;
    if (!result.ok) return { ...poll, nextCheckAt: result.retryAt ?? poll.nextCheckAt, error: result.error };

    const live = mapBetsapiMatch(result.event, id, poll.live, result.receivedAt);
    return {
      ...poll,
      live,
      checkedAt: new Date(result.receivedAt).toISOString(),
      finished: isFinished(live),
      error: null,
      nextCheckAt: nextCheck('betsapi', live.status, polling),
    };
  } catch {
    return { ...poll, error: 'BetsAPI belum bisa dihubungi. Skor terakhir tetap tampil.' };
  }
}

const pollers = {
  betsapi: pollBetsapi,
  asean: pollAsean,
  sportapi: pollSportApi,
  espn: keylessPoller('espn', 'ESPN', fetchEspnSummary, mapEspnMatch),
  milklife: keylessPoller('milklife', 'MilkLife', fetchMilklifeMatch, mapMilklifeMatch),
};

function autoAvailable(state, match) {
  const live = currentLive(state, match);
  const source = scoreSource(match);
  return Boolean(source && !missingCredential(source.kind) && state.polling && !state.error && state.checkedAt &&
    live && (live.status === 'Scheduled' || live.status === 'Cancelled' ||
      (live.home !== null && live.away !== null)));
}

const blankScore = () => ({ home: null, away: null, status: 'Scheduled', minute: null });

function feedError(state, match) {
  const source = scoreSource(match);
  if (!source) return null;
  const missing = missingCredential(source.kind);
  if (missing) return `Isi ${missing} di environment server untuk mengaktifkan skor otomatis.`;
  return state.error;
}

/** @returns {import('../types/scoreboard.js').ScoreboardSnapshot} */
export function toSnapshot(state, match, storageError = null, polling = null) {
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
    // Polling is over: an hour has passed since the source first read the match as over.
    settled: Boolean(scoreSource(match)) && matchFinished(state, match) && !recheckDue(state, Date.now(), settleMsOf(polling)),
    quota: sourceQuota(state.quota, match),
    source: scoreSource(match)?.kind ?? null,
    interval: liveInterval(scoreSource(match)?.kind, polling),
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
    settled: false,
    quota: null,
    source: null,
    interval: liveInterval(),
    error: null,
    storageError: null,
    revision: 0,
    match: null,
  };
}

/**
 * Applies one operator action to the mode, manual score and polling switch.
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
    const source = scoreSource(match);
    if (!source) return { error: 'Laga ini tidak punya sumber skor otomatis.' };
    if (mode === 'auto') return unchanged;
    const label = providerLabel[source.kind];
    if (!state.polling) return { error: `Mulai polling ${label} dulu sebelum kembali ke otomatis.` };
    if (!autoAvailable(state, match)) return { error: `Tunggu sampai ${label} mengirim data laga yang valid.` };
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
    // A running clock (BetsAPI, MilkLife) keeps ticking in manual mode. A bare feed minute would freeze, so it goes.
    const clock = live?.status === 'LIVE' && live.clockStart ? { minute: live.minute ?? null, clockStart: live.clockStart } : null;
    manual = {
      home: live?.home ?? 0,
      away: live?.away ?? 0,
      status: manualPeriods.includes(live?.status) ? live.status : 'Scheduled',
      minute: clock?.minute ?? null,
      clockStart: clock?.clockStart ?? null,
    };
  }

  if (action.type === 'adjust') {
    manual[action.side] = Math.max(0, manual[action.side] + action.delta);
    if (action.delta > 0 && manual.status === 'Scheduled') manual.status = 'LIVE';
  } else if (action.type === 'period' && action.status !== manual.status) {
    // The clock belongs to the half it was taken from: a new status (HT, then LIVE for the second half) drops it.
    manual = { ...manual, status: action.status, minute: null, clockStart: null };
  }

  return { mode: 'manual', manual, polling: state.polling, changed: true };
}
