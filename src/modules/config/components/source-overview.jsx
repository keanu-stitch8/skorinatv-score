'use client';

import { useQueryClient } from '@tanstack/react-query';
import { cn } from 'cn';
import {
  ArrowLeftRightIcon, ArrowUpRightIcon, BellIcon, CalendarClockIcon, ChartNoAxesColumnIcon, CircleAlertIcon, CircleCheckIcon,
  CircleDashedIcon, CirclePauseIcon, ClockAlertIcon, ClockIcon, FlagIcon, GaugeIcon, HourglassIcon, ListOrderedIcon, PencilIcon,
  RefreshCwIcon, SplitIcon, TimerIcon, UsersIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { useLineup } from '@/modules/lineup/components/use-lineup';
import { lineupHealth, lineupSeconds, scoreHealth, standingsHealth, statsHealth } from '@/modules/score/lib/source-health';
import { useScore } from '@/modules/score/components/use-score';
import { aseanUrl } from '@/modules/score/mappers/asean-page';
import { layersFor } from '@/modules/stats/lib/catalog';
import { useStats } from '@/modules/stats/components/use-stats';
import { useStandings } from '@/modules/standings/components/use-standings';
import { ileagueUrl } from '@/modules/stats/mappers/ileague-page';
import { idField, labelField, providerLabel } from '../lib/match';
import { lineupFor } from './lineup-source';
import { standingsFor } from './standings-source';

const scoreNote = {
  betsapi: 'Menit dan detik', sportapi: 'Ada menit', espn: 'Menit kadang kosong', milklife: 'Menit dari jam babak',
  asean: 'Tanpa menit', manual: 'Diisi operator',
};
const statsBy = { asean: 'Opta', ileague: 'ileague.id' };
/** Official sites are shown by their domain, with a link to the match page. */
const site = { asean: 'aseanutdfc.com', ileague: 'ileague.id' };
const pageOf = { asean: (id) => aseanUrl(id, 'details'), ileague: ileagueUrl };

const look = {
  ok: { tone: 'ok', icon: CircleCheckIcon, label: 'Terhubung' },
  final: { tone: 'off', icon: FlagIcon },
  waiting: { tone: 'warn', icon: ClockIcon },
  warn: { tone: 'warn', icon: ClockAlertIcon },
  late: { tone: 'warn', icon: ClockAlertIcon },
  paused: { tone: 'off', icon: CirclePauseIcon },
  error: { tone: 'error', icon: CircleAlertIcon },
  off: { tone: 'off', icon: CircleDashedIcon },
};

/** Ticks every second for the ages; null before mount so the server and the browser render the same. */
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

/** A match not active whose kickoff is over three hours ago (about two of play and the hour after full-time). */
const pastMs = 3 * 60 * 60 * 1000;
const past = { state: 'final', label: 'Lewat', detail: null, age: null, stamp: 'Laga selesai, tidak dicek' };

function Status({ health, idle }) {
  if (!health) {
    return (
      <div>
        <StatusBadge tone="off" icon={idle ? CircleDashedIcon : CircleCheckIcon}>{idle ? 'Tanpa' : 'Terpilih'}</StatusBadge>
        <p className="m-0 mt-1.5 ml-1 text-[13.5px] text-muted-foreground">{idle ?? 'Diperiksa saat laga aktif'}</p>
      </div>
    );
  }
  const style = look[health.state];
  const label = health.state === 'ok' ? style.label : health.label;
  const detail = health.state === 'error'
    ? health.detail
    : health.stamp ?? (health.age ? `${health.state === 'waiting' ? 'Respons' : 'Dicek'} ${health.age}` : health.detail);
  return (
    <div className="min-w-0">
      <StatusBadge tone={style.tone} icon={style.icon}>{label}</StatusBadge>
      {detail && <p className={cn('m-0 mt-1.5 ml-1 text-[13.5px]', health.state === 'error' ? 'text-destructive' : 'text-muted-foreground')}>{detail}</p>}
    </div>
  );
}

function ProviderMatch({ kind, form }) {
  if (!kind) return <p className="m-0 text-[15.5px] font-bold text-muted-foreground">—</p>;
  if (kind === 'manual') {
    return <><p className="m-0 text-[15.5px] font-bold">Manual</p><p className="m-0 mt-1 text-[13.5px] text-muted-foreground">Skor dan babak dari dashboard</p></>;
  }
  const id = form[idField[kind]];
  const label = form[labelField[kind]];
  return (
    <div className="min-w-0">
      <p className="m-0 flex items-center gap-1.5 text-[15.5px] font-bold">
        {site[kind] ? (
          <a href={id ? pageOf[kind](id) : undefined} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:underline">
            {site[kind]}<ArrowUpRightIcon className="size-3.5 text-muted-foreground" aria-hidden="true" />
          </a>
        ) : (
          <>{providerLabel[kind]}{id && <span className="text-sm font-semibold text-foreground/80"> · #{id}</span>}</>
        )}
      </p>
      <p className="m-0 mt-1 truncate text-[13.5px] text-muted-foreground">{label || (id ? 'Laga terhubung' : 'Belum memilih laga')}</p>
    </div>
  );
}

function Row({ icon: Icon, title, note, children, status, onChange }) {
  return (
    <li className="grid min-h-[85px] grid-cols-1 items-center gap-x-2.5 gap-y-3 border-t border-border px-[23px] py-4 md:grid-cols-[235px_minmax(0,1fr)_185px_92px] md:py-0">
      <div className="flex items-center gap-[13px]">
        <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-blue-300/10 text-[#a5caff]"><Icon className="size-5" aria-hidden="true" /></span>
        <div><p className="m-0 text-[15.5px] font-bold">{title}</p><p className="m-0 mt-1 text-[13.5px] text-muted-foreground">{note}</p></div>
      </div>
      <div className="min-w-0">{children}</div>
      {status}
      <Button type="button" variant="outline" className="justify-self-start md:justify-self-end" onClick={onChange}>
        <ArrowLeftRightIcon aria-hidden="true" />Ganti
      </Button>
    </li>
  );
}

/**
 * Data tab of a saved match: one row per need (score, stats, line-up, standings) with its provider, the linked match, and for
 * the active match how its feed is doing. Ganti and Edit jadwal open the matching step of the form.
 */
export function SourceOverview({ match, form, active, onEdit }) {
  const queryClient = useQueryClient();
  const { snapshot = {} } = useScore(undefined, { pauseWhenHidden: true });
  const { stats } = useStats(undefined, { matchId: active ? match.id : null, pauseWhenHidden: true });
  const lineup = useLineup(undefined, { pauseWhenHidden: true });
  const table = useStandings(undefined, { pauseWhenHidden: true });
  const now = useNow();
  const [checking, setChecking] = useState(false);

  const live = active && now !== null && snapshot?.match?.id === match.id;
  const lineupKind = lineupFor(form) || null;
  const lineupLive = live && lineup?.match?.id === match.id;
  const standingsKind = standingsFor(form) || null;
  const standingsLive = live && table?.match?.id === match.id;
  const over = !active && now !== null && Boolean(match.kickoffAt) && now - Date.parse(match.kickoffAt) > pastMs;
  const health = live ? {
    score: form.scoreSource === 'manual' ? null : scoreHealth(snapshot, now),
    stats: form.statsSource ? statsHealth(stats, snapshot.live ?? snapshot.score, now) : null,
    lineup: lineupKind && lineupLive ? lineupHealth(lineup, now) : null,
    standings: standingsKind && standingsLive ? standingsHealth(table) : null,
  } : over ? {
    score: form.scoreSource === 'manual' ? null : past,
    stats: form.statsSource ? past : null,
    lineup: lineupKind ? past : null,
    standings: standingsKind ? past : null,
  } : {};
  const layers = form.statsSource ? layersFor(form.statsSource).length : 0;
  const waitingLineup = health.lineup && ['waiting', 'warn'].includes(health.lineup.state);

  async function checkAll() {
    setChecking(true);
    await Promise.allSettled(['scoreboard', 'stats', 'lineup', 'standings'].map((key) => queryClient.refetchQueries({ queryKey: [key] })));
    setChecking(false);
  }

  return (
    <>
      <GlassCard className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center gap-3 px-[23px] pt-5 pb-4">
          <span className="grid size-9 place-items-center rounded-full bg-foreground/[0.055]"><SplitIcon className="size-[18px] text-[#ff7080]" aria-hidden="true" /></span>
          <h2 className="m-0 text-[19px] font-bold tracking-tight">Sumber data</h2>
          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="ghost" className="text-muted-foreground" onClick={() => onEdit(0)}><PencilIcon aria-hidden="true" />Edit jadwal</Button>
            {active && (
              <>
                <span className="h-6 w-px bg-border" aria-hidden="true" />
                <Button type="button" variant="outline" disabled={checking} onClick={checkAll}>
                  <RefreshCwIcon className={cn(checking && 'animate-spin')} aria-hidden="true" />Cek semua
                </Button>
              </>
            )}
          </div>
        </div>
        <div className="hidden h-[37px] grid-cols-[235px_minmax(0,1fr)_185px_92px] items-center gap-2.5 border-t border-border bg-black/10 px-[23px] text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase md:grid">
          <span>Kebutuhan</span><span>Sumber &amp; laga</span><span>Status</span><span />
        </div>
        <ul className="m-0 list-none p-0">
          <Row icon={TimerIcon} title="Skor, jam & babak" note={scoreNote[form.scoreSource] ?? ''} onChange={() => onEdit(1)}
            status={<Status health={health.score} idle={form.scoreSource === 'manual' ? 'Tombol skor di dashboard' : undefined} />}>
            <ProviderMatch kind={form.scoreSource} form={form} />
          </Row>
          <Row icon={ChartNoAxesColumnIcon} title="Statistik" note={form.statsSource ? [`${layers} statistik`, statsBy[form.statsSource]].filter(Boolean).join(' · ') : 'Tanpa statistik'} onChange={() => onEdit(2)}
            status={<Status health={health.stats} idle={form.statsSource ? undefined : 'Grafik hanya skor'} />}>
            <ProviderMatch kind={form.statsSource || null} form={form} />
          </Row>
          <Row icon={UsersIcon} title="Lineup" note="Starter & cadangan" onChange={() => onEdit(3)}
            status={<Status health={health.lineup} idle={lineupKind ? undefined : 'Tanpa lineup'} />}>
            <ProviderMatch kind={lineupKind} form={form} />
          </Row>
          <Row icon={ListOrderedIcon} title="Klasemen" note="/standings" onChange={() => onEdit(4)}
            status={<Status health={health.standings} idle={standingsKind ? undefined : 'Tanpa klasemen'} />}>
            <ProviderMatch kind={standingsKind} form={form} />
          </Row>
        </ul>
      </GlassCard>

      {(waitingLineup || (active && snapshot.source === 'betsapi')) && (
        <div className="grid gap-4 lg:grid-cols-[1.34fr_1fr]">
          {waitingLineup ? (
            <GlassCard className="px-[22px] py-3.5">
              <div className="flex items-center gap-3">
                <CalendarClockIcon className="size-5 text-[#ff7080]" aria-hidden="true" />
                <p className="m-0 text-base font-bold">Menunggu lineup</p>
                <Button type="button" variant="outline" className="ml-auto" disabled={checking} onClick={() => queryClient.refetchQueries({ queryKey: ['lineup'] })}>
                  <RefreshCwIcon aria-hidden="true" />Cek sekarang
                </Button>
              </div>
              <p className="m-0 my-2 text-sm text-foreground/80">Lineup biasanya rilis sekitar satu jam sebelum kickoff. Laga tetap bisa disiarkan sambil menunggu kedua tim.</p>
              <p className="m-0 flex items-center gap-2 text-[13px] text-muted-foreground"><BellIcon className="size-3.5" aria-hidden="true" />Dashboard mengecek lineup tiap {lineupSeconds(lineup)} detik selama terbuka.</p>
            </GlassCard>
          ) : <div className="hidden lg:block" />}
          {active && snapshot.source === 'betsapi' && <QuotaMini quota={snapshot.quota} />}
        </div>
      )}
    </>
  );
}

const countFormat = new Intl.NumberFormat('id-ID');

/** BetsAPI's hourly quota as one bar: what is left of the limit. */
function QuotaMini({ quota }) {
  const known = quota?.limit > 0 && quota.remaining != null;
  const share = known ? Math.max(0, Math.min(1, quota.remaining / quota.limit)) : 0;
  return (
    <GlassCard className="px-[22px] py-3.5">
      <div className="flex items-center gap-3">
        <GaugeIcon className="size-5 text-ok" aria-hidden="true" />
        <p className="m-0 text-base font-bold">Kuota BetsAPI</p>
        <p className="m-0 ml-auto font-bold text-ok">{known ? `${Math.round(share * 100)}% tersisa` : '—'}</p>
      </div>
      <div className="mt-4 mb-2 h-1.5 rounded bg-foreground/10"><i className="block h-full rounded bg-ok" style={{ width: `${share * 100}%` }} /></div>
      <div className="flex justify-between text-sm">
        <span className="font-bold">{known ? `${countFormat.format(quota.remaining)} / ${countFormat.format(quota.limit)}` : 'Belum terbaca'}</span>
        <span className="text-muted-foreground">Permintaan per jam</span>
      </div>
      <p className="m-0 mt-2 text-[13px] text-muted-foreground">Pencarian dan pembaruan skor berbagi kuota.</p>
    </GlassCard>
  );
}
