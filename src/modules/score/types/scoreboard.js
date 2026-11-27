/**
 * @typedef {{home: number | null, away: number | null, status: string, minute: string | null}} Score
 * @typedef {Score & {id: number, homeTeam: string | null, awayTeam: string | null}} LiveFixture
 * @typedef {object} ScoreboardSnapshot
 * @property {string} instance
 * @property {number} revision
 * @property {'auto' | 'manual'} mode
 * @property {boolean} polling Operator switch. False means no SportAPI requests.
 * @property {boolean} canAuto
 * @property {Score} score
 * @property {LiveFixture | null} live
 * @property {string | null} checkedAt
 * @property {number | null} remaining SportAPI requests left today.
 * @property {number | null} quotaLimit SportAPI daily request limit.
 * @property {number} interval
 * @property {string | null} error
 * @property {string | null} storageError
 * @property {ReturnType<typeof import('../../config/lib/match.js').publicMatch>} match Active match, null when none.
 */

export {};
