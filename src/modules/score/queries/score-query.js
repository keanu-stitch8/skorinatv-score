import 'server-only';

import { after } from 'next/server';
import { getDb } from '../../../db/client';
import { settleMsOf } from '../../config/lib/polling';
import { getActiveMatch } from '../../config/queries/config-query';
import { getPolling } from '../../config/queries/polling-query';
import { matchFinished, noMatchSnapshot, pollableKey, pollFixture, scoreSource, toSnapshot } from '../services/score-service';
import { createFileStore } from '../stores/file-store';
import { createPostgresStore } from '../stores/postgres-store';

const storesKey = Symbol.for('skorina-tv.score-stores');

function storeFor(matchId) {
  const stores = (globalThis[storesKey] ??= new Map());
  if (!stores.has(matchId)) {
    if (process.env.DATABASE_URL) {
      stores.set(matchId, createPostgresStore(getDb(), matchId));
    } else if (process.env.VERCEL) {
      throw new Error('DATABASE_URL wajib di Vercel. Filesystem Vercel tidak menyimpan skor.');
    } else {
      stores.set(matchId, createFileStore(matchId));
    }
  }
  return stores.get(matchId);
}

/**
 * Score of the active match. When a check of its score source is due, this request takes the poll lease
 * and runs the check after the response, so vMix and browsers never wait on the provider.
 */
export async function getScore() {
  const match = await getActiveMatch();
  if (!match) return noMatchSnapshot();

  const store = storeFor(match.id);
  const key = pollableKey(match);
  const polling = await getPolling();
  const claimed = key ? await store.claimPoll(key, Date.now(), { settleMs: settleMsOf(polling) }) : null;

  if (claimed) {
    after(async () => {
      try {
        await store.savePoll(await pollFixture(claimed, match, undefined, polling));
      } catch (error) {
        console.error('Gagal menyimpan hasil polling skor.', error);
      }
    });
  }

  return toSnapshot(claimed ?? await store.load(), match, store.storageError?.() ?? null, polling);
}

/**
 * Whether the match is over and, for a score source, when it was first read as over. A match that ended before that
 * time was recorded counts as long over (the epoch). An operator's FT has no time (null).
 * @returns {Promise<{finished: boolean, finishedAt: string | null}>}
 */
export async function matchFinish(match) {
  const state = await storeFor(match.id).load();
  const finished = matchFinished(state, match);
  const finishedAt = finished && scoreSource(match) ? state.finishedAt ?? new Date(0).toISOString() : null;
  return { finished, finishedAt };
}

export async function updateScore(action) {
  const match = await getActiveMatch();
  if (!match) return { error: 'Belum ada pertandingan aktif. Buat laga di menu Pertandingan.' };
  const store = storeFor(match.id);
  const result = await store.control(action, match);
  return result.error ? result : toSnapshot(result.state, match, store.storageError?.() ?? null, await getPolling());
}
