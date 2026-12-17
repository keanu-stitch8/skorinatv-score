import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defaultStandingsSource, seedMatch } from '../lib/match.js';
import { addedHosts, hostRoster } from '../lib/hosts.js';

const publicFields = [
  'id', 'homeName', 'awayName', 'homeColor', 'awayColor', 'competition', 'kickoffAt',
  'sportapiFixtureId', 'sportapiLabel', 'espnEventId', 'espnLabel', 'milklifeMatchId', 'milklifeLabel',
  'aseanMatchId', 'aseanLabel', 'betsapiEventId', 'betsapiLabel', 'ileagueMatchId', 'ileagueLabel',
  'scoreSource', 'statsSource', 'lineupSource', 'standingsSource', 'hosts', 'artworkUpdatedAt', 'scoreArtworkUpdatedAt', 'lineupArtworkUpdatedAt',
  'homeLogoUpdatedAt', 'awayLogoUpdatedAt',
];
const logoFields = { homeLogoType: null, homeLogoUpdatedAt: null, awayLogoType: null, awayLogoUpdatedAt: null };
/** Record fields of each artwork: the /stats one keeps its original names. */
const artworkFields = {
  stats: { type: 'artworkType', updatedAt: 'artworkUpdatedAt', suffix: '' },
  score: { type: 'scoreArtworkType', updatedAt: 'scoreArtworkUpdatedAt', suffix: '-score' },
  lineup: { type: 'lineupArtworkType', updatedAt: 'lineupArtworkUpdatedAt', suffix: '-lineup' },
  'reaction-3': { type: 'reaction3ArtworkType', updatedAt: 'reaction3ArtworkUpdatedAt', meta: 'reaction3ArtworkMeta', suffix: '-reaction-3' },
  'reaction-4': { type: 'reaction4ArtworkType', updatedAt: 'reaction4ArtworkUpdatedAt', meta: 'reaction4ArtworkMeta', suffix: '-reaction-4' },
};

function artworkMetadata(record, field) {
  if (!record?.[field.updatedAt]) return null;
  return { updatedAt: record[field.updatedAt], meta: field.meta ? record[field.meta] ?? null : null };
}

/** Configs written before sources (or hosts) existed get them the way migrations 0005, 0007, 0012 and 0017 backfill Postgres. */
function withSources(record) {
  const statsSource = record.statsSource !== undefined ? record.statsSource : (record.espnEventId ? 'espn' : null);
  return {
    ...record,
    hosts: record.hosts ?? [],
    scoreSource: record.scoreSource ?? (record.sportapiFixtureId ? 'sportapi' : 'manual'),
    statsSource,
    lineupSource: record.lineupSource !== undefined ? record.lineupSource : (record.betsapiEventId ? 'betsapi' : null),
    standingsSource: record.standingsSource !== undefined ? record.standingsSource : defaultStandingsSource({ ...record, statsSource }),
  };
}

function view(record) {
  if (!record) return null;
  const full = withSources(record);
  return Object.fromEntries(publicFields.map((key) => [key, full[key] ?? null]));
}

/**
 * Config for the portable app on the vMix PC: `.scoreboard/config.json` plus one artwork file per match
 * and one logo file per match and side. Channel-wide images live in `images/`.
 * The first run seeds Persib vs FC Seoul and moves its old score file to the seed ID.
 */
export function createFileConfigStore(directory = join(process.cwd(), '.scoreboard')) {
  const path = join(directory, 'config.json');
  const artworkDir = join(directory, 'artwork');
  const logoDir = join(directory, 'logos');
  const imageDir = join(directory, 'images');

  function persist(next = data) {
    mkdirSync(directory, { recursive: true });
    writeFileSync(`${path}.tmp`, JSON.stringify(next, null, 2));
    renameSync(`${path}.tmp`, path);
    data = next;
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

  // Seed once in memory. The next normal write persists the profiles alongside the matches.
  if (!data.hosts) {
    const ordered = [...data.matches].sort((a, b) => a.kickoffAt.localeCompare(b.kickoffAt) || a.createdAt.localeCompare(b.createdAt));
    data.hosts = hostRoster(ordered).map((host) => ({ ...host, id: `legacy-${host.ig.toLowerCase()}` }));
  }
  const find = (id) => data.matches.find((match) => match.id === id);
  const artworkPath = (id, kind = 'stats') => join(artworkDir, `${id}${artworkFields[kind].suffix}`);
  const logoPath = (id, side) => join(logoDir, `${id}-${side}`);

  function imagePath(key) {
    if (!/^[\w-]+$/.test(key)) throw new Error('Invalid site image key');
    return join(imageDir, key);
  }

  function imageMetadata(key) {
    return Object.hasOwn(data.images ?? {}, key) ? data.images[key] : null;
  }

  function writeImage(file, content) {
    writeFileSync(`${file}.tmp`, content);
    renameSync(`${file}.tmp`, file);
  }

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
      const record = {
        ...value, hosts: value.hosts ?? [], id: randomUUID(), artworkUpdatedAt: null, artworkType: null, scoreArtworkUpdatedAt: null, scoreArtworkType: null, ...logoFields,
        createdAt: now, updatedAt: now,
      };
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
      for (const kind of Object.keys(artworkFields)) rmSync(artworkPath(id, kind), { force: true });
      rmSync(logoPath(id, 'home'), { force: true });
      rmSync(logoPath(id, 'away'), { force: true });
      rmSync(join(directory, `${id}.json`), { force: true });
      return { ok: true };
    },

    async setActive(id) {
      if (!find(id)) return null;
      data.activeId = id;
      persist();
      return { ok: true };
    },

    async artworkInfo(id, kind = 'stats') {
      return artworkMetadata(find(id), artworkFields[kind]);
    },

    async artwork(id, kind = 'stats') {
      const field = artworkFields[kind];
      const record = find(id);
      const info = artworkMetadata(record, field);
      if (!info) return null;
      try {
        return { content: new Uint8Array(readFileSync(artworkPath(id, kind))), contentType: record[field.type], ...info };
      } catch {
        return null;
      }
    },

    async saveArtwork(id, art, kind = 'stats') {
      const field = artworkFields[kind];
      const record = find(id);
      if (!record) return null;
      mkdirSync(artworkDir, { recursive: true });
      writeImage(artworkPath(id, kind), art.content);
      record[field.type] = art.contentType;
      if (field.meta) record[field.meta] = art.meta ?? null;
      record[field.updatedAt] = new Date().toISOString();
      persist();
      return view(record);
    },

    async removeArtwork(id, kind = 'stats') {
      const field = artworkFields[kind];
      const record = find(id);
      if (!record) return null;
      rmSync(artworkPath(id, kind), { force: true });
      record[field.type] = null;
      if (field.meta) record[field.meta] = null;
      record[field.updatedAt] = null;
      persist();
      return view(record);
    },

    async saveHosts(id, hosts) {
      const record = find(id);
      if (!record) return null;
      const additions = addedHosts([...data.hosts, ...(record.hosts ?? [])], hosts);
      const updated = { ...record, hosts, updatedAt: new Date().toISOString() };
      persist({
        ...data,
        matches: data.matches.map((match) => match === record ? updated : match),
        hosts: [...data.hosts, ...additions.map((host) => ({ ...host, id: randomUUID() }))],
      });
      return view(updated);
    },

    async listHosts() {
      return data.hosts;
    },

    async saveHost(id, value) {
      if (id !== null && !data.hosts.some((host) => host.id === id)) return null;
      if (data.hosts.some((host) => host.id !== id && host.ig.toLowerCase() === value.ig.toLowerCase())) return { conflict: true };
      const profile = { ...value, id: id ?? randomUUID() };
      const hosts = id ? data.hosts.map((host) => host.id === id ? profile : host) : [...data.hosts, profile];
      persist({ ...data, hosts });
      return profile;
    },

    async removeHost(id) {
      const hosts = data.hosts.filter((host) => host.id !== id);
      if (hosts.length === data.hosts.length) return null;
      persist({ ...data, hosts });
      return { ok: true };
    },

    async logo(id, side) {
      const record = find(id);
      if (!record?.[`${side}LogoUpdatedAt`]) return null;
      try {
        return {
          content: new Uint8Array(readFileSync(logoPath(id, side))),
          contentType: record[`${side}LogoType`],
          updatedAt: record[`${side}LogoUpdatedAt`],
        };
      } catch {
        return null;
      }
    },

    async saveLogo(id, side, image) {
      const record = find(id);
      if (!record) return null;
      mkdirSync(logoDir, { recursive: true });
      writeFileSync(`${logoPath(id, side)}.tmp`, image.content);
      renameSync(`${logoPath(id, side)}.tmp`, logoPath(id, side));
      record[`${side}LogoType`] = image.contentType;
      record[`${side}LogoUpdatedAt`] = new Date().toISOString();
      persist();
      return view(record);
    },

    async removeLogo(id, side) {
      const record = find(id);
      if (!record) return null;
      rmSync(logoPath(id, side), { force: true });
      record[`${side}LogoType`] = null;
      record[`${side}LogoUpdatedAt`] = null;
      persist();
      return view(record);
    },

    /** A global setting's JSON value, or null: `settings` in config.json. */
    async setting(key) {
      return data.settings?.[key] ?? null;
    },

    async saveSetting(key, value) {
      data.settings = { ...data.settings, [key]: value };
      persist();
      return value;
    },

    async siteImageInfo(key) {
      const metadata = imageMetadata(key);
      return metadata ? { updatedAt: metadata.updatedAt, meta: metadata.meta ?? null } : null;
    },

    async siteImage(key) {
      const metadata = imageMetadata(key);
      if (!metadata) return null;
      try {
        return { content: new Uint8Array(readFileSync(imagePath(key))), ...metadata, meta: metadata.meta ?? null };
      } catch {
        return null;
      }
    },

    async saveSiteImage(key, { content, contentType, meta = null }) {
      const file = imagePath(key);
      const previous = imageMetadata(key);
      const previousContent = previous && existsSync(file) ? readFileSync(file) : null;
      const updatedAt = new Date(Math.max(Date.now(), previous ? Date.parse(previous.updatedAt) + 1 : 0)).toISOString();
      mkdirSync(imageDir, { recursive: true });
      writeImage(file, content);
      try {
        persist({ ...data, images: { ...data.images, [key]: { contentType, updatedAt, meta } } });
      } catch (error) {
        if (previousContent) writeImage(file, previousContent);
        else rmSync(file, { force: true });
        throw error;
      }
      return { updatedAt, meta };
    },

    async removeSiteImage(key) {
      const file = imagePath(key);
      if (imageMetadata(key)) {
        const images = { ...data.images };
        delete images[key];
        persist({ ...data, images });
      }
      rmSync(file, { force: true });
    },
  };
}
