/**
 * Geometry of /standings in artwork pixels, on the line-up artwork. The title starts under the Live Reaction logo at
 * the top right of every artwork (y 71–126), so the whole table sits lower than the /lineup panels.
 */
export const artwork = { width: 1920, height: 1080 };
export const title = { top: 150, size: 56 };
export const subtitle = { top: 216, size: 22 };
/** The panel sits centred between `top` and `bottom` (770 px), as tall as its rows. */
export const panel = { top: 262, bottom: 48, side: 80, radius: 36, border: 2, padding: 24, paddingY: 10 };
export const header = { height: 44 };
/** `inset` leaves room for the 6 px zone bar at the left of a row. */
export const columns = { gap: 18, inset: 22, zone: 6, pos: 56, stat: 84, points: 104 };
export const type = { header: 20, empty: 26 };
export const zoneColors = { up: '#22c55e', down: '#ef4444' };
/** Height left for rows: 770 − 4 border − 2×10 padding − 44 column header. */
export const rows = { area: 702, min: 39, max: 100 };

/** Rows fill the panel: 39 px for 18 teams, 100 px (the most) for a cup group of 7. */
export function rowHeight(count) {
  return count ? Math.min(rows.max, Math.floor(rows.area / count)) : rows.max;
}

/** Text and logo grow with the row, from the 39 px rows of an 18-team league to the 100 px rows of a cup group. */
export function rowType(height) {
  const t = Math.min(1, Math.max(0, (height - rows.min) / (rows.max - rows.min)));
  const size = (small, large) => Math.round(small + (large - small) * t);
  return { number: size(31, 56), team: size(24, 42), points: size(34, 62), logo: size(32, 80) };
}

/** Panel height for `count` rows, so it can be centred in the 770 px area. */
export function panelHeight(count, height) {
  return 2 * panel.border + 2 * panel.paddingY + header.height + count * height;
}
