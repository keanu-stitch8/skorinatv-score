/** How long a source is still read after full-time: official sites correct their numbers for a while after the match. */
export const settleMs = 60 * 60 * 1000;

/**
 * @typedef {{sourceKey: string, finishedAt: string, data: unknown, savedAt: string | null}} FinalRecord
 */

/**
 * What a stats or line-up read does with the match's final record, after reading its source.
 * - `clear`: the match is not over (a full-time read by mistake, or a match reused for another game): drop the record.
 * - `mark` (with `at`): the match is over and nothing is recorded for this source yet: note when it ended.
 * - `save`: an hour has passed since then: save this read for good.
 * The match ended at `finishedAt` (from the score source) when known, else when a read first saw it over.
 * @param {{record: FinalRecord | null, key: string, finished: boolean, finishedAt?: string | null, now?: number}} input
 * @returns {{clear?: boolean, mark?: boolean, save?: boolean, at?: string}}
 */
export function finalStep({ record, key, finished, finishedAt = null, now = Date.now() }) {
  const mine = record?.sourceKey === key ? record : null;
  if (mine?.savedAt) return {};
  if (!finished) return record ? { clear: true } : {};
  const times = [finishedAt, mine?.finishedAt].filter(Boolean).map(Date.parse);
  const since = times.length ? Math.min(...times) : now;
  return { ...(!mine && { mark: true }), ...(now - since >= settleMs && { save: true }), at: new Date(since).toISOString() };
}

/** The saved final of this source, or null. */
export const savedFinal = (record, key) => (record?.sourceKey === key && record.savedAt ? record : null);
