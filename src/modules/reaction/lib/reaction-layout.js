/**
 * Shared canvas of /reaction and /bottom. `x` is the horizontal text anchor (centre by default),
 * `y` the top of its glyphs.
 */
export const canvas = { width: 3840, height: 2160 };

export const fonts = { nunito: 'var(--font-nunito)', bebas: 'var(--font-bebas)', prompt: 'var(--font-prompt)' };

/**
 * Top of capital letters below the top of a `line-height: 1` box, in em. PSD positions are glyph tops,
 * so text sits at `y - capTop * size`. Lined up against the mockup PNG.
 */
export const capTop = { nunito: 0.124, bebas: 0.1, prompt: 0.106 };

/** `faux` (px) adds stroke and letter spacing to match Photoshop's faux bold. */
export const text = {
  hostName: { font: 'nunito', weight: 900, size: 53 },
  hostIg: { font: 'nunito', weight: 500, size: 32, faux: 1 },
};

/** Name sits this far below a camera box, IG this far below the name (from the original artwork: box bottom 1537, name 1571, IG 1632). */
const nameGap = 34;
const igGap = 61;

/**
 * Where each host's name and IG go: centred under the i-th camera box, as wide as about half the box (400 px max).
 * @param {{x: number, y: number, width: number, height: number}[]} boxes
 */
export function hostSlots(boxes) {
  return boxes.map((box) => {
    const bottom = box.y + box.height;
    const maxWidth = Math.min(400, Math.round(box.width * 0.53));
    return { x: box.x + box.width / 2, name: { y: bottom + nameGap, maxWidth }, ig: { y: bottom + nameGap + igGap, maxWidth } };
  });
}
