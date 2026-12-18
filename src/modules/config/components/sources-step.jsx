'use client';

import { Button } from '@/components/shadcn/button';
import { cn } from 'cn';
import {
  ChartNoAxesColumnIcon, CircleAlertIcon, CircleCheckIcon, CircleDashedIcon, ClockIcon, Link2Icon, LinkIcon, ListOrderedIcon, SearchIcon,
  SparklesIcon, TimerIcon, TriangleAlertIcon, UsersIcon,
} from 'lucide-react';
import { useState } from 'react';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { layersFor } from '@/modules/stats/lib/catalog';
import { idField, labelField, providerLabel, publicMatch, sourceFromResult, statsSources } from '../lib/match';
import { compareTeams } from '../lib/team-match';
import { AseanLookup } from './asean-lookup';
import { IleagueLookup } from './ileague-lookup';
import { lineupFor } from './lineup-source';
import { MatchSearch } from './match-search';
import { MilklifeLookup } from './milklife-lookup';
import { standingsFor } from './standings-source';
import { StatsLayers } from './stats-layers';
import { TeamCrest } from './team-crest';

const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });

export const needs = {
  score: {
    title: 'Skor, jam & babak', icon: TimerIcon, field: 'scoreSource',
    options: [['betsapi', 'BetsAPI'], ['espn', 'ESPN'], ['sportapi', 'SportAPI'], ['milklife', 'MilkLife'], ['asean', 'ASEAN United FC'], ['manual', 'Manual']],
  },
  stats: {
    title: 'Statistik', icon: ChartNoAxesColumnIcon, field: 'statsSource',
    options: [['ileague', 'ileague.id'], ['asean', 'aseanutdfc.com'], ['betsapi', 'BetsAPI'], ['espn', 'ESPN'], ['milklife', 'MilkLife'], ['', 'Tanpa statistik']],
  },
  lineup: {
    title: 'Lineup', icon: UsersIcon, field: 'lineupSource',
    options: [['ileague', 'ileague.id'], ['asean', 'aseanutdfc.com'], ['betsapi', 'BetsAPI'], ['milklife', 'MilkLife'], ['', 'Tanpa lineup']],
  },
  standings: {
    title: 'Klasemen', icon: ListOrderedIcon, field: 'standingsSource',
    options: [['ileague', 'ileague.id'], ['asean', 'aseanutdfc.com'], ['betsapi', 'BetsAPI'], ['', 'Tanpa klasemen']],
  },
};

/** Line-up and standings have no search of their own: they reuse the match picked for score or stats. */
const derived = (need) => need === 'lineup' || need === 'standings';

/** What /standings reads for each standings source, under the picker on the right. */
const standingsPages = {
  asean: 'halaman Standings turnamennya di aseanutdfc.com (grup tim laga ini), dicek tiap 60 detik',
  ileague: 'halaman Klasemen kompetisinya di ileague.id, dicek tiap 60 detik',
  betsapi: 'klasemen liga event BetsAPI-nya, dicek tiap 2 menit (memakai kuota per jam)',
};

/** The one rule for every stats and line-up source (`finals/lib/final-step.js`). */
const settleNote = 'Setelah FT dibaca sesuai Pengaturan global › Polling (default 1 jam), lalu disimpan.';

/** What each provider gives, under the picker on the right. */
const notes = {
  score: {
    betsapi: 'Menit dan detik saat jam berjalan. Memakai kuota BetsAPI per jam.',
    sportapi: 'Ada menit. Memakai kuota harian SportAPI.',
    espn: 'Tanpa kuota. Menit kadang kosong.',
    milklife: 'Tanpa kuota. Menit dihitung dari jam mulai babak; HT bisa perlu ditekan manual.',
    asean: 'Tanpa kuota, dicek tiap 15 detik dari halaman laga. Menit hanya bila halamannya menulis menit.',
    manual: 'Operator mengisi skor dan babak di dashboard.',
  },
  stats: {
    ileague: 'Statistik resmi BRI Super League, termasuk pelanggaran dan offside. Dibaca tiap 30 detik; skor I.League tidak dipakai.',
    asean: 'Statistik resmi Shopee Cup (Opta), dibaca tiap 15 detik. Baris yang belum ada di situs (tepat sasaran, penyelamatan, kartu) diisi dari BetsAPI bila laga punya event BetsAPI.',
    betsapi: 'Hingga 11 statistik. Berbagi kuota per jam dengan skor.',
    espn: 'Hingga 23 statistik, tanpa kuota.',
    milklife: '17 statistik, mulai kickoff.',
    '': 'Grafik statistik hanya menampilkan nama tim dan skor.',
  },
};

/** The source a form uses for one need, '' for none ("manual" for score). */
export function sourceOf(need, form) {
  if (need === 'lineup') return lineupFor(form) || '';
  if (need === 'standings') return standingsFor(form) || '';
  return form[needs[need].field] || '';
}

const teamsOf = (label) => {
  const [home, away] = String(label ?? '').split(' vs ');
  return away ? { home, away } : null;
};

/** Status of one row: linked (with the provider match), none on purpose, or a match still to pick. */
function rowState(need, kind, form) {
  if (need === 'score' && kind === 'manual') return { tone: 'off', icon: CircleDashedIcon, label: 'Manual', detail: 'Dari dashboard' };
  if (!kind) {
    const detail = { stats: 'Grafik hanya skor', lineup: '/lineup kosong', standings: '/standings kosong' }[need];
    return { tone: 'off', icon: CircleDashedIcon, label: 'Tanpa', detail };
  }
  const id = form[idField[kind]];
  if (!id) {
    return derived(need)
      ? { tone: 'warn', icon: TriangleAlertIcon, label: 'Butuh laga', detail: `Pilih laga ${providerLabel[kind]} di skor atau statistik` }
      : { tone: 'warn', icon: TriangleAlertIcon, label: 'Pilih laga', detail: 'Belum terhubung' };
  }
  const teams = teamsOf(form[labelField[kind]]);
  const fit = teams ? compareTeams(form.homeName, form.awayName, teams) : 'match';
  const short = kind === 'ileague' || kind === 'asean' ? '' : `#${id}`;
  if (fit === 'swapped') return { tone: 'error', icon: CircleAlertIcon, label: 'Tim terbalik', detail: short };
  if (fit !== 'match') return { tone: 'warn', icon: TriangleAlertIcon, label: 'Periksa tim', detail: short };
  if (need === 'stats') return { tone: 'cool', icon: CircleCheckIcon, label: 'Cocok', detail: `${layersFor(kind).length} statistik` };
  if (derived(need)) return { tone: 'ok', icon: ClockIcon, label: 'Terhubung', detail: short || 'Halaman resmi' };
  return { tone: 'ok', icon: CircleCheckIcon, label: 'Terhubung', detail: short };
}

/** The provider match a source is linked to, checked against the form's teams side by side. */
function LinkedMatch({ kind, form }) {
  const id = form[idField[kind]];
  if (!id) return null;
  const teams = teamsOf(form[labelField[kind]]);
  const fit = teams ? compareTeams(form.homeName, form.awayName, teams) : 'match';
  const good = fit === 'match';
  const text = {
    match: 'Kedua tim dan posisi kandang sesuai dengan detail laga.',
    swapped: 'Kandang dan tamu terbalik. Pilih laga lain atau periksa detail laga.',
    partial: 'Hanya satu tim yang cocok. Periksa ejaan tim sebelum menyimpan.',
    none: 'Nama tim berbeda dengan detail laga. Pastikan ini laga yang benar.',
  }[fit];
  return (
    <div className={cn('rounded-2xl border p-5', good ? 'border-emerald-300/25 bg-emerald-400/[0.06]' : 'border-amber-300/30 bg-amber-400/[0.07]')}>
      <p className={cn('m-0 flex items-center gap-2 font-bold', good ? 'text-ok' : 'text-warn')}>
        {good ? <CircleCheckIcon className="size-5" aria-hidden="true" /> : <TriangleAlertIcon className="size-5" aria-hidden="true" />}
        {good ? 'Laga cocok' : 'Periksa laga'}
      </p>
      <p className="m-0 mt-3 text-base font-bold">{form[labelField[kind]] || 'Laga terhubung'}</p>
      <p className="m-0 mt-1 text-[13px] text-muted-foreground">
        {[providerLabel[kind], form.competition, form.date && dayFormat.format(new Date(`${form.date}T00:00:00Z`)), form.time && `${form.time.replace(':', '.')} WIB`].filter(Boolean).join(' · ')}
      </p>
      <p className="m-0 mt-3 text-sm text-foreground/85">{text}</p>
    </div>
  );
}

/** Right column: how to link the focused need, with the provider's own search. */
function Picker({ need, form, set, suggested }) {
  const kind = sourceOf(need, form);
  const [mode, setMode] = useState('auto');
  const [searchDate, setSearchDate] = useState(null);
  const official = kind === 'ileague' || kind === 'asean';
  const pick = (result) => set(sourceFromResult(kind, result));
  const title = need === 'stats' && official ? 'Statistik resmi'
    : need === 'lineup' ? 'Sumber lineup' : need === 'standings' ? 'Sumber klasemen' : `Laga ${providerLabel[kind] ?? ''}`;

  return (
    <GlassCard className="grid content-start gap-4 p-[26px]">
      <CardHeading icon={LinkIcon} title={title} className="mb-0">
        {suggested && <StatusBadge tone="cool" icon={SparklesIcon}>Disarankan</StatusBadge>}
      </CardHeading>
      {!derived(need) && notes[need]?.[kind] !== undefined && (
        <p className="m-0 -mt-1 text-sm text-muted-foreground">{notes[need][kind]}{need === 'stats' && kind ? ` ${settleNote}` : ''}</p>
      )}

      {need === 'lineup' && (
        <p className="m-0 text-sm text-foreground/85">
          {kind
            ? `Lineup memakai laga ${providerLabel[kind]} yang dipilih untuk skor atau statistik${form[idField[kind]] ? '' : ' (belum ada, pilih dulu di baris itu)'}. Starter, cadangan dan pelatih dicek tiap 60 detik secara default (tab Polling) selama dashboard terbuka. ${settleNote}`
            : '/lineup menulis "Lineup belum tersedia".'}
        </p>
      )}

      {need === 'standings' && (
        <p className="m-0 text-sm text-foreground/85">
          {kind
            ? `Klasemen memakai laga ${providerLabel[kind]} yang dipilih untuk skor atau statistik${form[idField[kind]] ? '' : ' (belum ada, pilih dulu di baris itu)'}: ${standingsPages[kind]}.`
            : '/standings menulis "Klasemen belum tersedia".'}
        </p>
      )}

      {!derived(need) && official && (
        <>
          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cara menghubungkan">
            {[['auto', 'Cari otomatis', SearchIcon], ['url', 'Tempel URL', Link2Icon]].map(([value, label, Icon]) => (
              <Button key={value} type="button" variant="toggle" aria-pressed={mode === value} onClick={() => setMode(value)}>
                <Icon className="size-4" aria-hidden="true" />{label}
              </Button>
            ))}
          </div>
          {kind === 'ileague' && <IleagueLookup key={mode} mode={mode} initialId={form.ileagueMatchId} date={form.date} home={form.homeName} away={form.awayName} onPick={pick} />}
          {kind === 'asean' && <AseanLookup key={mode} mode={mode} initialId={form.aseanMatchId} date={form.date} home={form.homeName} away={form.awayName} onPick={pick} />}
        </>
      )}
      {!derived(need) && (kind === 'espn' || kind === 'sportapi' || kind === 'betsapi') && (
        <MatchSearch key={kind} kind={kind} initialDate={searchDate ?? form.date} onDateChange={setSearchDate}
          home={form.homeName} away={form.awayName} selectedId={form[idField[kind]] || null} onPick={pick} />
      )}
      {!derived(need) && kind === 'milklife' && <MilklifeLookup initialId={form.milklifeMatchId} onPick={pick} />}

      {kind && kind !== 'manual' && <LinkedMatch kind={kind} form={form} />}
      {need === 'stats' && kind && (
        <details className="group rounded-2xl border border-border p-4 open:pb-4">
          <summary className="cursor-pointer text-sm font-semibold">Layer vMix GT ({layersFor(kind).length})</summary>
          <div className="mt-3"><StatsLayers source={kind} /></div>
        </details>
      )}
    </GlassCard>
  );
}

/**
 * Step 2 of a new match, and Ganti of a saved one: one row per need with its provider, the linked match on the right.
 * `focus` is the row whose picker is open. `suggestedStats` marks the official site for the competition.
 */
export function SourcesStep({ form, set, focus, onFocus, errors = {}, suggestedStats, match, children }) {
  const view = match ? publicMatch(match) : null;

  function choose(need, value) {
    if (need === 'lineup') set({ lineupSource: value });
    else if (need === 'standings') set({ standingsSource: value });
    else if (need === 'score') {
      set({ scoreSource: value });
      // Stats follow a new score provider when they had none yet.
      if (!form.statsSource && statsSources.includes(value)) set({ statsSource: value });
    } else set({ statsSource: value });
    onFocus(need);
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <GlassCard className="grid content-start gap-0 p-[26px]">
        <div className="flex items-center gap-4 pb-5">
          <TeamCrest url={view?.homeLogoUrl} name={form.homeName} color={form.homeColor} size={38} />
          <div className="min-w-0">
            <p className="m-0 truncate text-[21px] font-bold tracking-tight">{form.homeName || 'Kandang'} vs {form.awayName || 'Tamu'}</p>
            <p className="m-0 mt-1 text-[15px] text-muted-foreground">
              {[form.competition, form.date && dayFormat.format(new Date(`${form.date}T00:00:00Z`)), form.time && `${form.time.replace(':', '.')} WIB`].filter(Boolean).join(' · ')}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-[1.1fr_1fr_1fr] gap-3 border-t border-border py-3 text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">
          <span>Kebutuhan</span><span>Sumber</span><span>Laga terpilih</span>
        </div>
        <ul className="m-0 list-none p-0">
          {Object.entries(needs).map(([need, spec]) => {
            const kind = sourceOf(need, form);
            const state = rowState(need, kind, form);
            const error = errors[spec.field] ?? errors[idField[kind]];
            return (
              <li key={need} className={cn('grid grid-cols-[1.1fr_1fr_1fr] items-center gap-3 border-t border-border py-5', focus === need && 'relative before:absolute before:inset-y-2 before:-left-[26px] before:w-[3px] before:rounded before:bg-primary')}>
                <Button type="button" variant="toggle" aria-pressed={focus === need} onClick={() => onFocus(need)} className="min-w-0 justify-self-start">
                  <spec.icon aria-hidden="true" /><span className="truncate">{spec.title}</span>
                </Button>
                <select
                  value={kind}
                  onChange={(event) => choose(need, event.target.value)}
                  onFocus={() => onFocus(need)}
                  aria-label={`Sumber ${spec.title.toLowerCase()}`}
                  className="h-[42px] w-full min-w-0 rounded-xl border border-input bg-black/20 px-3 text-[15px] font-semibold"
                >
                  {spec.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
                <div className="min-w-0">
                  <StatusBadge tone={state.tone} icon={state.icon}>{state.label}</StatusBadge>
                  {state.detail && <p className="m-0 mt-1.5 ml-1 truncate text-[13px] text-muted-foreground">{state.detail}</p>}
                  {error && <p className="m-0 mt-1 text-[13px] text-destructive" role="alert">{error}</p>}
                </div>
              </li>
            );
          })}
        </ul>
        {children}
      </GlassCard>
      <Picker key={focus} need={focus} form={form} set={set} suggested={focus === 'stats' && suggestedStats && sourceOf('stats', form) === suggestedStats} />
    </div>
  );
}
