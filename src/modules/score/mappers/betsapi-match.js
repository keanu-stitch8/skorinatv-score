const statuses = {
  0: 'Scheduled', 3: 'FT', 4: 'Postponed', 5: 'Cancelled', 7: 'Suspended', 8: 'Cancelled', 10: 'Suspended', 99: 'Cancelled',
};

/**
 * BetsAPI already switches to md=1 at half-time. A stopped clock near FT is still live. At the scheduled kickoff it
 * marks the event in play before its timer starts (00:00, not running): that is still before kickoff.
 */
function period({ time_status, timer }, last) {
  if (time_status === '1') {
    if (timer?.tt === '0' && timer.md === 0 && timer.tm === 0 && !timer.ts) return 'Scheduled';
    return timer?.tt === '0' && timer.md === 1 && Number.isInteger(timer.tm) && timer.tm <= 45 ? 'HT' : 'LIVE';
  }
  return Object.hasOwn(statuses, time_status) ? statuses[time_status] : last?.status ?? 'Scheduled';
}

const boundaries = [0, 45, 90, 105, 120];
const noClock = { minute: null, clockStart: null, clockSeconds: null };

/**
 * liveClock selects the half from the base minute, but counts seconds from the actual elapsed time. A running timer
 * gives `clockStart`; a stopped one gives the time it stopped at (`clockSeconds`), so it still reads "67 : 12".
 */
function clock(timer, now) {
  const { md, tm, ts, tt } = timer ?? {};
  if (!Number.isInteger(md) || md < 0 || md > 3 || !Number.isInteger(tm) || tm < 0) return noClock;
  const start = boundaries[md];
  const end = boundaries[md + 1];
  return {
    minute: tm > end ? `${end}+${tm - end}` : String(Math.max(start + 1, tm)),
    clockStart: tt === '1' && Number.isInteger(ts) ? new Date(now - (tm * 60 + ts) * 1000).toISOString() : null,
    clockSeconds: tt !== '1' && Number.isInteger(ts) ? tm * 60 + ts : null,
  };
}

/** `has_lineup` from event/view: 1 once BetsAPI has the line-ups (about an hour before kickoff), else 0. */
function lineupState(value) {
  if (value === 1 || value === '1') return true;
  if (value === 0 || value === '0') return false;
  return null;
}

/** @returns {import('../types/scoreboard.js').LiveFixture | null} */
export function mapBetsapiMatch(event, id, previous, now = Date.now()) {
  if (!event || typeof id !== 'string' || event.id !== id) return null;
  const status = period(event, previous?.id === id ? previous : null);
  const score = /^(\d+)-(\d+)$/.exec(event.ss ?? '');
  return {
    id,
    home: score ? Number(score[1]) : null,
    away: score ? Number(score[2]) : null,
    status,
    ...(status === 'LIVE' ? clock(event.timer, now) : noClock),
    homeTeam: event.home?.name ?? null,
    awayTeam: event.away?.name ?? null,
    lineup: lineupState(event.has_lineup),
  };
}
