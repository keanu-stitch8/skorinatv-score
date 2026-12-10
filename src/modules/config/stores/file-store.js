import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seedMatch } from '../lib/match.js';

const publicFields = [
  'id', 'homeName', 'awayName', 'homeColor', 'awayColor', 'competition', 'kickoffAt',
  'sportapiFixtureId', 'sportapiLabel', 'espnEventId', 'espnLabel', 'milklifeMatchId', 'milklifeLabel',
  'aseanMatchId', 'aseanLabel',
  'scoreSource', 'statsSource', 'artworkUpdatedAt',
];

/** Configs written before sources existed get them the way migration 0005 backfills Postgres. */
function withSources(record) {
  return {
    ...record,
    scoreSource: record.scoreSource ?? (record.sportapiFixtureId ? 'sportapi' : 'manual'),
    statsSource: record.statsSource !== undefined ? record.statsSource : (record.espnEventId ? 'espn' : null),
  };
}

function view(record) {
  if (!record) return null;
  const full = withSources(record);
  return Object.fromEntries(publicFields.map((key) => [key, full[key] ?? null]));
}

/**
 * Config for the portable app on the vMix PC: `.scoreboard/config.json` plus one artwork file per match.
 * The first run seeds Persib vs FC Seoul and moves its old score file to the seed ID.
 */
export function createFileConfigStore(directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, 'config.json');
  const artworkDir = join(directory, 'artwork');

  function persist() {
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 2));
    renameSync(`${path}.tmp`, path);
  }

  let data = null;
  try {
    data = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    // No config yet.
  }

  if (!Array.isArray(data?.matches)) {
    const now = new Date().toISOString();
    data = {
      matches: [{ ...seedMatch, artworkUpdatedAt: null, artworkType: null, createdAt: now, updatedAt: now }],
      activeId: seedMatch.id,
    };
    const legacy = join(directory, '2026-11-25.json');
    const target = join(directory, `${seedMatch.id}.json`);
    if (existsSync(legacy) && !existsSync(target)) renameSync(legacy, target);
    persist();
  }

  const find = (id) => data.matches.find((match) => match.id === id);
  const artworkPath = (id) => join(artworkDir, id);

  return {
    async list() {
      return [...data.matches]
        .sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.createdAt.localeCompare(b.createdAt))
        .map(view);
    },

    async get(id) {
      return view(find(id));
    },

    async activeId() {
      return data.activeId ?? null;
    },

    async create(value) {
      const now = new Date().toISOString();
      const record = { ...value, id: randomUUID(), artworkUpdatedAt: null, artworkType: null, createdAt: now, updatedAt: now };
      data.matches.push(record);
      persist();
      return view(record);
    },

    async update(id, value) {
      const record = find(id);
      if (!record) return null;
      Object.assign(record, value, { updatedAt: new Date().toISOString() });
      persist();
      return view(record);
    },

    async remove(id) {
      if (!find(id)) return null;
      if (data.activeId === id) return { error: 'Pilih laga lain sebagai aktif dulu.' };
      data.matches = data.matches.filter((match) => match.id !== id);
      persist();
      rmSync(artworkPath(id), { force: true });
      rmSync(join(directory, `${id}.json`), { force: true });
      return { ok: true };
    },

    async setActive(id) {
      if (!find(id)) return null;
      data.activeId = id;
      persist();
      return { ok: true };
    },

    async artwork(id) {
      const record = find(id);
      if (!record?.artworkUpdatedAt) return null;
      try {
        return { content: new Uint8Array(readFileSync(artworkPath(id))), contentType: record.artworkType, updatedAt: record.artworkUpdatedAt };
      } catch {
        return null;
      }
    },

    async saveArtwork(id, art) {
      const record = find(id);
      if (!record) return null;
      mkdirSync(artworkDir, { recursive: true });
      writeFileSync(`${artworkPath(id)}.tmp`, art.content);
      renameSync(`${artworkPath(id)}.tmp`, artworkPath(id));
      record.artworkType = art.contentType;
      record.artworkUpdatedAt = new Date().toISOString();
      persist();
      return view(record);
    },

    async removeArtwork(id) {
      const record = find(id);
      if (!record) return null;
      rmSync(artworkPath(id), { force: true });
      record.artworkType = null;
      record.artworkUpdatedAt = null;
      persist();
      return view(record);
    },
  };
}
