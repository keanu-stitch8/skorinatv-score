/**
 * Geometry of the line-up graphics (/lineup and /lineup/cadangan), in artwork pixels. Both pages share every size, so the
 * starters and the bench read as one set. The page scales to any 16:9 input, such as the 3840×2160 LED.
 */
export const artwork = { width: 1920, height: 1080 };

export const title = { top: 72, size: 56 };

/** One panel per team, home on the left. */
export const panel = { top: 168, bottom: 48, side: 80, gap: 32, radius: 36, border: 2, padding: 24 };

const name = 40;
const coach = 22;
/** Text lines are 1.15 em tall; the crest is as tall as the team name and the coach line together (71 px). */
const lines = Math.round((name + coach) * 1.15);
export const header = { height: 120, crest: { width: Math.round(lines * 0.92), height: lines }, gap: 18, name, coach };

/**
 * Each position group starts with its label on a line of its own, then one row per player. A bench without positions
 * has no label line, so its numbers start at the panel's left edge like the starters'.
 */
export const columns = { number: 44, gap: 18 };
export const type = { label: 20, number: 34, name: 26 };

/** Height left for players: 864 panel − 120 header − 2×10 padding − 4 border. `heading` is one group label line. */
export const rows = { area: 720, heading: 36, max: 56 };

/**
 * Row height shared by both teams, so their rows line up: what is left after the group labels, split over the players
 * of the longer list. 52 for 11 starters in 4 groups, 48 for a bench of 15, at most 56.
 * @param {Array<Array<{label: string, players: unknown[]}>>} teams each team's position groups
 */
export function rowHeight(teams) {
  const fit = teams.map((groups) => {
    const headings = groups.filter((group) => group.label).length;
    const players = groups.reduce((sum, group) => sum + group.players.length, 0);
    return players ? (rows.area - headings * rows.heading) / players : rows.max;
  });
  return Math.min(rows.max, Math.floor(Math.min(rows.max, ...fit)));
}
