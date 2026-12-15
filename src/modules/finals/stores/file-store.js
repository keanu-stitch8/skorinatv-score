import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Final stats and line-ups for the portable app on the vMix PC: `.scoreboard/finals.json`. */
export function createFileFinalStore(directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, 'finals.json');
  let data = {};
  try {
    data = JSON.parse(readFileSync(path, 'utf8')) ?? {};
  } catch {
    // Nothing saved yet.
  }
  function persist() {
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(data, null, 2));
    renameSync(`${path}.tmp`, path);
  }
  const id = (matchId, kind) => `${matchId}:${kind}`;
  return {
    async get(matchId, kind) {
      return data[id(matchId, kind)] ?? null;
    },
    async mark(matchId, kind, sourceKey, at = new Date()) {
      data[id(matchId, kind)] = { sourceKey, finishedAt: at.toISOString(), data: null, savedAt: null };
      persist();
    },
    async save(matchId, kind, sourceKey, value, at = new Date()) {
      const record = data[id(matchId, kind)];
      if (record?.sourceKey !== sourceKey) return;
      data[id(matchId, kind)] = { ...record, data: value, savedAt: at.toISOString() };
      persist();
    },
    async clear(matchId, kind) {
      if (!data[id(matchId, kind)]) return;
      delete data[id(matchId, kind)];
      persist();
    },
  };
}
