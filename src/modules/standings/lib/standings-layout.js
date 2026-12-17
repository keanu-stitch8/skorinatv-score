/** Geometry of /standings in artwork pixels, on the line-up artwork: title and panel edges match /lineup. */
export const artwork = { width: 1920, height: 1080 };
export const title = { top: 72, size: 56 };
export const subtitle = { top: 136, size: 22 };
export const panel = { top: 168, bottom: 48, side: 80, radius: 36, border: 2, padding: 24, paddingY: 10 };
export const header = { height: 44 };
/** `inset` leaves room for the 6 px zone bar at the left of a row. */
export const columns = { gap: 18, inset: 22, zone: 6, pos: 48, logo: 48, stat: 76, points: 96 };
export const type = { header: 18, team: 26, number: 34, points: 38 };
export const zoneColors = { up: '#22c55e', down: '#ef4444' };
/** Height left for rows: 864 panel − 4 border − 2×10 padding − 44 column header. */
export const rows = { area: 796, max: 56 };

/** Rows split the panel: 44 px for 18 teams, 56 px (the most) for a cup group of 7. */
export function rowHeight(count) {
  return count ? Math.min(rows.max, Math.floor(rows.area / count)) : rows.max;
}
