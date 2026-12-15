'use client';

import { cn } from 'cn';
import { ChartColumnIcon, CircleAlertIcon, ExternalLinkIcon } from 'lucide-react';
import Link from 'next/link';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { defaultColors, providerLabel } from '../../config/lib/match';
import { useScore } from '../../score/components/use-score';
import { statBars, statLeader, statShare, statText, statsView } from '../lib/stats';
import { useStats } from './use-stats';

const cardColors = { yellow: '#ffd21f', red: '#ff1f2d' };

/** One side's value; the side ahead is tinted in its team colour. */
function Value({ text, lead, color, align }) {
  return (
    <span
      className={cn('min-w-8 rounded-md px-1.5 py-0.5 text-base font-semibold tabular-nums', align === 'right' ? 'text-right' : 'text-left')}
      style={lead ? { color, background: `color-mix(in oklab, ${color} 16%, transparent)` } : undefined}
    >
      {text}
    </span>
  );
}

function Possession({ row, home, away, colors }) {
  const known = home != null && away != null;
  const [share] = statShare(home, away);
  return (
    <div>
      <p className="m-0 mb-1.5 text-center text-xs text-muted-foreground">{row.label}</p>
      <div className="flex h-7 overflow-hidden rounded-full bg-secondary text-sm font-semibold text-white">
        {known ? (
          <>
            <div className="flex items-center pl-3 transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${share * 100}%`, background: colors.home }}>{home}%</div>
            <div className="flex flex-1 items-center justify-end pr-3" style={{ background: colors.away }}>{away}%</div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-between px-3 text-muted-foreground"><span>–</span><span>–</span></div>
        )}
      </div>
    </div>
  );
}

/** Same rules as the /stats graphic: `statBars` for the bar, `statLeader` for the tinted side. */
function StatRow({ row, home, away, colors }) {
  const bars = statBars(row, home, away);
  const [ls, rs] = bars ? [bars.home, bars.away] : [0, 0];
  const leader = statLeader(row, home, away);
  const leftText = statText(row, home);
  const rightText = statText(row, away);

  return (
    <div aria-label={`${row.label}: ${leftText} lawan ${rightText}`}>
      <div className="flex items-center gap-2" aria-hidden="true">
        <Value text={leftText} lead={leader === 'home'} color={colors.home} />
        <span className="flex min-w-0 flex-1 items-center justify-center gap-1.5 truncate text-center text-xs text-muted-foreground">
          {row.icon && <span className="inline-block h-3 w-2 rounded-[2px]" style={{ background: cardColors[row.icon] }} />}
          {row.label}
        </span>
        <Value text={rightText} lead={leader === 'away'} color={colors.away} align="right" />
      </div>
      {!row.icon && <div className="relative mt-1 h-1.5 rounded-full bg-secondary" aria-hidden="true">
        {ls > 0 && <span className="absolute top-0 right-[calc(50%+2px)] h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `calc(${ls * 50}% - 2px)`, background: colors.home }} />}
        {rs > 0 && <span className="absolute top-0 left-[calc(50%+2px)] h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `calc(${rs * 50}% - 2px)`, background: colors.away }} />}
      </div>}
    </div>
  );
}

function stateOf(stats, connectionError) {
  if (stats.pending) return { label: 'Memuat', tone: 'text-muted-foreground' };
  if (connectionError || stats.error) return { label: 'Perlu dicek', tone: 'text-destructive' };
  if (stats.available) return { label: 'Tersambung', tone: 'text-emerald-500' };
  return { label: 'Menunggu kickoff', tone: 'text-muted-foreground' };
}

/**
 * Operator preview of the statistics under the scoreboard: the same rows as the /stats graphic, home
 * on the left. Refreshes with the stats source while the tab is visible.
 */
export function StatsPreview({ initialScore, initialStats, className }) {
  const { snapshot } = useScore(initialScore, { pauseWhenHidden: true });
  const { stats, connectionError } = useStats(initialStats, { matchId: snapshot.match?.id, pauseWhenHidden: true });
  const { match } = snapshot;
  if (!match) return null;

  const colors = { home: match.homeColor ?? defaultColors.home, away: match.awayColor ?? defaultColors.away };
  const source = stats.source;
  const { stats: values, rows } = statsView(stats);
  const state = stateOf(stats, connectionError);
  const error = connectionError || stats.error;

  return (
    <GlassCard className={className}>
      <CardHeading icon={ChartColumnIcon} title={source ? `Statistik · ${providerLabel[source]}` : 'Statistik'}>
        {source && (
          <Badge variant="outline" className={cn('gap-1.5', state.tone)}>
            <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{state.label}
          </Badge>
        )}
        <Button asChild variant="ghost" size="sm" className="rounded-full">
          <a href="/stats" target="_blank" rel="noreferrer">Grafik<ExternalLinkIcon aria-hidden="true" /></a>
        </Button>
      </CardHeading>

      {!source && !stats.pending ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
          <p className="m-0 text-sm text-muted-foreground">Laga ini belum punya sumber statistik. Pilih ESPN, MilkLife, ASEAN United FC, atau BetsAPI di pengaturan laga.</p>
          <Button asChild variant="outline" size="sm" className="rounded-full"><Link href="/config">Atur sumber</Link></Button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between gap-3 text-sm font-semibold">
            <span className="flex min-w-0 items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ background: colors.home }} aria-hidden="true" /><span className="truncate">{match.homeName}</span></span>
            <span className="flex min-w-0 items-center gap-2"><span className="truncate">{match.awayName}</span><span className="size-2.5 shrink-0 rounded-full" style={{ background: colors.away }} aria-hidden="true" /></span>
          </div>
          <div className="grid gap-y-3">
            {rows.map((row) => (row.kind === 'split'
              ? <Possession key={row.layer} row={row} home={values.home[row.layer]} away={values.away[row.layer]} colors={colors} />
              : <StatRow key={row.layer} row={row} home={values.home} away={values.away} colors={colors} />))}
          </div>
          {source && !stats.available && !error && (
            <p className="m-0 mt-4 text-xs text-muted-foreground">Statistik {providerLabel[source]} muncul setelah kickoff. Sebelum itu semua nilai tampil &quot;–&quot;.</p>
          )}
          {error && (
            <p className="m-0 mt-4 flex gap-2 text-sm text-destructive" role="status">
              <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{error}
            </p>
          )}
        </>
      )}
    </GlassCard>
  );
}
