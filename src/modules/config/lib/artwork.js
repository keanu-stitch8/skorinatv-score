import { canvases } from '../../lineup/lib/lineup-layout.js';
import { artwork } from '../../stats/lib/stats-layout.js';

/** Under Vercel's 4.5 MB request body limit. */
export const maxArtworkBytes = 4 * 1024 * 1024;
const ratioTolerance = 0.01;

/** Size each artwork is drawn at; uploads need its ratio. Keys are the stored `kind`. */
export const artworkSizes = { stats: artwork, score: artwork, 'lineup-4x3': canvases['4x3'] };
const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function pngSize(bytes) {
  if (bytes.length < 24 || !pngSignature.every((value, i) => bytes[i] === value)) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { contentType: 'image/png', width: view.getUint32(16), height: view.getUint32(20) };
}

/** Reads the frame size from the first SOF marker. */
function jpegSize(bytes) {
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  let i = 2;
  while (i + 8 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    if (marker === 0xff) {
      i += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      i += 2;
      continue;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      return {
        contentType: 'image/jpeg',
        height: (bytes[i + 5] << 8) | bytes[i + 6],
        width: (bytes[i + 7] << 8) | bytes[i + 8],
      };
    }
    i += 2 + length;
  }
  return { contentType: 'image/jpeg', width: 0, height: 0 };
}

/**
 * Format and size of an uploaded image, read from its bytes and never from the declared type.
 * @returns {{contentType: string, width: number, height: number} | {error: string}}
 */
function readImage(bytes, { kind, maxBytes }) {
  if (!bytes?.length) return { error: `File ${kind} kosong.` };
  if (bytes.length > maxBytes) {
    return { error: `File ${(bytes.length / 1024 / 1024).toFixed(1)} MB. Maksimal ${maxBytes / 1024 / 1024} MB.` };
  }

  const image = pngSize(bytes) ?? jpegSize(bytes);
  if (!image) return { error: 'Gunakan file PNG atau JPEG.' };
  if (!image.width || !image.height) return { error: 'Tidak bisa membaca ukuran gambar.' };
  return image;
}

export const maxLogoBytes = maxArtworkBytes;
export const logoSides = ['home', 'away'];

/** Team crest for every output: PNG or JPEG up to 4 MB, any ratio (outputs fit it with object-fit: contain). */
export function inspectLogo(bytes) {
  return readImage(bytes, { kind: 'logo', maxBytes: maxLogoBytes });
}

/**
 * Checks an uploaded artwork by its bytes, never by the declared type.
 * @param {Uint8Array} bytes
 * @param {keyof typeof artworkSizes} kind
 * @returns {{contentType: string, width: number, height: number} | {error: string}}
 */
export function inspectArtwork(bytes, kind = 'stats') {
  const image = readImage(bytes, { kind: 'artwork', maxBytes: maxArtworkBytes });
  if (image.error) return image;

  const { width, height } = artworkSizes[kind];
  const expected = width / height;
  if (Math.abs(image.width / image.height - expected) / expected > ratioTolerance) {
    return {
      error: `Ukuran ${image.width}×${image.height}. Rasio harus sama dengan ${width}×${height}, misalnya ${width}×${height} atau ${width * 2}×${height * 2}.`,
    };
  }
  return image;
}
