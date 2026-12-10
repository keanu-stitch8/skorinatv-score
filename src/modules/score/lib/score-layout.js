/**
 * Geometry of the score graphic (/score), in artwork pixels, from the designer's `021226 - SCORE 1920x1080.psd`:
 * its `home-score` and `away-score` text layers on an artwork that already carries the panel, team names and colon.
 */
export const artwork = { width: 1920, height: 1080 };

/** Bebas Neue, solid white, centred on `x`, standing on `baseline` (glyph top 456, bottom 652). */
export const digits = { x: { home: 794.6, away: 1143.6 }, baseline: 647.7, fontSize: 268, faux: 3 };

/** Bebas Neue's baseline in a `line-height: 1` box, in em (ascent 0.9, descent 0.3). */
export const bebasBaseline = 0.8;

/** Score panel and team-name line of the mockup, used by the stand-in background and the config guides. */
export const panel = { left: 399, top: 243, width: 1122, height: 607 };
export const namesY = 316;
