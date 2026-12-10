/**
 * Geometry of the score graphic (/score), in artwork pixels, from the designer's `021226 - SCORE 1920x1080.psd`:
 * its `home-score` and `away-score` text layers on an artwork that already carries the panel, team names and colon.
 */
export const artwork = { width: 1920, height: 1080 };

/**
 * Bebas Neue, solid white, standing on `baseline` (glyph top 456, bottom 652). The digits hug the colon (933–986):
 * home is right-aligned and away left-aligned so the glyphs end where the PSD's single digits do
 * (home 743–837, away 1092–1186), and "10" grows outwards. `x` is the PSD's single-digit centre, for the config guides.
 */
export const digits = {
  // Box edges: Bebas Neue's side bearing (~8 px) puts the glyph edge at 837 / 1092.
  edge: { home: 845, away: 1085 },
  x: { home: 794.6, away: 1143.6 },
  baseline: 647.7, fontSize: 268, faux: 3,
};

/** Bebas Neue's baseline in a `line-height: 1` box, in em (ascent 0.9, descent 0.3). */
export const bebasBaseline = 0.8;

/** Score panel of the mockup, used by the stand-in background and the config guides. */
export const panel = { left: 399, top: 243, width: 1122, height: 607 };

/**
 * Team names on the line of the PSD's names layer (Proxima Nova Extrabold 32.4 px, "vs" 22.1 px, glyphs 304–327),
 * hugging "vs" over the colon like the digits: home right-aligned to `edge.home`, away left-aligned to `edge.away`.
 * Montserrat ExtraBold stands in for Proxima Nova. Names wider than `maxWidth` (up to the crests) are squeezed.
 */
export const names = {
  baseline: 326, fontSize: 31, vsSize: 22.1, faux: 1,
  edge: { home: 930, away: 992 },
  maxWidth: 318,
};

/** Match status under the digits, in the same type: kickoff, period and clock, half-time, full-time. */
export const status = { baseline: 735, fontSize: 30, maxWidth: 700, faux: 1 };

/** Montserrat's baseline in a `line-height: 1` box, in em (ascent 0.968, descent 0.251). */
export const montserratBaseline = 0.8585;
