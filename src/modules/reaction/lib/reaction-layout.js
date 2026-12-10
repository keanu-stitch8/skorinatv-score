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
    // The mockup sets the team names on a soft shadow.
    shadow: '0 5px 8px rgba(0, 0, 0, 0.5)',
  },
  score: { font: 'bebas', weight: 400, size: 138, y: 1813, maxWidth: 120, x: { home: 1847, away: 1990 }, faux: 2 },
  clock: { font: 'nunito', weight: 900, size: 32, y: 1746, maxWidth: 220, x: 1921 },
  period: { font: 'arial', weight: 700, size: 26, y: 1953, maxWidth: 250, x: 1921 },
};

/** Crest boxes, centred on x/y; images keep their ratio inside. */
export const logo = { width: 220, height: 270, y: 1842, x: { home: 928, away: 2902 } };

/** Saweria card bounds measured from the original artwork, in canvas pixels from the top-left. */
export const saweria = {
  card: { x: 285, y: 1796, width: 293, height: 337, radius: 20, padding: 19 },
};

/**
 * The red band starts at y=2040. Text scrolls out at the straight right edge of the SAWERIA tab (x=624),
 * and keeps 40 px before the right canvas edge.
 */
export const donations = {
  x: 624, y: 2046, width: 3176, height: 120,
  font: 'bebas', weight: 400, size: 52, faux: 1, gap: 36, speed: 200,
};
