import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { seedMatch } from '../src/modules/config/lib/match.js';
import { createMatch, duplicateMatch, saveArtwork, updateMatch } from '../src/modules/config/services/config-service.js';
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

test('saves only valid artwork', async () => {
  const s = store();
  assert.match((await saveArtwork(s, seedMatch.id, png(1000, 1000))).error, /Rasio/);
  const { match } = await saveArtwork(s, seedMatch.id, png(1670, 941));
  assert.ok(match.artworkUpdatedAt);
  assert.equal((await s.artwork(seedMatch.id)).contentType, 'image/png');
});
