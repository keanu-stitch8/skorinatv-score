/** Geometry of /standings in artwork pixels, on the line-up artwork: title and panel area match /lineup. */
export const artwork = { width: 1920, height: 1080 };
export const title = { top: 72, size: 56 };
export const subtitle = { top: 136, size: 22 };
/** The panel sits centred between `top` and `bottom` (864 px), as tall as its rows. */
export const panel = { top: 168, bottom: 48, side: 80, radius: 36, border: 2, padding: 24, paddingY: 10 };
export const header = { height: 44 };
/** `inset` leaves room for the 6 px zone bar at the left of a row. */
export const columns = { gap: 18, inset: 22, zone: 6, pos: 56, stat: 84, points: 104 };
export const type = { header: 20, empty: 26 };
export const zoneColors = { up: '#22c55e', down: '#ef4444' };
/** Height left for rows: 864 − 4 border − 2×10 padding − 44 column header. */
export const rows = { area: 796, min: 44, max: 100 };

/** Rows fill the panel: 44 px for 18 teams, 100 px (the most) for a cup group of 7. */
export function rowHeight(count) {
  return count ? Math.min(rows.max, Math.floor(rows.area / count)) : rows.max;
}

/** Text and logo grow with the row, from the 44 px rows of an 18-team league to the 100 px rows of a cup group. */
export function rowType(height) {
  const t = Math.min(1, Math.max(0, (height - rows.min) / (rows.max - rows.min)));
  const size = (small, large) => Math.round(small + (large - small) * t);
  return { number: size(34, 56), team: size(26, 42), points: size(38, 62), logo: size(36, 80) };
}

/** Panel height for `count` rows, so it can be centred in the 864 px area. */
export function panelHeight(count, height) {
  return 2 * panel.border + 2 * panel.paddingY + header.height + count * height;
}
