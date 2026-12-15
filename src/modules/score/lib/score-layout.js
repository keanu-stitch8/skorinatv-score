/**
 * Geometry of the score graphic (/score), in artwork pixels. The artwork is only a background with the channel logo
 * at the top right; everything here is drawn by the page:
 *
 *     TEAM A                          TEAM B
 *     [logo]      [ 2 : 1 ]           [logo]
 *               second half · 67:12
 */
export const artwork = { width: 1920, height: 1080 };

/** Centres of the two team columns. */
export const teamX = { home: 360, away: 1560 };

/** Crest size on /score and /stats alike. */
export const crestSize = { width: 392, height: 472, shadow: '0 18px 22px rgba(0, 0, 0, .45)' };

/** Crest box under each team name. */
export const logo = { ...crestSize, y: 560 };

/** Team names over the crests, Montserrat ExtraBold. Wider names are squeezed. */
export const names = { baseline: 240, fontSize: 44, maxWidth: 600, faux: 1 };

/** Rounded border around the score only. */
export const panel = { left: 680, top: 386, width: 560, height: 296, radius: 44, border: 5 };

/** Bebas Neue, solid white, each number centred in its half of the panel so "10" still fits. */
export const digits = { x: { home: 813, away: 1107 }, baseline: 624, fontSize: 246, faux: 3 };

/** The two squares between the numbers. */
export const colon = { x: 960, y: [487, 581], size: 34, radius: 7 };

/**
 * Mockup look of the panel (docs/ux-review/mockups/score.html): the side ahead sits in a white box with a dark digit,
 * each digit has a bar in its team colour under it.
 */
export const leadBox = { inset: 20, width: 226, radius: 22 };
export const underline = { width: 180, height: 10, top: 634 };

/** "MENANG"/"UNGGUL" under the crest. */
export const result = { top: 830, fontSize: 26 };

/** Match status under the panel: kickoff, period and clock, half-time, full-time. */
export const status = { baseline: 735, fontSize: 30, maxWidth: 640, faux: 1 };

/** Baselines in a `line-height: 1` box, in em: Bebas Neue (ascent 0.9, descent 0.3), Montserrat (0.968, 0.251). */
export const bebasBaseline = 0.8;
export const montserratBaseline = 0.8585;
