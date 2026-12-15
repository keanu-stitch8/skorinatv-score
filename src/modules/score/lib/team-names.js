/**
 * Team names on /score and /stats: both in one size, a long one breaking over two lines rather than being squeezed.
 * @typedef {{fontSize: number, minSize: number, maxWidth: number, lineHeight: number, faux: number,
 *   centreY?: number, baseline?: number}} NameSpec
 */

/** Montserrat's cap height, in em. */
export const montserratCap = 0.7;

/**
 * The ways to set `name`: on one line, then over two lines split at each space.
 * @param {string} name
 * @returns {Array<string[]>}
 */
export function nameLayouts(name) {
  const words = name.trim().split(/\s+/);
  const splits = words.slice(1).map((_, index) => [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')]);
  return [[words.join(' ')], ...splits];
}

/**
 * One font size for both names and the lines of each. `width(text)` is a line's width at `spec.fontSize`; widths
 * scale with the size. The size is the largest up to `spec.fontSize` at which both names fit on one line, but not
 * under `spec.minSize`; a name that does not fit then takes its most even two-line split. Only if that is still too wide
 * does the shared size drop further.
 * @param {{home: string, away: string}} names
 * @param {(text: string) => number} width
 * @param {NameSpec} spec
 * @returns {{size: number, lines: {home: string[], away: string[]}}}
 */
export function fitTeamNames(names, width, spec) {
  const sides = ['home', 'away'];
  const widest = (lines) => Math.max(...lines.map(width));
  const oneLine = Object.fromEntries(sides.map((side) => [side, nameLayouts(names[side] ?? '')[0]]));
  const fitsOneLine = Math.min(...sides.map((side) => spec.maxWidth / widest(oneLine[side])), 1) * spec.fontSize;
  let size = Math.max(spec.minSize, Math.floor(fitsOneLine));

  const lines = {};
  for (const side of sides) {
    const [one, ...splits] = nameLayouts(names[side] ?? '');
    // One line first, then the most even split.
    const layouts = [one, ...splits.sort((a, b) => widest(a) - widest(b))];
    const fits = layouts.find((layout) => (widest(layout) * size) / spec.fontSize <= spec.maxWidth);
    // Neither fits at this size: the narrowest layout, with the shared size cut to it.
    const chosen = fits ?? (layouts[1] && widest(layouts[1]) < widest(one) ? layouts[1] : one);
    if (!fits) size = Math.min(size, Math.floor((spec.maxWidth / widest(chosen)) * spec.fontSize));
    lines[side] = chosen;
  }
  return { size, lines };
}

/**
 * Baselines of a team name's lines at `size`: the block of capitals centred on `spec.centreY`, or without one the
 * last line on `spec.baseline` (a second line goes above).
 * @param {number} count lines
 * @param {number} size font size
 * @param {NameSpec} spec
 */
export function teamNameBaselines(count, size, spec) {
  const step = spec.lineHeight * size;
  const first = spec.centreY != null
    ? spec.centreY + (montserratCap * size) / 2 - ((count - 1) * step) / 2
    : spec.baseline - (count - 1) * step;
  return Array.from({ length: count }, (_, index) => first + index * step);
}
