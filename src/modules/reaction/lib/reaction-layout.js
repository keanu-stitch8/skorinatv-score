/**
 * Geometry of the designer's "SKORINA TV LIVE REACTION" PSD (Template_VMix_Transparant.psd), in its 3840×2160
 * pixels. `x` is the horizontal text anchor (centre by default), `y` the top of its glyphs.
 */
export const canvas = { width: 3840, height: 2160 };

export const fonts = { nunito: 'var(--font-nunito)', bebas: 'var(--font-bebas)', arial: 'Arial, Helvetica, sans-serif' };

/**
 * Top of capital letters below the top of a `line-height: 1` box, in em. PSD positions are glyph tops,
 * so text sits at `y - capTop * size`. Lined up against the mockup PNG.
 */
export const capTop = { nunito: 0.124, bebas: 0.1, arial: 0.13 };

export const hostX = [622, 1487, 2349, 3219];

/**
 * Every PSD text layer uses Photoshop's faux bold, which thickens and widens glyphs. `faux` (px) adds the same
 * amount of stroke and letter spacing; it is set where the mockup is visibly wider than the web font.
 */

export const text = {
  hostName: { font: 'nunito', weight: 900, size: 53, y: 1571, maxWidth: 400 },
  hostIg: { font: 'nunito', weight: 500, size: 32, y: 1632, maxWidth: 400, faux: 1 },
  teamName: {
    font: 'bebas', weight: 400, size: 74, y: 1844, maxWidth: 560, faux: 2,
    // Home is right-aligned to the score box and away is left-aligned.
    x: { home: 1668, away: 2169 },
    align: { home: 'right', away: 'left' },
    // A name too wide for one line breaks over two (`teamNameBox`), this many em apart, inside the red bar (y 1790–1942).
    lineHeight: 0.95,
    // The mockup sets the team names on a soft shadow.
    shadow: '0 5px 8px rgba(0, 0, 0, 0.5)',
  },
  score: { font: 'bebas', weight: 400, size: 138, y: 1813, maxWidth: 120, x: { home: 1847, away: 1990 }, faux: 2 },
  clock: { font: 'nunito', weight: 900, size: 32, y: 1746, maxWidth: 220, x: 1921 },
  period: { font: 'arial', weight: 700, size: 26, y: 1953, maxWidth: 250, x: 1921 },
};

/** Bebas Neue's cap height, in em. */
export const bebasCap = 0.7;

/**
 * The box of one team name: `maxWidth` wide, ending at the home anchor or starting at the away anchor, with room for two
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
  const left = spec.align[side] === 'right' ? spec.x[side] - maxWidth : spec.x[side];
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
