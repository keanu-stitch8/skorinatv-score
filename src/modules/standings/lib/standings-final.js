/**
 * Whether a table already holds the active match: both its teams (the highlighted rows) have played one more than
 * before full-time.
 */

/** `{teamId: played}` of the match's two teams, or null when the table does not show both. */
export function playedOf(standings) {
  const rows = standings?.rows?.filter((row) => row.highlight) ?? [];
  if (rows.length !== 2) return null;
  return Object.fromEntries(rows.map((row) => [String(row.teamId ?? row.team), row.played]));
}

/** The count to keep from before full-time: the lower of each team's, so a table updated during the match does not count. */
export function playedBefore(kept, read) {
  if (!kept || !read) return kept ?? read ?? null;
  const keys = Object.keys(read);
  if (keys.some((team) => !(team in kept))) return read;
  return Object.fromEntries(keys.map((team) => [team, Math.min(kept[team], read[team])]));
}

/** True once every team counted before full-time has played more in `standings`. */
export function includesMatch(before, standings) {
  const now = playedOf(standings);
  if (!before || !now) return false;
  const teams = Object.keys(before);
  return teams.length === 2 && teams.every((team) => now[team] > before[team]);
}
