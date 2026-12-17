import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from '../src/db/schema.js';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { createFileConfigStore } from '../src/modules/config/stores/file-store.js';
import { createPostgresConfigStore } from '../src/modules/config/stores/postgres-store.js';
import { createPostgresStore } from '../src/modules/score/stores/postgres-store.js';

async function database() {
  const db = drizzle({ client: new PGlite(), schema, casing: 'snake_case' });
  await migrate(db, { migrationsFolder: 'src/db/migrations' });
  return db;
}

const stores = {
  postgres: async () => createPostgresConfigStore(await database()),
  file: async () => createFileConfigStore(mkdtempSync(join(tmpdir(), 'skorina-config-'))),
};

const indonesia = {
  homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', homeColor: '#E11D2E', awayColor: '#F5A623',
  competition: 'FIFA Matchday', kickoffAt: '2026-11-29T12:00:00.000Z',
  sportapiFixtureId: null, sportapiLabel: null, espnEventId: null, espnLabel: null,
  milklifeMatchId: null, milklifeLabel: null, scoreSource: 'manual', statsSource: null,
};

const hosts = [
  { name: 'NAP', ig: 'nanatakgentar' }, { name: 'Saldy', ig: 'saldy.soerianata' },
  { name: 'Edkur', ig: 'edi.kurnia' }, { name: 'Gilbran', ig: 'gibonrs' },
];

const art = { content: new Uint8Array([1, 2, 3, 4]), contentType: 'image/png', width: 1670, height: 941 };

for (const [name, create] of Object.entries(stores)) {
  test(`${name}: host profiles are unique by IG and independent from saved match lineups`, async () => {
    const store = await create();
    const match = await store.create(indonesia);
    const profile = await store.saveHost(null, hosts[0]);
    const duplicate = { name: 'Someone else', ig: hosts[0].ig.toUpperCase() };
    assert.deepEqual(await store.saveHost(null, duplicate), { conflict: true });
    await store.saveHosts(match.id, hosts);
    assert.equal((await store.listHosts()).length, 4);
    assert.deepEqual(await store.saveHost(profile.id, hosts[1]), { conflict: true });
    const changed = await store.saveHost(profile.id, { name: 'New name', ig: 'new.ig' });
    assert.equal(changed.id, profile.id);
    assert.equal(changed.ig, 'new.ig');
    assert.deepEqual((await store.get(match.id)).hosts, hosts);
    await store.removeHost(profile.id);
    assert.equal(await store.saveHost(profile.id, hosts[0]), null);
    assert.equal(await store.removeHost(profile.id), null);
    await store.saveHosts(match.id, hosts.toReversed());
    assert.equal((await store.listHosts()).length, 3);
    await store.remove(match.id);
    assert.equal((await store.listHosts()).length, 3);
  });

  test(`${name}: keeps a global setting such as polling`, async () => {
    const store = await create();
    assert.equal(await store.setting('polling'), null);
    const polling = { scheduledSeconds: 45, scoreSeconds: null, statsSeconds: 15, lineupSeconds: 60, afterFtSeconds: 30 };
    assert.deepEqual(await store.saveSetting('polling', polling), polling);
    assert.deepEqual(await store.setting('polling'), polling);
    await store.saveSetting('polling', { ...polling, afterFtSeconds: 0 });
    assert.equal((await store.setting('polling')).afterFtSeconds, 0);
  });

  test(`${name}: starts with Persib active`, async () => {
    const store = await create();
    const matches = await store.list();
    assert.equal(matches.length, 1);
    assert.equal(matches[0].id, seedMatch.id);
    assert.equal(matches[0].kickoffAt, seedMatch.kickoffAt);
    assert.equal(matches[0].artworkUpdatedAt, null);
    assert.equal(await store.activeId(), seedMatch.id);
    assert.equal(matches[0].scoreSource, 'sportapi');
    assert.equal(matches[0].statsSource, 'espn');
  });

  test(`${name}: keeps the MilkLife ID and both sources`, async () => {
    const store = await create();
    const milklife = {
      ...indonesia, milklifeMatchId: '4bbc36d4-78ac-4e26-9638-b2d87c5cb625', milklifeLabel: 'Indonesia vs Bhutan',
      scoreSource: 'milklife', statsSource: 'milklife',
    };
    const created = await store.create(milklife);
    const stored = await store.get(created.id);
    for (const key of ['milklifeMatchId', 'milklifeLabel', 'scoreSource', 'statsSource']) assert.equal(stored[key], milklife[key]);
  });

  test(`${name}: keeps the BetsAPI event ID and label for both sources`, async () => {
    const store = await create();
    const fields = { betsapiEventId: '13575567', betsapiLabel: 'Lion City vs Persib', scoreSource: 'betsapi', statsSource: 'betsapi' };
    const created = await store.create({ ...indonesia, ...fields });
    const stored = await store.get(created.id);
    for (const [field, value] of Object.entries(fields)) assert.equal(stored[field], value);
  });

  test(`${name}: keeps the I.League match ID next to a BetsAPI score`, async () => {
    const store = await create();
    const fields = {
      betsapiEventId: '12391490', betsapiLabel: 'Persib vs PSS', scoreSource: 'betsapi', statsSource: 'ileague',
      ileagueMatchId: 'BRI_SUPER_LEAGUE_2026-27/2026-12-14/PERSIB_BANDUNG/PSS_SLEMAN_', ileagueLabel: 'PERSIB BANDUNG vs PSS SLEMAN',
      lineupSource: 'betsapi', standingsSource: 'ileague',
    };
    const created = await store.create({ ...indonesia, ...fields });
    const stored = await store.get(created.id);
    for (const [field, value] of Object.entries(fields)) assert.equal(stored[field], value);
  });

  test(`${name}: creates, updates and lists matches by kickoff`, async () => {
    const store = await create();
    const second = await store.create({ ...indonesia, kickoffAt: '2026-12-02T12:00:00.000Z' });
    const first = await store.create(indonesia);
    assert.match(first.id, /^[0-9a-f-]{36}$/);
    assert.deepEqual((await store.list()).map((m) => m.id), [seedMatch.id, first.id, second.id]);

    const updated = await store.update(first.id, { ...indonesia, competition: 'Laga Persahabatan', espnEventId: '1', espnLabel: 'x' });
    assert.equal(updated.competition, 'Laga Persahabatan');
    assert.equal(updated.espnEventId, '1');
    assert.deepEqual(await store.get(first.id), updated);
  });

  test(`${name}: switches the active match and refuses to delete it`, async () => {
    const store = await create();
    const other = await store.create(indonesia);
    assert.match((await store.remove(seedMatch.id)).error, /aktif/);
    assert.deepEqual(await store.setActive(other.id), { ok: true });
    assert.equal(await store.activeId(), other.id);
    assert.deepEqual(await store.remove(seedMatch.id), { ok: true });
    assert.equal(await store.get(seedMatch.id), null);
  });

  test(`${name}: stores, replaces and removes artwork`, async () => {
    const store = await create();
    const saved = await store.saveArtwork(seedMatch.id, art);
    assert.ok(saved.artworkUpdatedAt);
    const stored = await store.artwork(seedMatch.id);
    assert.deepEqual([...stored.content], [1, 2, 3, 4]);
    assert.equal(stored.contentType, 'image/png');

    await store.saveArtwork(seedMatch.id, { ...art, content: new Uint8Array([9]), contentType: 'image/jpeg' });
    assert.deepEqual([...(await store.artwork(seedMatch.id)).content], [9]);

    const removed = await store.removeArtwork(seedMatch.id);
    assert.equal(removed.artworkUpdatedAt, null);
    assert.equal(await store.artwork(seedMatch.id), null);
  });

  test(`${name}: keeps the score artwork apart from the stats artwork`, async () => {
    const store = await create();
    await store.saveArtwork(seedMatch.id, art);
    const saved = await store.saveArtwork(seedMatch.id, { ...art, content: new Uint8Array([7]), contentType: 'image/jpeg' }, 'score');
    assert.ok(saved.scoreArtworkUpdatedAt);
    assert.ok(saved.artworkUpdatedAt);
    assert.deepEqual([...(await store.artwork(seedMatch.id, 'score')).content], [7]);
    assert.deepEqual([...(await store.artwork(seedMatch.id)).content], [1, 2, 3, 4]);
    assert.equal((await store.list()).find((match) => match.id === seedMatch.id).scoreArtworkUpdatedAt, saved.scoreArtworkUpdatedAt);

    const lineup = await store.saveArtwork(seedMatch.id, { ...art, content: new Uint8Array([5]) }, 'lineup');
    assert.ok(lineup.lineupArtworkUpdatedAt);
    assert.equal(lineup.scoreArtworkUpdatedAt, saved.scoreArtworkUpdatedAt);
    assert.deepEqual([...(await store.artwork(seedMatch.id, 'lineup')).content], [5]);

    const removed = await store.removeArtwork(seedMatch.id, 'score');
    assert.equal(removed.scoreArtworkUpdatedAt, null);
    assert.ok(removed.artworkUpdatedAt);
    assert.equal(await store.artwork(seedMatch.id, 'score'), null);
    assert.deepEqual([...(await store.artwork(seedMatch.id)).content], [1, 2, 3, 4]);
  });

  test(`${name}: reaction artwork keeps its boxes`, async () => {
    const store = await create();
    const match = await store.create(indonesia);
    const boxes = [{ x: 240, y: 340, width: 760, height: 1200 }];
    await store.saveArtwork(match.id, { content: new Uint8Array([1, 2]), contentType: 'image/png', width: 1920, height: 1080, meta: { boxes } }, 'reaction-3');
    assert.deepEqual((await store.artworkInfo(match.id, 'reaction-3')).meta, { boxes });
    assert.deepEqual((await store.artwork(match.id, 'reaction-3')).meta, { boxes });
    assert.equal(await store.artworkInfo(match.id, 'reaction-4'), null);
    assert.equal((await store.get(match.id)).reaction3ArtworkUpdatedAt, undefined);
    await store.removeArtwork(match.id, 'reaction-3');
    assert.equal(await store.artworkInfo(match.id, 'reaction-3'), null);
  });

  test(`${name}: site images keep meta`, async () => {
    const store = await create();
    await store.saveSiteImage('reaction-4', { content: new Uint8Array([1]), contentType: 'image/png', meta: { boxes: [] } });
    assert.deepEqual((await store.siteImageInfo('reaction-4')).meta, { boxes: [] });
    await store.saveSiteImage('saweria', { content: new Uint8Array([1]), contentType: 'image/png' });
    assert.equal((await store.siteImageInfo('saweria')).meta, null);
  });

  test(`${name}: keeps hosts apart from the match form`, async () => {
    const store = await create();
    const fresh = await store.create(indonesia);
    assert.deepEqual(fresh.hosts, []);
    assert.equal(fresh.homeLogoUpdatedAt, null);
    assert.equal(fresh.awayLogoUpdatedAt, null);
    assert.deepEqual((await store.get(seedMatch.id)).hosts, []);

    const saved = await store.saveHosts(fresh.id, hosts);
    assert.deepEqual(saved.hosts, hosts);
    assert.deepEqual((await store.get(fresh.id)).hosts, hosts);
    assert.deepEqual((await store.update(fresh.id, { ...indonesia, competition: 'Friendly' })).hosts, hosts);
  });

  test(`${name}: stores, replaces and removes a logo per side`, async () => {
    const store = await create();
    const match = await store.create(indonesia);
    await store.saveLogo(match.id, 'home', { content: new Uint8Array([1]), contentType: 'image/png' });
    const both = await store.saveLogo(match.id, 'away', { content: new Uint8Array([2]), contentType: 'image/jpeg' });
    assert.ok(both.homeLogoUpdatedAt);
    assert.ok(both.awayLogoUpdatedAt);
    assert.deepEqual([...(await store.logo(match.id, 'home')).content], [1]);
    assert.equal((await store.logo(match.id, 'away')).contentType, 'image/jpeg');

    await store.saveLogo(match.id, 'home', { content: new Uint8Array([3]), contentType: 'image/png' });
    assert.deepEqual([...(await store.logo(match.id, 'home')).content], [3]);
    assert.deepEqual([...(await store.logo(match.id, 'away')).content], [2]);

    const removed = await store.removeLogo(match.id, 'home');
    assert.equal(removed.homeLogoUpdatedAt, null);
    assert.ok(removed.awayLogoUpdatedAt);
    assert.equal(await store.logo(match.id, 'home'), null);

    assert.deepEqual(await store.remove(match.id), { ok: true });
    assert.equal(await store.logo(match.id, 'away'), null);
  });

  test(`${name}: stores site images independently of matches and versions replacements`, async () => {
    const store = await create();
    const match = await store.create(indonesia);
    assert.equal(await store.siteImage('saweria'), null);
    assert.equal(await store.siteImageInfo('saweria'), null);

    const png = { content: new Uint8Array([1]), contentType: 'image/png' };
    const jpeg = { content: new Uint8Array([2]), contentType: 'image/jpeg' };
    const first = await store.saveSiteImage('saweria', png);
    await store.setActive(match.id);
    await store.remove(seedMatch.id);
    assert.deepEqual(await store.siteImage('saweria'), { ...png, ...first });

    const saved = await store.saveSiteImage('saweria', jpeg);
    assert.ok(Date.parse(saved.updatedAt) > Date.parse(first.updatedAt));
    assert.deepEqual(await store.siteImageInfo('saweria'), saved);
    assert.deepEqual(await store.siteImage('saweria'), { ...jpeg, ...saved });

    await store.removeSiteImage('saweria');
    await store.removeSiteImage('saweria');
    assert.equal(await store.siteImage('saweria'), null);
    assert.equal(await store.siteImageInfo('saweria'), null);
  });

  test(`${name}: unknown ids return null`, async () => {
    const store = await create();
    const unknown = randomUUID();
    assert.equal(await store.get('not-a-uuid'), null);
    assert.equal(await store.update(unknown, indonesia), null);
    assert.equal(await store.remove(unknown), null);
    assert.equal(await store.setActive(unknown), null);
    assert.equal(await store.saveArtwork(unknown, art), null);
    assert.equal(await store.artwork(unknown), null);
    assert.equal(await store.saveHosts(unknown, hosts), null);
    assert.equal(await store.saveLogo(unknown, 'home', { content: new Uint8Array([1]), contentType: 'image/png' }), null);
    assert.equal(await store.logo(unknown, 'home'), null);
    assert.equal(await store.removeLogo(unknown, 'home'), null);
  });
}

test('postgres: deleting a match deletes its score row', async () => {
  const db = await database();
  const store = createPostgresConfigStore(db);
  const match = await store.create(indonesia);
  await createPostgresStore(db, match.id).control({ type: 'adjust', side: 'home', delta: 1 }, match);
  await store.remove(match.id);
  const rows = (await db.execute(sql`select count(*)::int as n from scoreboards where match_id = ${match.id}`)).rows;
  assert.equal(rows[0].n, 0);
});

test('file: moves the legacy Persib score file to the seed id', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  writeFileSync(join(directory, '2026-11-25.json'), '{"mode":"manual"}');
  createFileConfigStore(directory);
  assert.equal(existsSync(join(directory, '2026-11-25.json')), false);
  assert.equal(existsSync(join(directory, `${seedMatch.id}.json`)), true);
});

test('file: state survives a restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  const created = await createFileConfigStore(directory).create(indonesia);
  await createFileConfigStore(directory).setActive(created.id);
  const reopened = createFileConfigStore(directory);
  assert.equal(await reopened.activeId(), created.id);
  assert.equal((await reopened.list()).length, 2);
});

test('file: persists site image bytes and metadata separately and restores them if saving metadata fails', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  const store = createFileConfigStore(directory);
  const png = { content: new Uint8Array([1]), contentType: 'image/png' };
  const saved = await store.saveSiteImage('saweria', png);
  const file = join(directory, 'images', 'saweria');
  assert.deepEqual([...readFileSync(file)], [1]);
  assert.deepEqual(JSON.parse(readFileSync(join(directory, 'config.json'), 'utf8')).images, {
    saweria: { contentType: 'image/png', ...saved },
  });

  mkdirSync(join(directory, 'config.json.tmp'));
  await assert.rejects(store.saveSiteImage('saweria', { content: new Uint8Array([2]), contentType: 'image/jpeg' }));
  const reopened = createFileConfigStore(directory);
  assert.deepEqual(await reopened.siteImage('saweria'), { ...png, ...saved });
});

test('file: an old config without sources reads them from the provider IDs', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  const { scoreSource, statsSource, milklifeMatchId, milklifeLabel, ...old } = seedMatch;
  const plain = { ...indonesia, id: randomUUID(), createdAt: '2026-11-26T00:00:00.000Z' };
  delete plain.scoreSource;
  delete plain.statsSource;
  writeFileSync(join(directory, 'config.json'), JSON.stringify({
    matches: [{ ...old, createdAt: '2026-11-26T00:00:00.000Z' }, plain], activeId: seedMatch.id,
  }));
  const store = createFileConfigStore(directory);
  const persib = await store.get(seedMatch.id);
  assert.equal(persib.scoreSource, 'sportapi');
  assert.equal(persib.statsSource, 'espn');
  const manual = await store.get(plain.id);
  assert.equal(manual.scoreSource, 'manual');
  assert.equal(manual.statsSource, null);
  assert.equal(manual.standingsSource, null);
});

test('file: a match saved before the standings source reads the default from its sources', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  const id = randomUUID();
  writeFileSync(join(directory, 'config.json'), JSON.stringify({
    matches: [{ ...indonesia, id, createdAt: '2026-11-26T00:00:00.000Z', statsSource: 'asean', aseanMatchId: 'asean-club-championship/x1' }],
    activeId: id,
  }));
  assert.equal((await createFileConfigStore(directory).get(id)).standingsSource, 'asean');
});

test('file: an old config without hosts reads none, and deleting a match deletes its logo files', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'skorina-config-'));
  writeFileSync(join(directory, 'config.json'), JSON.stringify({
    matches: [{ ...seedMatch, createdAt: '2026-11-26T00:00:00.000Z' }], activeId: seedMatch.id,
  }));
  const store = createFileConfigStore(directory);
  assert.deepEqual((await store.get(seedMatch.id)).hosts, []);

  const match = await store.create(indonesia);
  await store.saveLogo(match.id, 'home', { content: new Uint8Array([1]), contentType: 'image/png' });
  assert.equal(existsSync(join(directory, 'logos', `${match.id}-home`)), true);
  await store.remove(match.id);
  assert.equal(existsSync(join(directory, 'logos', `${match.id}-home`)), false);
});
