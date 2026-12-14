/**
 * Geometry of the line-up graphics (/lineup and /lineup/cadangan), in artwork pixels. Both pages share every size, so the
 * starters and the bench read as one set. The page scales to any 16:9 input, such as the 3840×2160 LED.
 */
export const artwork = { width: 1920, height: 1080 };

export const title = { top: 72, size: 56 };

/** One panel per team, home on the left. */
export const panel = { top: 168, bottom: 48, side: 80, gap: 32, radius: 36, border: 2, padding: 24 };

export const header = { height: 120, crest: { width: 92, height: 100 }, gap: 20, name: 40, coach: 22 };

/** Columns of a player row. The position label spans its whole group, so it takes no height of its own. */
export const columns = { label: 168, number: 48, gap: 20 };
export const type = { label: 22, number: 42, name: 30 };

/** Height left for players: 864 panel − 120 header − 2×10 padding − 4 border. */
export const rows = { area: 720, max: 64 };

/** Row height shared by both teams, so their rows line up: 64 for 11 starters, down to 48 for a bench of 15. */
export const rowHeight = (counts) => Math.min(rows.max, Math.floor(rows.area / Math.max(1, ...counts)));
