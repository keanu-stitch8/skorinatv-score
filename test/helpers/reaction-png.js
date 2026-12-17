import sharp from 'sharp';

export async function artwork(holes, { width = 1920, height = 1080, format = 'png' } = {}) {
  const hole = (h) => ({ input: { create: { width: h.width, height: h.height, channels: 4, background: '#000' } }, left: h.x, top: h.y, blend: 'dest-out' });
  const image = sharp({ create: { width, height, channels: 4, background: '#b00' } }).composite(holes.map(hole));
  return new Uint8Array(await (format === 'png' ? image.png() : image.jpeg()).toBuffer());
}

export const row = (n) => Array.from({ length: n }, (_, i) => ({ x: 120 + i * 440, y: 170, width: 380, height: 600 }));
