'use client';

import { cn } from 'cn';
import {
  ActivityIcon, CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, CirclePauseIcon, ClockAlertIcon, FlagIcon, HourglassIcon, TriangleAlertIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { providerLabel } from '@/modules/config/lib/match';
import { useLineup } from '@/modules/lineup/components/use-lineup';
import { lineupHealth, scoreHealth, statsHealth } from '@/modules/score/lib/source-health';
import { useScore } from '@/modules/score/components/use-score';
import { useStats } from '@/modules/stats/components/use-stats';

const look = {
  ok: { icon: CircleCheckIcon, tone: 'text-emerald-600 dark:text-emerald-400' },
  final: { icon: FlagIcon, tone: 'text-muted-foreground' },
  waiting: { icon: HourglassIcon, tone: 'text-muted-foreground' },
  warn: { icon: TriangleAlertIcon, tone: 'text-amber-700 dark:text-amber-300' },
  late: { icon: ClockAlertIcon, tone: 'text-amber-700 dark:text-amber-300' },
  paused: { icon: CirclePauseIcon, tone: 'text-amber-700 dark:text-amber-300' },
  error: { icon: CircleAlertIcon, tone: 'text-destructive' },
  off: { icon: CircleDashedIcon, tone: 'text-muted-foreground' },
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
  const { icon: Icon, tone } = look[health.state];
  return (
    <li className="grid gap-1 border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <p className="m-0 min-w-0 truncate text-sm font-semibold">
          {title}{source && <span className="font-normal text-muted-foreground"> · {source}</span>}
        </p>
        <Badge variant="outline" className={cn('shrink-0 gap-1.5', tone)}>
          <Icon className="size-3.5" aria-hidden="true" />{health.label}
        </Badge>
      </div>
      <div className="flex flex-wrap justify-between gap-x-3 text-xs text-muted-foreground">
        <span>{health.age ? `Berhasil ${health.age}` : health.state === 'off' ? '' : 'Belum pernah berhasil'}</span>
        {health.detail && health.state !== 'error' && <span>{health.detail}</span>}
      </div>
      {health.state === 'error' && (
        <p className="m-0 flex gap-1.5 text-xs text-destructive" role="status">
          <CircleAlertIcon className="mt-px size-3.5 shrink-0" aria-hidden="true" />{health.detail}
        </p>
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
    <GlassCard className={className}>
      <CardHeading icon={ActivityIcon} title="Status sumber">
        {issues > 0 && (
          <Badge variant="outline" className="gap-1.5 text-amber-700 dark:text-amber-300">
            <TriangleAlertIcon className="size-3.5" aria-hidden="true" />{issues} perlu dicek
          </Badge>
        )}
      </CardHeading>
      <ul className="m-0 list-none p-0">
        {rows.map((row) => <Row key={row.key} {...row} />)}
      </ul>
    </GlassCard>
  );
}
