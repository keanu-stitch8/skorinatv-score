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

const minuteMs = 60_000;
/** Beyond this the feed most likely missed the end of the half, so no minute is better than "45+20". */
const maxAddedMinutes = 15;

/**
 * Match minute counted from the kickoff of the current half: `starttime` is the first-half kickoff and
 * `kickofTime` the second-half one (over an hour later in every match checked). A `kickofTime` close to
 * `starttime` is still the first half.
 */
function minute(data, now) {
  const first = Date.parse(data.starttime);
  const second = Date.parse(data.kickofTime);
  const secondHalf = second - first >= 40 * minuteMs;
  const played = Math.floor((now - (secondHalf ? second : first)) / minuteMs) + 1;
  if (!(played >= 1 && played <= 45 + maxAddedMinutes)) return null;
  const start = secondHalf ? 45 : 0;
  return played <= 45 ? String(start + played) : `${start + 45}+${played - 45}`;
}

/**
 * Live score from `vpertandingan/{id}`. team1 is the home side. MilkLife never sends a running clock
 * (`minutes`/`seconds` stay 0), so `minute` is computed from the kickoff times.
 * @returns {import('../types/scoreboard.js').LiveFixture | null}
 */
export function mapMilklifeMatch(payload, id, previous, now = Date.now()) {
  const data = payload?.status === 'success' ? payload.data : null;
  if (!data || typeof id !== 'string' || data.uid?.toLowerCase() !== id.toLowerCase()) return null;
  const last = previous?.id === id ? previous : null;
  const status = period(data, last);
  return {
    id,
    home: score(data.team1score),
    away: score(data.team2score),
    status,
    minute: status === 'LIVE' ? minute(data, now) : null,
    homeTeam: titleCase(data.team1_player),
    awayTeam: titleCase(data.team2_player),
  };
}
