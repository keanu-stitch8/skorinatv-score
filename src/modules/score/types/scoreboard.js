/**
 * @typedef {{home: number | null, away: number | null, status: string, minute: string | null, clockStart?: string | null}} Score
 *   `clockStart`: ISO time the match clock read 00:00 (break taken out), only from MilkLife.
 * @typedef {Score & {id: number | string, homeTeam: string | null, awayTeam: string | null}} LiveFixture
 * @typedef {object} Quota
 * @property {number} limit Daily requests per API key.
 * @property {number} remaining Requests left today. Resets at 00:00 UTC.
 * @property {number | null} monthLimit Monthly cap, Free plan only.
 * @property {number | null} monthRemaining
 * @property {string | null} monthResetAt ISO time of the monthly reset.
 * @typedef {object} ScoreboardSnapshot
 * @property {string} instance
 * @property {number} revision
 * @property {'auto' | 'manual'} mode
 * @property {boolean} polling Operator switch. False means no provider requests.
 * @property {boolean} canAuto
 * @property {Score} score
 * @property {LiveFixture | null} live
 * @property {string | null} checkedAt
 * @property {Quota | null} quota SportAPI quota of the API key, from the last response.
 * @property {'sportapi' | 'espn' | 'milklife' | 'asean' | null} source Score provider of the match, null when manual.
 * @property {number} interval Seconds between checks while live.
 * @property {string | null} error
 * @property {string | null} storageError
 * @property {ReturnType<typeof import('../../config/lib/match.js').publicMatch>} match Active match, null when none.
 */

export {};
