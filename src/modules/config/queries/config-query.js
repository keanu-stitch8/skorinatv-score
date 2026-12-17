import 'server-only';

import { getDb } from '../../../db/client';
import { logoSides } from '../lib/artwork';
import * as service from '../services/config-service';
import { createFileConfigStore } from '../stores/file-store';
import { createPostgresConfigStore } from '../stores/postgres-store';

// The running dev server may still hold a store from before reaction artwork existed.
const storeKey = Symbol.for('skorina-tv.config-store.v5');
const activeKey = Symbol.for('skorina-tv.active-match');
/** Every score poll reads the active match. Other instances see a switch within this time. */
const activeCacheMs = 2000;

export function getConfigStore() {
  if (!globalThis[storeKey]) {
    if (process.env.DATABASE_URL) {
      globalThis[storeKey] = createPostgresConfigStore(getDb());
    } else if (process.env.VERCEL) {
      throw new Error('DATABASE_URL wajib di Vercel. Filesystem Vercel tidak menyimpan konfigurasi.');
    } else {
      globalThis[storeKey] = createFileConfigStore();
    }
  }
  return globalThis[storeKey];
}

function forgetActive() {
  delete globalThis[activeKey];
}

/** The active match record, or null. Cached for 2 seconds per instance. */
export async function getActiveMatch() {
  const cached = globalThis[activeKey];
  if (cached && Date.now() - cached.at < activeCacheMs) return cached.match;
  const store = getConfigStore();
  const id = await store.activeId();
  const match = id ? await store.get(id) : null;
  globalThis[activeKey] = { at: Date.now(), match };
  return match;
}

/** One stored match by ID, or null. */
export async function getMatch(id) {
  return getConfigStore().get(id);
}

export async function listMatches() {
  const store = getConfigStore();
  const [matches, activeId] = await Promise.all([store.list(), store.activeId()]);
  return { matches, activeId };
}

async function changing(work) {
  try {
    return await work;
  } finally {
    forgetActive();
  }
}

export const createMatch = (input) => changing(service.createMatch(getConfigStore(), input));
export const updateMatch = (id, input) => changing(service.updateMatch(getConfigStore(), id, input));
export const duplicateMatch = (id) => changing(service.duplicateMatch(getConfigStore(), id));
export const duplicateWith = (id, input, copy) => changing(service.duplicateWith(getConfigStore(), id, input, copy));
export const deleteMatch = (id) => changing(getConfigStore().remove(id));
export const setActiveMatch = (id) => changing(getConfigStore().setActive(id));
/** `kind` is stats (/stats), score (/score) or lineup (/lineup). */
export const saveArtwork = (id, bytes, kind = 'stats') => changing(service.saveArtwork(getConfigStore(), id, bytes, kind));
export const removeArtwork = (id, kind = 'stats') => changing(getConfigStore().removeArtwork(id, kind));
export const getArtwork = (id, kind = 'stats') => getConfigStore().artwork(id, kind);
export const saveHosts = (id, hosts) => changing(service.saveHosts(getConfigStore(), id, hosts));
export const saveLogo = (id, side, bytes) => changing(service.saveLogo(getConfigStore(), id, side, bytes));
export const removeLogo = async (id, side) => (logoSides.includes(side) ? changing(getConfigStore().removeLogo(id, side)) : null);
export const getLogo = async (id, side) => (logoSides.includes(side) ? getConfigStore().logo(id, side) : null);
export const saveSaweria = (bytes) => service.saveSaweria(getConfigStore(), bytes);
export const removeSaweria = () => service.removeSaweria(getConfigStore());
export const getSaweria = () => service.getSaweria(getConfigStore());
export const saweriaInfo = () => service.saweriaInfo(getConfigStore());
export const saveReactionArtwork = (matchId, slot, bytes) => changing(service.saveReactionArtwork(getConfigStore(), matchId, slot, bytes));
export const removeReactionArtwork = (matchId, slot) => changing(service.removeReactionArtwork(getConfigStore(), matchId, slot));
export const reactionArtworkInfo = (matchId) => service.reactionArtworkInfo(getConfigStore(), matchId);
export const pickReactionArtwork = (match) => service.pickReactionArtwork(getConfigStore(), match);
export const reactionArtworkImage = (matchId, slot) => service.reactionArtworkImage(getConfigStore(), matchId, slot);
