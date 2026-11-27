/** "PAPUA NEW GUINEA" → "Papua New Guinea". MilkLife sends team names in capitals. */
export function titleCase(name) {
  if (typeof name !== 'string' || !name.trim()) return null;
  return name.trim().toLowerCase().replace(/\s+/g, ' ').replace(/(^|[\s(-])(\p{L})/gu, (_, gap, letter) => gap + letter.toUpperCase());
}

function score(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** MilkLife `status`: 0 not started, 5 running, 6 finished. `isBreak` marks half-time while running. */
function period(data, last) {
  if (data.status === 0) return 'Scheduled';
  if (data.status === 5) return data.isBreak === 1 ? 'HT' : 'LIVE';
  if (data.status === 6) return data.team1_penalty_score > 0 || data.team2_penalty_score > 0 ? 'PENS' : 'FT';
  return last?.status ?? 'Scheduled';
}

/**
 * Live score from `vpertandingan/{id}`. team1 is the home side. MilkLife never sends a running clock
 * (`minutes`/`seconds` stay 0), so `minute` is always null.
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapMilklifeMatch(payload, id, previous) {
  const data = payload?.status === 'success' ? payload.data : null;
  if (!data || typeof id !== 'string' || data.uid?.toLowerCase() !== id.toLowerCase()) return null;
  const last = previous?.id === id ? previous : null;
  return {
    id,
    home: score(data.team1score),
    away: score(data.team2score),
    status: period(data, last),
    minute: null,
    homeTeam: titleCase(data.team1_player),
    awayTeam: titleCase(data.team2_player),
  };
}
