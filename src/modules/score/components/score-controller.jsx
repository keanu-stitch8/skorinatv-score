'use client';

import { cn } from 'cn';
import {
  ChevronDownIcon, CircleAlertIcon, KeyboardIcon, LockIcon, MinusIcon, MonitorPlayIcon, PencilIcon, PlusIcon, RotateCcwIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Kbd } from '@/components/shadcn/kbd';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { Switch } from '@/components/shadcn/switch';
import { GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { TeamCrest } from '../../config/components/team-crest';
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

const halfNames = { '1ST': 'Babak pertama', '2ND': 'Babak kedua', ET1: 'Perpanjangan 1', ET2: 'Perpanjangan 2' };

/** Match clock under the score: "67:12" and the half, or the status when the ball is not rolling. */
function ClockBlock({ score }) {
  const clock = useLiveClock(score);
  return (
    <div className="grid justify-items-center gap-1">
      {clock && (
        <p className="m-0 flex items-baseline gap-1.5 text-[30px] leading-none font-bold tabular-nums">
          {clock.time}{clock.added && <span className="text-lg text-primary">{clock.added}</span>}
        </p>
      )}
      <p className="m-0 text-[13px] font-bold tracking-[0.12em] text-muted-foreground uppercase">
        {clock ? halfNames[clock.half] ?? clock.half : periods[score.status] ?? score.status}
      </p>
    </div>
  );
}

function AdjustButton({ label, shortcut, plus, disabled, onClick }) {
  const Icon = plus ? PlusIcon : MinusIcon;
  return (
    <Button type="button" variant="outline" className="h-11 gap-3 rounded-xl px-4" aria-label={label} aria-keyshortcuts={shortcut} disabled={disabled} onClick={onClick}>
      <Icon aria-hidden="true" />
      <Kbd aria-hidden="true" className="border border-border bg-transparent text-foreground">{shortcut}</Kbd>
    </Button>
  );
}

function TeamSide({ name, logo, color, plus, minus, side, busy, locked, send }) {
  return (
    <div className="grid min-w-0 justify-items-center gap-3 text-center">
      <TeamCrest url={logo} name={name} color={color} size={56} />
      <h2 className="m-0 line-clamp-2 text-[22px] leading-tight font-bold">{name}</h2>
      <div className="flex gap-2">
        <AdjustButton label={`Kurangi skor ${name}`} shortcut={minus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: -1 })} />
        <AdjustButton plus label={`Tambah gol ${name}`} shortcut={plus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: 1 })} />
      </div>
    </div>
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

function PeriodSegment({ snapshot, busy, send }) {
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
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Status pertandingan">
        {manualPeriods.map((period) => (
          <button
            key={period}
            type="button"
            disabled={busy}
            aria-pressed={selected === period}
            onClick={() => choose(period)}
            className={cn(
              'h-[34px] rounded-lg border px-3.5 text-sm font-semibold transition-colors disabled:opacity-50',
              armed === period ? 'border-destructive bg-destructive text-white'
                : selected === period ? 'border-foreground/25 bg-foreground/12 text-foreground'
                  : 'border-border text-muted-foreground hover:text-foreground',
            )}
          >
            {armed === period ? 'Klik lagi' : periods[period]}
          </button>
        ))}
      </div>
      {armed && (
        <p className="m-0 text-xs text-warn" role="status">
          Klik &quot;{periods[armed]}&quot; sekali lagi untuk pindah ke manual: skor tidak lagi mengikuti {providerLabel[snapshot.source]} sampai &quot;Kembali ke otomatis&quot;.
        </p>
      )}
    </div>
  );
}

/** The score as the viewer reads it, home on the left, with the score controls under each team and the status below. */
function ScoreboardCard({ snapshot, busy, send }) {
  const { match, score, mode, canAuto, source } = snapshot;
  const auto = mode === 'auto';
  const label = providerLabel[source];
  const teams = {
    home: { name: match.homeName, logo: match.homeLogoUrl, color: match.homeColor ?? defaultColors.home },
    away: { name: match.awayName, logo: match.awayLogoUrl, color: match.awayColor ?? defaultColors.away },
  };

  return (
    <GlassCard className="p-[26px] dark:[background:radial-gradient(70%_90%_at_50%_0%,rgb(59_130_246/0.08),transparent),linear-gradient(120deg,rgb(255_255_255/0.02),transparent),var(--card)]">
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px]">
        <span className="font-bold">{match.competition || 'Pertandingan'}</span>
        <span className="text-muted-foreground">{match.kickoffLabel}</span>
        <span className="ml-auto">
          {!source ? <StatusBadge tone="off" icon={KeyboardIcon}>Manual</StatusBadge>
            : auto ? <StatusBadge tone="ok" icon={LockIcon}>Otomatis · {label}</StatusBadge>
              : <StatusBadge tone="warn" icon={PencilIcon}>Manual · {label} dijeda</StatusBadge>}
        </span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-4">
        <TeamSide side="home" plus="1" minus="3" busy={busy} locked={auto} send={send} {...teams.home} />
        <div className="grid justify-items-center gap-3 pt-1">
          <div className="flex items-center gap-4 text-[clamp(4rem,8vw,6.5rem)] leading-none font-extrabold tabular-nums" aria-live="polite" aria-label={`${match.homeName} ${score.home ?? '–'}, ${match.awayName} ${score.away ?? '–'}`}>
            <span>{score.home ?? '–'}</span>
            <span className="h-2 w-8 rounded-full bg-muted-foreground/60" aria-hidden="true" />
            <span>{score.away ?? '–'}</span>
          </div>
          <ClockBlock score={score} />
        </div>
        <TeamSide side="away" plus="2" minus="4" busy={busy} locked={auto} send={send} {...teams.away} />
      </div>

      <div className="mt-6 grid gap-4 border-t border-border pt-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            {!source ? (
              <p className="m-0 text-[15px] font-semibold"><KeyboardIcon className="mr-2 inline size-4 align-[-2px]" aria-hidden="true" />Skor diisi manual</p>
            ) : auto ? (
              <p className="m-0 text-[15px] font-semibold"><LockIcon className="mr-2 inline size-4 align-[-2px]" aria-hidden="true" />Tombol 1–4 dan babak terkunci</p>
            ) : (
              <p className="m-0 text-[15px] font-semibold text-warn"><KeyboardIcon className="mr-2 inline size-4 align-[-2px]" aria-hidden="true" />Mode manual</p>
            )}
            <p className="m-0 mt-0.5 text-sm text-muted-foreground">
              {!source ? 'Tombol 1/2 menambah gol, 3/4 mengurangi.'
                : auto ? `Skor dan babak mengikuti ${label}. Koreksi manual membuka tombol skor.`
                  : `Skor tidak lagi mengikuti ${label}. Tombol 1/2 menambah gol, 3/4 mengurangi.`}
            </p>
          </div>
          {!source ? (
            <Button asChild variant="outline"><Link href="/config">Pengaturan laga</Link></Button>
          ) : auto ? (
            <Button type="button" variant="outline" className="dark:border-white dark:bg-white dark:text-slate-950 dark:hover:bg-white/90" disabled={busy} onClick={() => send({ type: 'hold' })}>
              <PencilIcon aria-hidden="true" />Koreksi manual
            </Button>
          ) : (
            <Button type="button" disabled={busy || !canAuto} onClick={() => send({ type: 'auto' })}><RotateCcwIcon aria-hidden="true" />Kembali ke otomatis</Button>
          )}
        </div>
        <PeriodSegment snapshot={snapshot} busy={busy} send={send} />
      </div>
    </GlassCard>
  );
}

/** Polling switch and what the score feed last read. Smaller than the mockup's cards: it is only touched to stop the feed. */
function FeedCard({ snapshot, connectionError, busy, send }) {
  const { live, polling, checkedAt, interval, error, source } = snapshot;
  const label = providerLabel[source];
  const feedError = connectionError || (polling ? error : null);
  const state = connectionError ? ['error', 'Offline'] : !polling ? ['warn', 'Berhenti'] : error ? ['error', 'Perlu dicek'] : checkedAt ? ['ok', 'Tersambung'] : ['off', 'Menunggu'];

  return (
    <GlassCard className="grid gap-3 p-[22px]">
      <div className="flex items-center gap-3">
        <h2 className="m-0 flex-1 text-[19px] font-bold">Feed skor · {label}</h2>
        <StatusBadge tone={state[0]}>{state[1]}</StatusBadge>
        <Switch checked={polling} disabled={busy} onCheckedChange={(enabled) => send({ type: 'polling', enabled })} aria-label={`Polling ${label}`} />
      </div>
      <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        <div className="col-span-2"><dt className="text-muted-foreground">Laga di {label}</dt><dd className="m-0 font-semibold">{live?.homeTeam ? `${live.homeTeam} vs ${live.awayTeam}` : '—'}</dd></div>
        <div><dt className="text-muted-foreground">Cek terakhir</dt><dd className="m-0 font-semibold tabular-nums">{checkedAt ? `${timeFormat.format(new Date(checkedAt))} WIB` : '—'}</dd></div>
        <div><dt className="text-muted-foreground">{idLabel[source]}</dt><dd className="m-0 truncate font-mono text-xs leading-5" title={live?.id ? String(live.id) : undefined}>{live?.id ?? '—'}</dd></div>
      </dl>
      {feedNote[source] && <p className="m-0 text-xs text-muted-foreground">{feedNote[source]} Interval live {interval} detik.</p>}
      {feedError && (
        <p className="m-0 flex gap-2 text-sm text-destructive" role="status">
          <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{feedError}
        </p>
      )}
    </GlassCard>
  );
}

const outputs = [
  ['Grafik skor', '/score'], ['Statistik', '/stats'], ['Starting XI', '/lineup'], ['Cadangan', '/lineup/cadangan'],
  ['Live reaction', '/reaction'], ['Videotron', '/scoreboard'],
];

function PageHeader({ match, score }) {
  const live = score.status === 'LIVE';
  return (
    <div className="flex flex-wrap items-center gap-3 px-0.5">
      <h1 className="m-0 text-[28px] font-bold tracking-[-0.025em]">Kontrol siaran</h1>
      {live && (
        <span className="inline-flex h-7 items-center gap-1.5 rounded-md bg-rose-500/15 px-2.5 text-[13px] font-bold tracking-[0.1em] text-[#ff6173]">
          <span className="size-2 rounded-full bg-current motion-safe:animate-pulse" aria-hidden="true" />LIVE
        </span>
      )}
      <span className="sr-only">{match.homeName} vs {match.awayName}</span>
      <div className="ml-auto flex gap-2">
        <Button asChild variant="outline"><Link href="/config"><PencilIcon aria-hidden="true" />Pengaturan laga</Link></Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline"><MonitorPlayIcon aria-hidden="true" />Pratinjau grafik<ChevronDownIcon aria-hidden="true" /></Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56 p-1.5">
            {outputs.map(([label, path]) => (
              <a key={path} href={path} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg px-3 py-2 text-sm font-semibold hover:bg-secondary">
                {label}<span className="font-mono text-xs text-muted-foreground">{path}</span>
              </a>
            ))}
          </PopoverContent>
        </Popover>
      </div>
    </div>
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
    <div className="grid gap-5">
      <PageHeader match={match} score={snapshot.score} />
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <ScoreboardCard snapshot={snapshot} busy={busy} send={send} />
          {controlError && <p className="m-0 text-sm text-destructive" role="status">{controlError}</p>}
          {stats}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {status}
          {(snapshot.source === 'sportapi' || snapshot.source === 'betsapi') && <QuotaCard snapshot={snapshot} />}
          {snapshot.source && <FeedCard snapshot={snapshot} connectionError={connectionError} busy={busy} send={send} />}
        </div>
      </div>
    </div>
  );
}
