import { montserratBaseline } from './score-layout.js';

/**
 * Team names on /score and /stats: a box `spec.maxWidth` wide with room for two lines at `spec.fontSize`. The
 * browser breaks a name too wide for one line (`text-wrap: balance`); nothing is squeezed, and both sides keep the
 * same size.
 * @typedef {{fontSize: number, maxWidth: number, lineHeight: number, faux: number, centreY?: number, baseline?: number}} NameSpec
 */

/** Montserrat's cap height, in em. */
export const montserratCap = 0.7;

/**
 * The name box, centred on `x`: with `spec.centreY` the lines' capitals are centred on it; otherwise the last line
 * stands on `spec.baseline` and a second line goes above.
 * @param {NameSpec} spec
 * @param {number} x
 * @returns {{left: number, top: number, width: number, height: number, justify: 'center' | 'flex-end'}}
 */
export function teamNameBox(spec, x) {
  const { fontSize: size, lineHeight } = spec;
  const line = lineHeight * size;
  // A line box's baseline sits half the leading under Montserrat's ascent: `montserratBaseline` em at line-height 1.
  const baselineInLine = line / 2 + (montserratBaseline - 0.5) * size;
  const box = { left: x - spec.maxWidth / 2, width: spec.maxWidth, height: 2 * line };
  if (spec.centreY != null) {
    // One line sits half a line down the box, two fill it: either way the capitals' middle is half a line plus
    // their middle within a line from the top.
    const capCentreInLine = baselineInLine - (montserratCap * size) / 2;
    return { ...box, top: spec.centreY - line / 2 - capCentreInLine, justify: 'center' };
  }
  return { ...box, top: spec.baseline - baselineInLine - line, justify: 'flex-end' };
}
