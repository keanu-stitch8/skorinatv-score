import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { applyControl, emptyState, pollLeaseMs, recheckDue } from '../services/score-service.js';

/**
 * Single-process store for the portable app on the vMix PC. State lives in memory,
 * and mode, manual score and the last feed are written to `.scoreboard/` for restarts.
 */
export function createFileStore(matchId, directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, `${matchId}.json`);
  let saved = {};
  try {
    saved = JSON.parse(readFileSync(path, 'utf8')) ?? {};
  } catch {
    // Belum ada state tersimpan.
  }

  const state = {
    ...emptyState(),
    instance: randomUUID(),
    polling: saved.polling !== false,
    mode: saved.mode === 'manual' ? 'manual' : 'auto',
    manual: saved.manual ?? emptyState().manual,
    live: saved.live ?? null,
    fixtureId: saved.live?.id ? String(saved.live.id) : null,
  };
  let storageError = null;

  function persist() {
    try {
      mkdirSync(directory, { recursive: true });
      writeFileSync(`${path}.tmp`, JSON.stringify({ mode: state.mode, manual: state.manual, polling: state.polling, live: state.live }));
      renameSync(`${path}.tmp`, path);
      storageError = null;
    } catch {
      storageError = 'Skor aktif, tetapi penyimpanan lokal gagal.';
    }
  }

  return {
    storageError: () => storageError,

    async load() {
      return { ...state };
    },

    async claimPoll(fixtureId, now = Date.now(), { settleMs } = {}) {
      if (!fixtureId || !state.polling) return null;
      const switched = state.fixtureId !== fixtureId;
      if (!switched && (!recheckDue(state, now, settleMs) || now < state.nextCheckAt)) return null;
      if (switched) Object.assign(state, { finished: false, finishedAt: null });
      state.fixtureId = fixtureId;
      state.nextCheckAt = now + pollLeaseMs;
      return { ...state };
    },

    async savePoll(poll) {
      const liveChanged = JSON.stringify(poll.live) !== JSON.stringify(state.live);
      Object.assign(state, poll);
      state.revision += 1;
      if (liveChanged) persist();
    },

    async control(action, match) {
      const result = applyControl(state, action, match);
      if (result.error) return result;
      if (result.changed) {
        state.mode = result.mode;
        state.manual = result.manual;
        state.polling = result.polling;
        state.revision += 1;
        persist();
      }
      return { state: { ...state } };
    },
  };
}
