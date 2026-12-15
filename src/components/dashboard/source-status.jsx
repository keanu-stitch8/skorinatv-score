'use client';

import { cn } from 'cn';
import {
  CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, CirclePauseIcon, ClockAlertIcon, FlagIcon, HourglassIcon, TriangleAlertIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { providerLabel } from '@/modules/config/lib/match';
import { useLineup } from '@/modules/lineup/components/use-lineup';
import { lineupHealth, scoreHealth, statsHealth } from '@/modules/score/lib/source-health';
import { useScore } from '@/modules/score/components/use-score';
import { useStats } from '@/modules/stats/components/use-stats';

const look = {
  ok: { icon: CircleCheckIcon, tone: 'ok' },
  final: { icon: FlagIcon, tone: 'off' },
  waiting: { icon: HourglassIcon, tone: 'off' },
  warn: { icon: TriangleAlertIcon, tone: 'warn' },
  late: { icon: ClockAlertIcon, tone: 'warn' },
  paused: { icon: CirclePauseIcon, tone: 'warn' },
  error: { icon: CircleAlertIcon, tone: 'error' },
  off: { icon: CircleDashedIcon, tone: 'off' },
};
const needsCheck = ['late', 'paused', 'error', 'warn'];

/** Re-renders every second so ages ("12 dtk lalu") count up. Null on the first render, so server and browser HTML match. */
function useNow() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Row({ title, source, health }) {
  const { icon, tone } = look[health.state];
  return (
    <li className="grid gap-1.5 border-t border-border py-4 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <p className="m-0 min-w-0 truncate text-[17px] font-bold">
          {title}{source && <span className="font-semibold text-muted-foreground"> · {source}</span>}
        </p>
        <StatusBadge tone={tone} icon={icon}>{health.label}</StatusBadge>
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-[15px] text-muted-foreground">
        <span>{health.stamp ?? (health.age ? `Berhasil ${health.age}` : health.state === 'off' ? '' : 'Belum pernah berhasil')}</span>
        {health.detail && health.state !== 'error' && <span>{health.detail}</span>}
      </div>
      {health.state === 'error' && (
        <div className="mt-2 rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4" role="status">
          <p className="m-0 text-base font-bold text-warn">Permintaan terakhir gagal</p>
          <p className="m-0 mt-1 text-sm text-foreground/90">{health.detail}</p>
        </div>
      )}
    </li>
  );
}

/**
 * Dashboard card with the health of the active match's score, stats and line-up sources: when each last answered,
 * errors, and "Telat" after three intervals without a successful read while the match is on.
 */
export function SourceStatus({ initialScore, initialStats, initialLineup, className }) {
  const { snapshot } = useScore(initialScore, { pauseWhenHidden: true });
  const { stats } = useStats(initialStats, { matchId: snapshot.match?.id, pauseWhenHidden: true });
  const lineup = useLineup(initialLineup, { pauseWhenHidden: true });
  const now = useNow();
  if (!snapshot.match || now === null) return null;

  const rows = [
    { key: 'score', title: 'Skor & jam', source: providerLabel[snapshot.source], health: scoreHealth(snapshot, now) },
    { key: 'stats', title: 'Statistik', source: providerLabel[stats.source], health: statsHealth(stats, snapshot.live ?? snapshot.score, now) },
    // A line-up read before the active match changed belongs to the previous match.
    lineup?.match?.id === snapshot.match.id
      ? { key: 'lineup', title: 'Lineup', source: providerLabel[lineup.source], health: lineupHealth(lineup, now) }
      : { key: 'lineup', title: 'Lineup', source: null, health: { state: 'waiting', label: 'Memuat', detail: null, age: null } },
  ];
  const issues = rows.filter((row) => needsCheck.includes(row.health.state)).length;

  return (
    <GlassCard className={cn('p-[26px]', className)}>
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Status sumber</h2>
        {issues > 0 ? <StatusBadge tone="warn" icon={TriangleAlertIcon}>{issues} perlu dicek</StatusBadge> : <StatusBadge tone="ok" icon={CircleCheckIcon}>Semua normal</StatusBadge>}
      </div>
      <ul className="m-0 list-none p-0">
        {rows.map((row) => <Row key={row.key} {...row} />)}
      </ul>
    </GlassCard>
  );
}
