/**
 * @typedef {{home: number | null, away: number | null, status: string, minute: string | null, clockStart?: string | null, clockSeconds?: number | null}} Score
 *   `clockStart`: ISO time the match clock read 00:00 (break taken out), from MilkLife or BetsAPI.
 *   `clockSeconds`: where a stopped BetsAPI clock stands, in seconds.
 * @typedef {Score & {id: number | string, homeTeam: string | null, awayTeam: string | null, lineup?: boolean | null}} LiveFixture
 *   `lineup`: BetsAPI only, whether the line-ups are out (`has_lineup`).
 * @typedef {object} Quota
 * @property {number} limit Requests per quota window.
 * @property {number} remaining Requests left in the current window.
 * @property {'hour'} [period] BetsAPI only. SportAPI resets daily at 00:00 UTC.
 * @property {string | null} [resetAt] ISO time of the hourly reset.
 * @property {number | null} [monthLimit] Monthly cap, Free plan only.
 * @property {number | null} [monthRemaining]
 * @property {string | null} [monthResetAt] ISO time of the monthly reset.
 * @typedef {object} ScoreboardSnapshot
 * @property {string} instance
 * @property {number} revision
 * @property {'auto' | 'manual'} mode
 * @property {boolean} polling Operator switch. False means no provider requests.
 * @property {boolean} canAuto
 * @property {Score} score
 * @property {LiveFixture | null} live
 * @property {string | null} checkedAt
 * @property {Quota | null} quota Score provider quota, from the last response.
 * @property {'sportapi' | 'espn' | 'milklife' | 'asean' | 'betsapi' | null} source Score provider of the match, null when manual.
 * @property {number} interval Seconds between checks while live.
 * @property {string | null} error
 * @property {string | null} storageError
 * @property {ReturnType<typeof import('../../config/lib/match.js').publicMatch>} match Active match, null when none.
 */

export {};
