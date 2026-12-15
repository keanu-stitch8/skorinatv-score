import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { maxLogoBytes } from '../src/modules/config/lib/artwork.js';
import { seedMatch } from '../src/modules/config/lib/match.js';
import {
  createMatch, duplicateMatch, duplicateWith, getSaweria, removeSaweria, saveArtwork, saveHosts, saveLogo, saveSaweria, saweriaInfo, updateMatch,
} from '../src/modules/config/services/config-service.js';
import { createFileConfigStore } from '../src/modules/config/stores/file-store.js';

const store = () => createFileConfigStore(mkdtempSync(join(tmpdir(), 'skorina-service-')));
const form = { homeName: 'Indonesia Putri', awayName: 'Bhutan Putri', date: '2026-11-29', time: '19:00' };

function png(width, height) {
  const bytes = new Uint8Array(33);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

test('creates and updates through the form validation', async () => {
  const s = store();
  assert.ok((await createMatch(s, { ...form, homeName: '' })).errors.homeName);
  const { match } = await createMatch(s, form);
  assert.equal(match.kickoffAt, '2026-11-29T12:00:00.000Z');
  assert.equal((await updateMatch(s, match.id, { ...form, competition: 'FIFA Matchday' })).match.competition, 'FIFA Matchday');
  assert.ok((await updateMatch(s, match.id, { ...form, time: '' })).errors.kickoff);
  assert.equal(await updateMatch(s, '00000000-0000-4000-8000-000000000000', form), null);
});

test('duplicates names, colours, competition and kickoff without API ids or artwork', async () => {
  const s = store();
  await s.saveArtwork(seedMatch.id, { content: png(1670, 941), contentType: 'image/png', width: 1670, height: 941 });
  const { match } = await duplicateMatch(s, seedMatch.id);
  assert.notEqual(match.id, seedMatch.id);
  assert.equal(match.homeName, seedMatch.homeName);
  assert.equal(match.homeColor, seedMatch.homeColor);
  assert.equal(match.kickoffAt, seedMatch.kickoffAt);
  assert.equal(match.sportapiFixtureId, null);
  assert.equal(match.espnEventId, null);
  assert.equal(match.scoreSource, 'manual');
  assert.equal(match.statsSource, null);
  assert.equal(match.artworkUpdatedAt, null);
});

test('duplicates hosts but not team logos', async () => {
  const s = store();
  const hosts = [{ name: 'NAP', ig: 'nanatakgentar' }, { name: 'Saldy', ig: 'saldy' }, { name: 'Edkur', ig: 'edi.kurnia' }];
  await s.saveHosts(seedMatch.id, hosts);
  await s.saveLogo(seedMatch.id, 'home', { content: png(124, 124), contentType: 'image/png' });
  const { match } = await duplicateMatch(s, seedMatch.id);
  assert.deepEqual(match.hosts, hosts);
  assert.equal(match.homeLogoUpdatedAt, null);
});

test('saves only valid hosts', async () => {
  const s = store();
  const { errors } = await saveHosts(s, seedMatch.id, [{ name: 'NAP', ig: '' }]);
  assert.deepEqual(Object.keys(errors), ['hosts.0.ig', 'hosts.1.name', 'hosts.1.ig', 'hosts.2.name', 'hosts.2.ig']);
  const valid = [{ name: 'NAP', ig: '@nanatakgentar' }, { name: 'Saldy', ig: 'saldy' }, { name: 'Edkur', ig: 'edi.kurnia' }];
  const { match } = await saveHosts(s, seedMatch.id, valid);
  assert.equal(match.hosts[0].ig, 'nanatakgentar');
  assert.equal(await saveHosts(s, '00000000-0000-4000-8000-000000000000', valid), null);
});

test('saves only valid logos on a known side', async () => {
  const s = store();
  const { match } = await saveLogo(s, seedMatch.id, 'home', png(124, 124));
  assert.ok(match.homeLogoUpdatedAt);
  assert.match((await saveLogo(s, seedMatch.id, 'away', new TextEncoder().encode('<svg/>'))).error, /PNG atau JPEG/);
  assert.equal(await saveLogo(s, seedMatch.id, 'left', png(124, 124)), null);
});

test('saves only valid artwork', async () => {
  const s = store();
  assert.match((await saveArtwork(s, seedMatch.id, png(1000, 1000))).error, /Rasio/);
  const { match } = await saveArtwork(s, seedMatch.id, png(1670, 941));
  assert.ok(match.artworkUpdatedAt);
  assert.equal((await s.artwork(seedMatch.id)).contentType, 'image/png');
});

test('validates the global Saweria image and versions its public URL', async () => {
  const s = store();
  const empty = { url: null, updatedAt: null };
  assert.deepEqual(await saweriaInfo(s), empty);
  assert.equal(await getSaweria(s), null);

  const bytes = png(255, 300);
  const saved = await saveSaweria(s, bytes);
  assert.equal(saved.url, `/api/config/saweria?v=${Date.parse(saved.updatedAt)}`);
  assert.deepEqual(await saweriaInfo(s), saved);
  assert.deepEqual(await getSaweria(s), { content: bytes, contentType: 'image/png', updatedAt: saved.updatedAt });

  assert.match((await saveSaweria(s, new Uint8Array())).error, /kosong/);
  assert.match((await saveSaweria(s, new TextEncoder().encode('<svg/>'))).error, /PNG atau JPEG/);
  assert.match((await saveSaweria(s, new Uint8Array(maxLogoBytes + 1))).error, /Maksimal 4 MB/);
  assert.deepEqual(await saweriaInfo(s), saved);
  assert.notEqual((await saveSaweria(s, png(300, 255))).url, saved.url);

  assert.deepEqual(await removeSaweria(s), empty);
  assert.deepEqual(await saweriaInfo(s), empty);
  assert.equal(await getSaweria(s), null);
});

test('duplicateWith takes the new schedule and only what the operator picks from the old match', async () => {
  const s = store();
  const hosts = [{ name: 'NAP', ig: 'nanatakgentar' }, { name: 'Saldy', ig: 'saldy' }, { name: 'Edkur', ig: 'edi.kurnia' }];
  await s.saveHosts(seedMatch.id, hosts);
  await s.saveLogo(seedMatch.id, 'home', { content: png(124, 124), contentType: 'image/png' });
  await s.saveArtwork(seedMatch.id, { content: png(1920, 1080), contentType: 'image/png', width: 1920, height: 1080 }, 'score');
  const input = { homeName: seedMatch.awayName, awayName: 'Laos', date: '2026-12-20', time: '15:30' };

  assert.ok((await duplicateWith(s, seedMatch.id, { ...input, date: '' }, {})).errors.kickoff);
  assert.equal(await duplicateWith(s, '00000000-0000-4000-8000-000000000000', input, {}), null);

  // The old home team plays away now: its logo moves to the away side.
  const { match } = await duplicateWith(s, seedMatch.id, input, { logos: { away: 'home' }, hosts: true, artwork: true });
  assert.equal(match.kickoffAt, '2026-12-20T08:30:00.000Z');
  assert.deepEqual(match.hosts, hosts);
  assert.equal(match.homeLogoUpdatedAt, null);
  assert.ok(match.awayLogoUpdatedAt);
  assert.ok(match.scoreArtworkUpdatedAt);
  assert.equal(match.artworkUpdatedAt, null);

  const bare = (await duplicateWith(s, seedMatch.id, input, {})).match;
  assert.deepEqual(bare.hosts, []);
  assert.equal(bare.awayLogoUpdatedAt, null);
  assert.equal(bare.scoreArtworkUpdatedAt, null);
});
