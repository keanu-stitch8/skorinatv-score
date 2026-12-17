import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCameraBoxes, inspectReactionArtwork } from '../src/modules/config/lib/reaction-artwork.js';
import { artwork, row } from './helpers/reaction-png.js';

test('finds four holes left to right in canvas pixels', async () => {
  const result = await inspectReactionArtwork(await artwork(row(4)), '4');
  assert.equal(result.boxes.length, 4);
  assert.ok(result.boxes[0].x < result.boxes[1].x);
  // 1920 → 3840 doubles the PSD pixels; the 960 mask makes them accurate to ±4 px.
  assert.ok(Math.abs(result.boxes[0].x - 240) <= 4 && Math.abs(result.boxes[0].width - 760) <= 8);
  assert.ok(Math.abs(result.boxes[0].y - 340) <= 4 && Math.abs(result.boxes[0].height - 1200) <= 8);
});

test('rejects a count that does not match the slot', async () => {
  const result = await inspectReactionArtwork(await artwork(row(2)), '3');
  assert.equal(result.error, 'Ditemukan 2 kotak kamera transparan, artwork 3 host butuh 3.');
});

test('ignores transparency touching an edge and tiny specks', async () => {
  const holes = [...row(3), { x: 0, y: 900, width: 1920, height: 180 }, { x: 1800, y: 20, width: 30, height: 30 }];
  assert.equal((await inspectReactionArtwork(await artwork(holes), '3')).boxes.length, 3);
});

test('rejects JPEG, wrong ratio and small images', async () => {
  assert.match((await inspectReactionArtwork(await artwork(row(3), { format: 'jpeg' }), '3')).error, /PNG/);
  assert.match((await inspectReactionArtwork(await artwork(row(3), { width: 1920, height: 1440 }), '3')).error, /16:9/);
  assert.match((await inspectReactionArtwork(await artwork([], { width: 1280, height: 720 }), '3')).error, /minimal 1920×1080/);
});

test('findCameraBoxes on a hand-made mask', () => {
  const w = 20, h = 10, alpha = new Uint8Array(w * h).fill(255);
  for (let y = 2; y < 8; y++) for (let x = 3; x < 9; x++) alpha[y * w + x] = 0;
  assert.deepEqual(findCameraBoxes(alpha, w, h), [{ x: 3, y: 2, width: 6, height: 6 }]);
});

test('narrow notches joined to a hole do not stretch it', () => {
  const w = 40, h = 30, alpha = new Uint8Array(w * h).fill(255);
  for (let y = 2; y < 20; y++) for (let x = 5; x < 25; x++) alpha[y * w + x] = 0;
  // Corners beside a name plate: two 3-px-wide notches hanging below the hole.
  for (let y = 20; y < 26; y++) for (const x of [5, 6, 7, 22, 23, 24]) alpha[y * w + x] = 0;
  assert.deepEqual(findCameraBoxes(alpha, w, h), [{ x: 5, y: 2, width: 20, height: 18 }]);
});
