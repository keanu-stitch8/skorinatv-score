'use client';

import { cn } from 'cn';
import { CircleAlertIcon, ClockIcon, ExternalLinkIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { defaultColors, providerLabel } from '../../config/lib/match';
import { useScore } from '../../score/components/use-score';
import { statsHealth } from '../../score/lib/source-health';
import { statBars, statLeader, statShare, statText, statsView } from '../lib/stats';
import { useStats } from './use-stats';

const cardColors = { yellow: '#ffd21f', red: '#ff1f2d' };

const shown = 5;

/** One side's bar, growing from the middle of the card outwards. */
function Bar({ share, color, side }) {
  return (
    <div className={cn('flex h-1.5 overflow-hidden rounded-full bg-foreground/10', side === 'home' && 'justify-end')} aria-hidden="true">
      {share > 0 && <span className="h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${share * 100}%`, background: color }} />}
    </div>
  );
}

/** Same rules as the /stats graphic: `statBars` for the bars, `statLeader` for the bolder side. */
function StatRow({ row, values, colors }) {
  const split = row.kind === 'split';
  const home = split ? values.home[row.layer] : values.home;
  const away = split ? values.away[row.layer] : values.away;
  const known = home != null && away != null;
  const [homeShare, awayShare] = split
    ? (known ? statShare(home, away) : [0, 0])
    : (() => { const bars = statBars(row, home, away); return bars ? [bars.home, bars.away] : [0, 0]; })();
  const leftText = split ? (known ? `${home}%` : '–') : statText(row, home);
  const rightText = split ? (known ? `${away}%` : '–') : statText(row, away);
  const leader = split ? (known && home !== away ? (home > away ? 'home' : 'away') : null) : statLeader(row, home, away);

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_52px_minmax(0,1.3fr)_52px_minmax(0,1fr)] items-center gap-3 border-t border-border py-2.5" aria-label={`${row.label}: ${leftText} lawan ${rightText}`}>
      {row.icon ? <span /> : <Bar share={homeShare} color={colors.home} side="home" />}
      <span className={cn('text-center text-lg tabular-nums', leader === 'home' ? 'font-extrabold' : 'font-semibold text-foreground/85')} aria-hidden="true">{leftText}</span>
      <span className="flex items-center justify-center gap-1.5 truncate text-center text-[15px]" aria-hidden="true">
        {row.icon && <span className="inline-block h-3.5 w-2.5 rounded-[2px]" style={{ background: cardColors[row.icon] }} />}
        {row.label}
      </span>
      <span className={cn('text-center text-lg tabular-nums', leader === 'away' ? 'font-extrabold' : 'font-semibold text-foreground/85')} aria-hidden="true">{rightText}</span>
      {row.icon ? <span /> : <Bar share={awayShare} color={colors.away} side="away" />}
    </li>
  );
}

/** Re-renders every second so the data age counts up. Null on the first render, so server and browser HTML match. */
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

const ageTone = { ok: 'ok', final: 'off', waiting: 'off', late: 'warn', error: 'error', off: 'off' };

/**
 * "Statistik utama" under the scoreboard: the first rows of the /stats graphic, home on the left, with the age of the
 * data. "Lihat semua" opens the rest. Refreshes with the stats source while the tab is visible.
 */
export function StatsPreview({ initialScore, initialStats, className }) {
  const { snapshot } = useScore(initialScore, { pauseWhenHidden: true });
  const { stats, connectionError } = useStats(initialStats, { matchId: snapshot.match?.id, pauseWhenHidden: true });
  const [all, setAll] = useState(false);
  const now = useNow();
  const { match } = snapshot;
  if (!match) return null;

  const colors = { home: match.homeColor ?? defaultColors.home, away: match.awayColor ?? defaultColors.away };
  const source = stats.source;
  const { stats: values, rows } = statsView(stats);
  const health = now === null ? null : statsHealth(stats, snapshot.live ?? snapshot.score, now);
  const error = connectionError || stats.error;

  return (
    <GlassCard className={cn('p-[26px]', className)}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="m-0 text-[22px] font-bold tracking-[-0.01em]">Statistik utama</h2>
        {source && health && (
          <StatusBadge tone={connectionError ? 'error' : ageTone[health.state]} icon={ClockIcon}>
            {health.stamp ?? (health.age ? `Data ${health.age}` : health.label)}{source ? ` · ${providerLabel[source]}` : ''}
          </StatusBadge>
        )}
        <div className="ml-auto flex gap-1">
          {rows.length > shown && (
            <Button type="button" variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll((value) => !value)}>
              {all ? 'Ringkas' : `Lihat semua (${rows.length})`}
            </Button>
          )}
          <Button asChild variant="ghost" size="sm">
            <a href="/stats" target="_blank" rel="noreferrer">Grafik<ExternalLinkIcon aria-hidden="true" /></a>
          </Button>
        </div>
      </div>

      {!source && !stats.pending ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
          <p className="m-0 text-sm text-muted-foreground">Laga ini belum punya sumber statistik. Pilih ESPN, MilkLife, ASEAN United FC, BetsAPI, atau ileague.id di pengaturan laga.</p>
          <Button asChild variant="outline" size="sm"><Link href="/config">Atur sumber</Link></Button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 pb-2 text-[15px] font-semibold">
            <span className="flex min-w-0 items-center gap-2"><span className="size-3 shrink-0 rounded-[3px]" style={{ background: colors.home }} aria-hidden="true" /><span className="truncate">{match.homeName}</span></span>
            <span className="text-sm font-normal text-muted-foreground">{stats.available ? '' : '– Belum ada data'}</span>
            <span className="flex min-w-0 items-center justify-end gap-2"><span className="truncate">{match.awayName}</span><span className="size-3 shrink-0 rounded-[3px]" style={{ background: colors.away }} aria-hidden="true" /></span>
          </div>
          <ul className="m-0 list-none p-0">
            {(all ? rows : rows.slice(0, shown)).map((row) => <StatRow key={row.layer} row={row} values={values} colors={colors} />)}
          </ul>
          {error && (
            <p className="m-0 mt-3 flex gap-2 text-sm text-destructive" role="status">
              <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}
            </p>
          )}
        </>
      )}
    </GlassCard>
  );
}
