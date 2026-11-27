'use client';

import { cn } from 'cn';
import { CalendarDaysIcon, CircleAlertIcon, GaugeIcon, RadioIcon, TrophyIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Switch } from '@/components/shadcn/switch';
import { ScoreButton } from '@/components/shadcn-extend/operator-controls';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { manualPeriods, periods } from '../lib/periods';
import { QuotaGauge } from './quota-gauge';
import { useScore, useScoreControl } from './use-score';

const sides = [
  { side: 'home', plus: '1', minus: '3' },
  { side: 'away', plus: '2', minus: '4' },
];

const quotaFormat = new Intl.NumberFormat('id-ID');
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

function statusText(score) {
  const label = periods[score.status] ?? score.status;
  return score.status === 'LIVE' && score.minute ? `${label} · ${score.minute}'` : label;
}

function MatchCard({ match, score, className }) {
  return (
    <GlassCard className={cn('bg-[linear-gradient(135deg,color-mix(in_oklab,var(--primary)_22%,transparent),var(--card)_60%)]', className)}>
      <CardHeading icon={CalendarDaysIcon} title={match.competition || 'Pertandingan'} />
      <p className="m-0 text-sm text-muted-foreground">{match.kickoffLabel}</p>
      <p className="m-0 mt-3 text-3xl font-semibold tracking-tight">{statusText(score)}</p>
    </GlassCard>
  );
}

function FeedCard({ snapshot, connectionError, busy, send, className }) {
  const { match, live, polling, checkedAt, interval, error } = snapshot;

  if (!match.sportapi) {
    return (
      <GlassCard className={className}>
        <CardHeading icon={RadioIcon} title="Feed SportAPI" />
        <p className="m-0 text-sm text-muted-foreground">Laga ini manual. Hubungkan SportAPI di menu Pertandingan.</p>
        <Button asChild variant="outline" size="sm" className="mt-4 rounded-full">
          <Link href={`/config?match=${match.id}`}>Buka pengaturan laga</Link>
        </Button>
      </GlassCard>
    );
  }

  const feedError = connectionError || (polling ? error : null);
  const state = connectionError ? 'Offline' : !polling ? 'Berhenti' : error ? 'Perlu dicek' : checkedAt ? 'Tersambung' : 'Menunggu';

  return (
    <GlassCard className={className}>
      <CardHeading icon={RadioIcon} title="Feed SportAPI">
        <Switch checked={polling} disabled={busy} onCheckedChange={(enabled) => send({ type: 'polling', enabled })} aria-label="Polling SportAPI" />
      </CardHeading>
      <Badge variant="outline" className={cn('gap-1.5', feedError ? 'text-destructive' : polling && checkedAt && 'text-emerald-500')}>
        <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />{state}
      </Badge>
      <dl className="m-0 mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <div><dt className="text-xs text-muted-foreground">Laga di SportAPI</dt><dd className="m-0 mt-0.5 font-medium">{live?.homeTeam ? `${live.homeTeam} vs ${live.awayTeam}` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">ID fixture</dt><dd className="m-0 mt-0.5 font-medium tabular-nums">{live?.id ?? '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Cek terakhir</dt><dd className="m-0 mt-0.5 font-medium tabular-nums">{checkedAt ? `${timeFormat.format(new Date(checkedAt))} WIB` : '—'}</dd></div>
        <div><dt className="text-xs text-muted-foreground">Interval live</dt><dd className="m-0 mt-0.5 font-medium">{interval} detik</dd></div>
      </dl>
      {feedError && (
        <p className="m-0 mt-3 flex gap-2 text-sm text-destructive" role="status">
          <CircleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{feedError}
        </p>
      )}
    </GlassCard>
  );
}

function quotaNote({ match, polling, quotaLimit }) {
  if (!match.sportapi) return 'Tidak dipakai laga manual.';
  if (!polling) return 'Polling berhenti, kuota tidak terpakai.';
  // SportAPI resets the daily quota at 00:00 UTC.
  return quotaLimit ? `Dari ${quotaFormat.format(quotaLimit)} request hari ini. Reset 07.00 WIB.` : 'Request hari ini. Reset 07.00 WIB.';
}

function QuotaCard({ snapshot, className }) {
  const { match, remaining, quotaLimit } = snapshot;
  return (
    <GlassCard className={className}>
      <CardHeading icon={GaugeIcon} title="Kuota SportAPI" />
      <QuotaGauge remaining={match.sportapi ? remaining : null} limit={quotaLimit} label="tersisa" />
      <p className="m-0 mt-2 text-center text-xs text-muted-foreground">{quotaNote(snapshot)}</p>
    </GlassCard>
  );
}

function TeamCard({ name, color, value, plus, minus, side, busy, locked, send, className }) {
  return (
    <GlassCard className={cn('border-l-[6px]', className)} style={{ borderLeftColor: color }}>
      <h2 className="m-0 truncate text-lg font-semibold">{name}</h2>
      <strong className="block py-4 text-center text-[clamp(3.5rem,9vw,6rem)] leading-none tabular-nums" aria-live="polite">{value ?? '–'}</strong>
      <div className="grid grid-cols-2 gap-2">
        <ScoreButton label={`Kurangi skor ${name}`} shortcut={minus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: -1 })} />
        <ScoreButton increment label={`Tambah gol ${name}`} shortcut={plus} disabled={busy || locked} onClick={() => send({ type: 'adjust', side, delta: 1 })} />
      </div>
    </GlassCard>
  );
}

function StatusCard({ snapshot, busy, send, className }) {
  const { score, mode, canAuto, match } = snapshot;
  const selected = manualPeriods.includes(score.status) ? score.status : null;
  return (
    <GlassCard className={className}>
      <CardHeading icon={TrophyIcon} title="Status">
        <Badge variant={mode === 'manual' ? 'default' : 'secondary'}>{mode === 'manual' ? 'Manual' : 'Otomatis'}</Badge>
      </CardHeading>
      <div className="grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1" role="group" aria-label="Status pertandingan">
        {manualPeriods.map((period) => (
          <button
            key={period}
            type="button"
            disabled={busy}
            aria-pressed={selected === period}
            onClick={() => send({ type: 'period', status: period })}
            className={cn('rounded-xl px-2 py-2 text-sm transition-colors', selected === period ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
          >
            {periods[period]}
          </button>
        ))}
      </div>
      {match.sportapi && (
        mode === 'auto' ? (
          <Button type="button" variant="outline" className="mt-4 w-full rounded-full" disabled={busy} onClick={() => send({ type: 'hold' })}>Manual</Button>
        ) : (
          <Button type="button" variant="outline" className="mt-4 w-full rounded-full" disabled={busy || !canAuto} onClick={() => send({ type: 'auto' })}>Kembali ke otomatis</Button>
        )
      )}
      <p className="m-0 mt-3 text-xs text-muted-foreground">
        {mode === 'auto' ? 'Skor mengikuti SportAPI. Tekan Manual untuk mengubah skor sendiri.' : 'Tombol skor dan status langsung mengaktifkan mode manual.'}
      </p>
    </GlassCard>
  );
}

function EmptyState() {
  return (
    <GlassCard className="mx-auto max-w-md text-center">
      <h1 className="m-0 text-xl font-semibold">Belum ada pertandingan aktif</h1>
      <p className="m-0 mt-2 text-sm text-muted-foreground">Buat laga, lalu jadikan aktif untuk mulai mengontrol skor.</p>
      <Button asChild className="mt-5 rounded-full"><Link href="/config?new=1">Buat pertandingan</Link></Button>
    </GlassCard>
  );
}

/** @param {{initial: import('../types/scoreboard.js').ScoreboardSnapshot}} props */
export function ScoreController({ initial }) {
  const { snapshot, connectionError } = useScore(initial, { pauseWhenHidden: true });
  const { send, busy, actionError } = useScoreControl();
  const { match, score, mode, storageError } = snapshot;
  // In auto mode the score follows the feed, so score buttons and shortcuts stay off until the operator picks Manual.
  const auto = mode === 'auto';
  useShortcuts(send, Boolean(match) && !auto);

  if (!match) return <EmptyState />;

  const teams = { home: { name: match.homeName, color: match.homeColor }, away: { name: match.awayName, color: match.awayColor } };
  const controlError = actionError || storageError;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      <h1 className="sr-only">Kontrol skor {match.homeName} vs {match.awayName}</h1>
      <MatchCard className="lg:col-span-5" match={match} score={score} />
      <FeedCard className="lg:col-span-4" snapshot={snapshot} connectionError={connectionError} busy={busy} send={send} />
      <QuotaCard className="lg:col-span-3" snapshot={snapshot} />
      {sides.map(({ side, plus, minus }) => (
        <TeamCard key={side} className="lg:col-span-4" side={side} plus={plus} minus={minus} value={score[side]} busy={busy} locked={auto} send={send} {...teams[side]} />
      ))}
      <StatusCard className="lg:col-span-4" snapshot={snapshot} busy={busy} send={send} />
      {controlError && <p className="m-0 text-sm text-destructive lg:col-span-12" role="status">{controlError}</p>}
    </div>
  );
}
