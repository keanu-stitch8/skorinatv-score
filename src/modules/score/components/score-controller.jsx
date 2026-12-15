'use client';

import { cn } from 'cn';
import { CalendarDaysIcon, CircleAlertIcon, KeyboardIcon, LockIcon, RadioIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Switch } from '@/components/shadcn/switch';
import { ScoreButton } from '@/components/shadcn-extend/operator-controls';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { defaultColors, providerLabel } from '../../config/lib/match';
import { manualPeriods, periods } from '../lib/periods';
import { QuotaCard } from './quota-card';
import { useLiveClock } from './use-live-clock';
import { useScore, useScoreControl } from './use-score';

const sides = [
  { side: 'home', plus: '1', minus: '3' },
  { side: 'away', plus: '2', minus: '4' },
];

const timeFormat = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function useShortcuts(send, enabled) {
  useEffect(() => {
    if (!enabled) return undefined;
    function handleKey(event) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        event.target.closest?.('input, textarea, select, [contenteditable], [role="combobox"], [role="listbox"], [role="dialog"]')) return;
      const control = sides.find(({ plus, minus }) => event.key === plus || event.key === minus);
      if (!control) return;
      event.preventDefault();
      send({ type: 'adjust', side: control.side, delta: event.key === control.plus ? 1 : -1 });
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [send, enabled]);
}

const idLabel = { sportapi: 'ID fixture', espn: 'ID event', milklife: 'ID laga', asean: 'ID laga', betsapi: 'ID event' };
const feedNote = {
  betsapi: 'Detik mengikuti jam BetsAPI. Saat jam berhenti, hanya menit yang tampil.',
  espn: 'Menit dari ESPN bisa kosong saat live.',
  milklife: 'Menit dan detik dihitung dari jam mulai babak di MilkLife, bisa selisih sedikit dari jam wasit. Tekan HT bila HT tidak terbaca.',
  asean: 'Skor dicek tiap 5 detik. Tanpa menit, dan HT/FT dari situs bisa telat hingga 5 menit: tekan HT/FT sendiri bila perlu.',
};

function StatusPill({ score }) {
  const live = score.status === 'LIVE';
  return (
    <span className={cn('inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-medium', live ? 'bg-primary/15 text-primary' : 'bg-secondary text-muted-foreground')}>
      {live && (
        <span className="relative flex size-2" aria-hidden="true">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60 motion-reduce:animate-none" />
          <span className="relative inline-flex size-2 rounded-full bg-current" />
        </span>
      )}
      {periods[score.status] ?? score.status}
    </span>
  );
}

function LiveClock({ score }) {
  const clock = useLiveClock(score);
  if (!clock) return null;
  return (
    <p className="m-0 flex items-baseline gap-2">
      <span className="text-sm text-muted-foreground">{clock.half}</span>
      <span className="text-xl font-semibold tabular-nums">{clock.time}</span>
      {clock.added && <span className="text-base font-semibold text-primary tabular-nums">{clock.added}</span>}
    </p>
  );
}

function TeamSide({ name, color, label, plus, minus, side, busy, locked, send, align }) {
  const right = align === 'right';
  return (
    <div className={cn('flex min-w-0 flex-col gap-3', right ? 'items-end text-right' : 'items-start')}>
      <div className={cn('flex min-w-0 items-center gap-2.5', right && 'flex-row-reverse')}>
        <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="m-0 line-clamp-2 text-lg leading-tight font-semibold sm:text-xl">{name}</h2>
          <p className="m-0 text-xs text-muted-foreground">{label}</p>
        </div>
      </div>
      <div className={cn('grid w-full max-w-56 grid-cols-2 gap-2', right && 'justify-self-end')}>
        <ScoreButton label={`Kurangi skor ${name}`} shortcut={minus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: -1 })} />
        <ScoreButton increment label={`Tambah gol ${name}`} shortcut={plus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: 1 })} />
      </div>
    </div>
  );
}

/** The score as the viewer reads it, home on the left, with the score controls under each team. */
function ScoreboardCard({ snapshot, busy, send }) {
  const { match, score, mode, canAuto, source } = snapshot;
  const auto = mode === 'auto';
  const teams = {
    home: { name: match.homeName, color: match.homeColor ?? defaultColors.home, label: 'Kandang' },
    away: { name: match.awayName, color: match.awayColor ?? defaultColors.away, label: 'Tandang' },
  };

  return (
    <GlassCard className="bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_16%,transparent),var(--card)_55%)]">
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
        <CalendarDaysIcon className="size-4 text-primary" aria-hidden="true" />
        <span className="font-semibold text-foreground">{match.competition || 'Pertandingan'}</span>
        <span>{match.kickoffLabel}</span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 sm:gap-6">
        <TeamSide side="home" plus="1" minus="3" busy={busy} locked={auto} send={send} {...teams.home} />
        <div className="flex flex-col items-center gap-3">
          <div className="flex items-center gap-2 text-[clamp(3.5rem,8vw,6.5rem)] leading-none font-semibold tabular-nums sm:gap-4" aria-live="polite" aria-label={`${match.homeName} ${score.home ?? '–'}, ${match.awayName} ${score.away ?? '–'}`}>
            <span>{score.home ?? '–'}</span>
            <span className="text-[0.5em] text-muted-foreground" aria-hidden="true">–</span>
            <span>{score.away ?? '–'}</span>
          </div>
          <StatusPill score={score} />
          <LiveClock score={score} />
        </div>
        <TeamSide side="away" plus="2" minus="4" align="right" busy={busy} locked={auto} send={send} {...teams.away} />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-border pt-4 text-sm">
        {!source ? (
          <>
            <KeyboardIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="m-0 flex-1 text-muted-foreground">Skor diisi manual. Tombol 1/2 menambah gol, 3/4 mengurangi.</p>
            <Button asChild variant="outline" size="sm" className="rounded-full"><Link href="/config">Pengaturan laga</Link></Button>
          </>
        ) : auto ? (
          <>
            <LockIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="m-0 flex-1 text-muted-foreground">Skor mengikuti {providerLabel[source]}. Tombol skor dan shortcut terkunci.</p>
            <Button type="button" variant="outline" size="sm" className="rounded-full" disabled={busy} onClick={() => send({ type: 'hold' })}>Ubah manual</Button>
          </>
        ) : (
          <>
            <KeyboardIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="m-0 flex-1 text-muted-foreground">Mode manual: skor tidak lagi mengikuti {providerLabel[source]}. Tombol 1/2 menambah gol, 3/4 mengurangi.</p>
            <Button type="button" size="sm" className="rounded-full" disabled={busy || !canAuto} onClick={() => send({ type: 'auto' })}>Kembali ke otomatis</Button>
          </>
        )}
      </div>
    </GlassCard>
  );
}

function FeedCard({ snapshot, connectionError, busy, send, className }) {
  const { live, polling, checkedAt, interval, error, source } = snapshot;
  const label = providerLabel[source];
  const feedError = connectionError || (polling ? error : null);
  const state = connectionError ? 'Offline' : !polling ? 'Berhenti' : error ? 'Perlu dicek' : checkedAt ? 'Tersambung' : 'Menunggu';

  return (
    <GlassCard className={className}>
      <CardHeading icon={RadioIcon} title={`Feed ${label}`}>
        <Switch checked={polling} disabled={busy} onCheckedChange={(enabled) => send({ type: 'polling', enabled })} aria-label={`Polling ${label}`} />
      </CardHeading>
      <Badge variant="outline" className={cn('gap-1.5', feedError ? 'text-destructive' : polling && checkedAt && 'text-emerald-500')}>
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{state}
      </Badge>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div className="col-span-2"><dt className="text-xs text-muted-foreground">Laga di {label}</dt><dd className="m-0 mt-0.5 font-medium">{live?.homeTeam ? `${live.homeTeam} vs ${live.awayTeam}` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Cek terakhir</dt><dd className="m-0 mt-0.5 font-medium tabular-nums">{checkedAt ? `${timeFormat.format(new Date(checkedAt))} WIB` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Interval live</dt><dd className="m-0 mt-0.5 font-medium">{interval} detik</dd></div>
        {/* has_lineup speaks for BetsAPI's own line-up only; an aseanutdfc.com line-up is checked on /lineup. */}
        {source === 'betsapi' && snapshot.match?.lineupSource === 'betsapi' && (
          <div className="col-span-2"><dt className="text-xs text-muted-foreground">Lineup</dt><dd className="m-0 mt-1">
            <Badge variant="outline" className={cn('gap-1.5', live?.lineup && 'text-emerald-500')}>
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{live?.lineup ? 'Available' : live?.lineup === false ? 'Not available' : '—'}
            </Badge>
          </dd></div>
        )}
        <div className="col-span-2"><dt className="text-xs text-muted-foreground">{idLabel[source]}</dt><dd className="m-0 mt-0.5 truncate font-mono text-xs text-muted-foreground" title={live?.id ? String(live.id) : undefined}>{live?.id ?? '—'}</dd></div>
      </dl>
      {feedNote[source] && <p className="m-0 mt-3 text-xs text-muted-foreground">{feedNote[source]}</p>}
      {feedError && (
        <p className="m-0 mt-3 flex gap-2 text-sm text-destructive" role="status">
          <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{feedError}
        </p>
      )}
    </GlassCard>
  );
}

/**
 * In auto mode a status button takes the score off the feed, so it asks for a second click within 4 seconds: one stray
 * click must not stop following the feed.
 */
function useArmed() {
  const [armed, setArmed] = useState(null);
  useEffect(() => {
    if (!armed) return undefined;
    const timer = setTimeout(() => setArmed(null), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return [armed, setArmed];
}

function StatusCard({ snapshot, busy, send, className }) {
  const { score, mode } = snapshot;
  const auto = mode === 'auto';
  const selected = manualPeriods.includes(score.status) ? score.status : null;
  const [armed, setArmed] = useArmed();

  function choose(period) {
    if (auto && armed !== period) {
      setArmed(period);
      return;
    }
    setArmed(null);
    send({ type: 'period', status: period });
  }

  return (
    <GlassCard className={className}>
      <CardHeading icon={TrophyIcon} title="Status">
        <Badge variant={mode === 'manual' ? 'default' : 'secondary'}>{mode === 'manual' ? 'Manual' : 'Otomatis'}</Badge>
      </CardHeading>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1 sm:grid-cols-4" role="group" aria-label="Status pertandingan">
        {manualPeriods.map((period) => (
          <button
            key={period}
            type="button"
            disabled={busy}
            aria-pressed={selected === period}
            onClick={() => choose(period)}
            className={cn(
              'rounded-xl px-2 py-2 text-sm transition-colors',
              armed === period ? 'bg-destructive text-white' : selected === period ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {armed === period ? 'Klik lagi' : periods[period]}
          </button>
        ))}
      </div>
      <p className="m-0 mt-3 text-xs text-muted-foreground" role={armed ? 'status' : undefined}>
        {armed
          ? `Klik "${periods[armed]}" sekali lagi untuk pindah ke manual: skor tidak lagi mengikuti ${providerLabel[snapshot.source]} sampai "Kembali ke otomatis".`
          : auto
            ? `Status mengikuti ${providerLabel[snapshot.source]}. Mengubah status butuh dua klik dan memindahkan skor ke mode manual.`
            : `Status dipilih operator.${score.clockStart ? ' Jam dari feed tetap berjalan sampai status diganti.' : ''}`}
      </p>
    </GlassCard>
  );
}

function EmptyState() {
  return (
    <GlassCard className="mx-auto max-w-md text-center">
      <h1 className="m-0 text-xl font-semibold">Belum ada pertandingan aktif</h1>
      <p className="m-0 mt-2 text-sm text-muted-foreground">Buat laga, lalu jadikan aktif untuk mulai mengontrol skor.</p>
      <Button asChild className="mt-5 rounded-full"><Link href="/config/baru">Buat pertandingan</Link></Button>
    </GlassCard>
  );
}

/**
 * Operator home: match status, the scoreboard with its controls and the statistics preview (`stats`, rendered
 * by the page so this module does not depend on the stats module) on the left; the source status (`status`, also
 * from the page), quota and feed on the right.
 * @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot, stats?: import('react').ReactNode, status?: import('react').ReactNode}} props
 */
export function ScoreController({ initial, stats, status }) {
  const { snapshot, connectionError } = useScore(initial, { pauseWhenHidden: true });
  const { send, busy, actionError } = useScoreControl();
  const { match, mode, storageError } = snapshot;
  // In auto mode the score follows the feed, so score buttons and shortcuts stay off until the operator picks Manual.
  useShortcuts(send, Boolean(match) && mode !== 'auto');

  if (!match) return <EmptyState />;

  const controlError = actionError || storageError;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      <h1 className="sr-only">Kontrol skor {match.homeName} vs {match.awayName}</h1>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
        <StatusCard snapshot={snapshot} busy={busy} send={send} />
        <ScoreboardCard snapshot={snapshot} busy={busy} send={send} />
        {controlError && <p className="m-0 text-sm text-destructive" role="status">{controlError}</p>}
        {stats}
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:col-span-4">
        {status}
        {(snapshot.source === 'sportapi' || snapshot.source === 'betsapi') && <QuotaCard snapshot={snapshot} />}
        {snapshot.source && <FeedCard snapshot={snapshot} connectionError={connectionError} busy={busy} send={send} />}
      </div>
    </div>
  );
}
