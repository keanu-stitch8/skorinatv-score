import { canvas, capTop, fonts } from './reaction-layout.js';

export { canvas, capTop, fonts };

/** Text anchors on the bottom strip, in 3840×2160 canvas pixels. */
export const text = {
  teamName: {
    font: 'bebas', weight: 400, size: 74, y: 1844, maxWidth: 540, faux: 2,
    // The bottom PSD centres each name in its half of the bar.
    x: { home: 1427, away: 2418 },
    align: { home: 'center', away: 'center' },
    // A name too wide for one line breaks over two (`teamNameBox`), this many em apart, inside the red bar (y 1790–1942).
    lineHeight: 0.95,
    // The mockup sets the team names on a soft shadow.
    shadow: '0 5px 8px rgba(0, 0, 0, 0.5)',
  },
  // The PSD sets "0 : 0" as one line; each part is centred where the PSD puts it, so wider numbers grow outwards evenly.
  score: { font: 'bebas', weight: 400, size: 145, y: 1814, maxWidth: 120, x: { home: 1850, colon: 1921, away: 1993 }, faux: 2 },
  clock: { font: 'prompt', weight: 400, size: 32, y: 1746, maxWidth: 260, x: 1921 },
  period: { font: 'prompt', weight: 400, size: 32, y: 1951, maxWidth: 250, x: 1921 },
};

/** Bebas Neue's cap height, in em. */
export const bebasCap = 0.7;

/**
 * The box of one team name: `maxWidth` wide, centred on its anchor (or ending/starting there when right/left-aligned), with room for two
 * lines. One line puts its capitals' top on `y`, as the PSD; two lines are centred on the same middle.
 * @param {'home' | 'away'} side
 * @returns {{left: number, top: number, width: number, height: number}}
 */
export function teamNameBox(side, spec = text.teamName) {
  const { size, lineHeight, maxWidth } = spec;
  const line = lineHeight * size;
  // Capitals' middle in a line box: half the leading, the cap top, half the cap height.
  const capCentreInLine = ((lineHeight - 1) / 2) * size + capTop[spec.font] * size + (bebasCap * size) / 2;
  const capCentre = spec.y + (bebasCap * size) / 2;
  const offset = { right: maxWidth, center: maxWidth / 2, left: 0 }[spec.align[side]];
  const left = spec.x[side] - offset;
  return { left, top: capCentre - line / 2 - capCentreInLine, width: maxWidth, height: 2 * line };
}

/**
 * The red bar is symmetric about the canvas centre; at its mid-height (y 1866) its slanted ends are this far from it
 * (x 1078 and 2762).
 */
const barHalfSpan = 842;

/**
 * Crest boxes, centred on x/y; square crests fill the width and keep their ratio. 15% larger than the PSD (187×230).
 * Mirrored about the canvas centre with the box's inner edge `logoGap` px outside the bar's end, so both sides sit the
 * same distance from the bar whatever the logo: any further gap is the logo's own transparent margin.
 */
const logoWidth = 215;
const logoGap = 12;
const logoOffset = barHalfSpan + logoGap + logoWidth / 2;
export const logo = {
  width: logoWidth, height: 265, y: 1842,
  x: { home: canvas.width / 2 - logoOffset, away: canvas.width / 2 + logoOffset },
};

/** Saweria card bounds measured from the original artwork, in canvas pixels from the top-left. */
export const saweria = {
  card: { x: 285, y: 1796, width: 293, height: 337, radius: 20, padding: 19 },
};

/**
 * The red band starts at y=2040. Text scrolls in from the right canvas edge and out at the straight right
 * edge of the SAWERIA tab (x=624).
 */
export const donations = {
  x: 624, y: 2046, width: 3216, height: 120,
  font: 'bebas', weight: 400, size: 52, faux: 1, gap: 36, speed: 200,
};
