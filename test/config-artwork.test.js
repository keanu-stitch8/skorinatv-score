import assert from 'node:assert/strict';
import { test } from 'node:test';
import { inspectArtwork, inspectLogo, maxArtworkBytes, maxLogoBytes } from '../src/modules/config/lib/artwork.js';

function png(width, height, padding = 0) {
  const bytes = new Uint8Array(33 + padding);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return bytes;
}

function jpeg(width, height) {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, // APP0, skipped
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 255, width >> 8, width & 255, 0x03,
    0, 0, 0, 0, 0, 0, 0, 0, 0,
    0xff, 0xd9,
  ]);
}

test('accepts PNG and JPEG with the artwork ratio, including 2x exports', () => {
  assert.deepEqual(inspectArtwork(png(1670, 941)), { contentType: 'image/png', width: 1670, height: 941 });
  assert.deepEqual(inspectArtwork(jpeg(3340, 1882)), { contentType: 'image/jpeg', width: 3340, height: 1882 });
  assert.equal(inspectArtwork(png(1920, 1080)).contentType, 'image/png'); // 0.2% off, still fits
});

test('rejects other ratios, other formats, empty and oversized files', () => {
  assert.match(inspectArtwork(png(1080, 1080)).error, /1080×1080.*1920×1080/);
  assert.match(inspectArtwork(new TextEncoder().encode('<svg></svg>')).error, /PNG atau JPEG/);
  assert.match(inspectArtwork(new Uint8Array()).error, /kosong/);
  assert.match(inspectArtwork(png(1670, 941, maxArtworkBytes)).error, /4 MB/);
  assert.match(inspectArtwork(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])).error, /ukuran/);
});

test('the 4:3 line-up artwork has its own ratio', () => {
  assert.equal(inspectArtwork(png(2880, 2160), 'lineup-4x3').width, 2880);
  assert.match(inspectArtwork(png(1920, 1080), 'lineup-4x3').error, /1920×1080.*2880×2160/);
  assert.match(inspectArtwork(png(2880, 2160), 'score').error, /1920×1080/);
});

test('accepts team logos of any ratio up to 4 MB', () => {
  assert.deepEqual(inspectLogo(png(124, 124)), { contentType: 'image/png', width: 124, height: 124 });
  assert.deepEqual(inspectLogo(jpeg(210, 270)), { contentType: 'image/jpeg', width: 210, height: 270 });
  assert.match(inspectLogo(new Uint8Array()).error, /logo kosong/);
  assert.match(inspectLogo(png(10, 10, maxLogoBytes)).error, /4 MB/);
  assert.match(inspectLogo(new TextEncoder().encode('<svg></svg>')).error, /PNG atau JPEG/);
  assert.match(inspectLogo(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])).error, /ukuran/);
});
