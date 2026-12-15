import 'server-only';

import { getDb } from '../../../db/client';
import { settleMsOf } from '../../config/lib/polling';
import { getPolling } from '../../config/queries/polling-query';
import { matchFinish } from '../../score/queries/score-query';
import { finalStep, savedFinal } from '../lib/final-step';
import { createFileFinalStore } from '../stores/file-store';
import { createPostgresFinalStore } from '../stores/postgres-store';

const storeKey = Symbol.for('skorina-tv.final-store');
const memoKey = Symbol.for('skorina-tv.finals');

function getFinalStore() {
  if (!globalThis[storeKey]) {
    if (process.env.DATABASE_URL) globalThis[storeKey] = createPostgresFinalStore(getDb());
    else if (process.env.VERCEL) throw new Error('DATABASE_URL wajib di Vercel.');
    else globalThis[storeKey] = createFileFinalStore();
  }
  return globalThis[storeKey];
}

const memo = () => (globalThis[memoKey] ??= new Map());
const memoId = (kind, matchId, key) => `${kind}:${matchId}:${key}`;

/** A final already seen by this instance: no store read. */
export const knownFinal = (kind, matchId, key) => memo().get(memoId(kind, matchId, key)) ?? null;

/** The saved final of this source, from memory or the store, or null. Once found it stays in memory. */
export async function loadFinal(kind, matchId, key) {
  const known = knownFinal(kind, matchId, key);
  if (known) return known;
  const record = savedFinal(await getFinalStore().get(matchId, kind).catch(() => null), key);
  if (record) memo().set(memoId(kind, matchId, key), record);
  return record;
}

/**
 * After a fresh read of a source: notes full-time, and an hour later saves `data` for good (when `canSave`; a failed
 * read waits for the next one). Never throws: a failed write only means the source is read again.
 */
export async function settleFinal(kind, match, key, data, { canSave = true } = {}) {
  try {
    const store = getFinalStore();
    const [record, end, polling] = await Promise.all([
      store.get(match.id, kind), matchFinish(match).catch(() => ({ finished: false })), getPolling(),
    ]);
    const step = finalStep({ record, key, ...end, settleMs: settleMsOf(polling) });
    if (step.clear) await store.clear(match.id, kind);
    if (step.mark) await store.mark(match.id, kind, key, new Date(step.at));
    if (step.save && canSave) {
      const at = new Date();
      await store.save(match.id, kind, key, data, at);
      memo().set(memoId(kind, match.id, key), { sourceKey: key, finishedAt: step.at, data, savedAt: at.toISOString() });
    }
  } catch (error) {
    console.error(`Gagal menyimpan ${kind} final.`, error);
  }
}
