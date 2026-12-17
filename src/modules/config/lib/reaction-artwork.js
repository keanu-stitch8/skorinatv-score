import sharp from 'sharp';
import { maxArtworkBytes, readImage } from './artwork.js';

export const reactionSlots = ['3', '4'];
export const reactionKind = (slot) => `reaction-${slot}`;
/** Canvas of /reaction; boxes are returned in these pixels. */
export const reactionCanvas = { width: 3840, height: 2160 };

/**
 * Transparent camera holes in an alpha mask: 4-connected regions with alpha <= 8 that touch no edge and cover
 * at least 1% of the image, sorted left to right, in mask pixels. A box's top and bottom are its first and last rows
 * at least half as wide as its widest row, so narrow notches joined to a hole (such as the corners beside a name
 * plate) do not stretch it.
 * @param {Uint8Array} alpha one byte per pixel, row-major
 * @returns {{x: number, y: number, width: number, height: number}[]}
 */
export function findCameraBoxes(alpha, width, height) {
  const boxes = [];
  const mask = new Uint8Array(alpha);
  const stack = [];
  function visit(index) {
    if (mask[index] > 8) return;
    mask[index] = 255;
    stack.push(index);
  }

  for (let i = 0; i < mask.length; i++) {
    if (mask[i] > 8) continue;
    let left = width, right = 0, top = height, bottom = 0, area = 0;
    const rows = new Map();
    visit(i);
    while (stack.length) {
      const index = stack.pop();
      const x = index % width;
      const y = Math.floor(index / width);
      area++;
      rows.set(y, (rows.get(y) ?? 0) + 1);
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
      if (x > 0) visit(index - 1);
      if (x < width - 1) visit(index + 1);
      if (y > 0) visit(index - width);
      if (y < height - 1) visit(index + width);
    }
    if (left === 0 || right === width - 1 || top === 0 || bottom === height - 1) continue;
    if (area < width * height / 100) continue;
    const widest = Math.max(...rows.values());
    const body = [...rows].filter(([, count]) => count * 2 >= widest).map(([row]) => row);
    const bodyTop = Math.min(...body);
    const bodyBottom = Math.max(...body);
    boxes.push({ x: left, y: bodyTop, width: right - left + 1, height: bodyBottom - bodyTop + 1 });
  }
  return boxes.sort((a, b) => a.x - b.x);
}

/**
 * @param {Uint8Array} bytes
 * @param {'3' | '4'} slot
 * @returns {Promise<{contentType: 'image/png', width: number, height: number, boxes: object[]} | {error: string}>}
 */
export async function inspectReactionArtwork(bytes, slot) {
  const image = readImage(bytes, { kind: 'artwork', maxBytes: maxArtworkBytes });
  if (image.error) return image;
  if (image.contentType !== 'image/png') return { error: 'Gunakan PNG dengan kotak kamera transparan.' };
  const { width, height } = image;
  const expected = reactionCanvas.width / reactionCanvas.height;
  if (width < 1920 || height < 1080 || Math.abs(width / height - expected) / expected > 0.01) {
    return { error: `Ukuran ${width}×${height}. Gunakan PNG 16:9 minimal 1920×1080, misalnya 1920×1080.` };
  }

  let mask;
  try {
    mask = await sharp(bytes).resize(960, 540, { fit: 'fill' }).ensureAlpha().extractChannel(3).raw().toBuffer();
  } catch {
    return { error: 'Tidak bisa membaca gambar.' };
  }
  const scale = (value) => Math.round(value * 4);
  const boxes = findCameraBoxes(mask, 960, 540).map((box) => ({
    x: scale(box.x), y: scale(box.y), width: scale(box.width), height: scale(box.height),
  }));
  if (boxes.length !== Number(slot)) {
    return { error: `Ditemukan ${boxes.length} kotak kamera transparan, artwork ${slot} host butuh ${slot}.` };
  }
  return { ...image, boxes };
}
