'use client';

import { CalendarSearchIcon, CircleCheckIcon, ClipboardListIcon, GaugeIcon, LightbulbIcon, PencilIcon } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { StatusBadge } from '@/components/shell/status-badge';
import { idField, providerLabel, scheduleFromResult } from '../lib/match';
import { AseanLookup } from './asean-lookup';
import { MatchSearch, searchNote } from './match-search';
import { MilklifeLookup } from './milklife-lookup';

const providers = [
  { value: 'betsapi', label: 'BetsAPI' },
  { value: 'espn', label: 'ESPN' },
  { value: 'sportapi', label: 'SportAPI' },
  { value: 'milklife', label: 'MilkLife' },
  { value: 'asean', label: 'ASEAN United FC' },
  { value: 'manual', label: 'Isi manual' },
];

export function Field({ id, label, error, children }) {
  return (
    <div className="grid gap-2">
      <Label htmlFor={id} className="text-sm font-semibold">{label}</Label>
      {children}
      {error && <p id={`${id}-error`} className="m-0 text-sm text-destructive">{error}</p>}
    </div>
  );
}

const field = 'h-11 rounded-xl bg-black/20 text-[15px]';

/** Where each competition's data is best read, shown under the match details. */
export function suggestionFor(competition) {
  const name = String(competition ?? '').toLowerCase();
  if (/super league|liga 1|bri/.test(name)) {
    return { stats: 'ileague', title: 'Saran untuk BRI Super League', text: 'Gunakan skor dan lineup dari BetsAPI. Hubungkan statistik resmi dari ileague.id pada langkah berikutnya.' };
  }
  if (/asean|shopee|club championship/.test(name)) {
    return { stats: 'asean', title: 'Saran untuk Shopee Cup', text: 'Gunakan skor dari BetsAPI. Statistik dan lineup resmi dari aseanutdfc.com (Opta) pada langkah berikutnya.' };
  }
  return null;
}

export function Nudge({ icon: Icon, title, children }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-foreground/[0.04] px-4 py-3.5 text-sm text-foreground/80">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p className="m-0"><b className="block text-foreground">{title}</b>{children}</p>
    </div>
  );
}

/**
 * Find the schedule at a provider (or type it) on the left, check the match details on the right. A new match starts
 * on BetsAPI; an existing one on the provider its score comes from, so editing does not load an unrelated list.
 */
export function ScheduleStep({ form, errors, set, picked, onPicked, initialTab = 'betsapi', title = 'Cari jadwal', aside, note }) {
  const [tab, setTab] = useState(picked ?? initialTab);
  // Date-based searches share the last day the operator browsed.
  const [searchDate, setSearchDate] = useState(null);
  const suggestion = suggestionFor(form.competition);

  function pick(kind, result) {
    set(scheduleFromResult(kind, result));
    onPicked(kind);
  }

  const search = (
    <>
        <CardHeading icon={CalendarSearchIcon} title={title} className="mb-0">
          <select
            value={tab}
            onChange={(event) => setTab(event.target.value)}
            aria-label="Sumber jadwal"
            className="h-[38px] rounded-xl border border-input bg-black/20 px-3 text-sm font-bold"
          >
            {providers.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </CardHeading>
        {(tab === 'espn' || tab === 'sportapi' || tab === 'betsapi') && (
          <MatchSearch
            key={tab} kind={tab} initialDate={searchDate ?? form.date} onDateChange={setSearchDate}
            home={form.homeName} away={form.awayName} selectedId={form[idField[tab]] || null} onPick={(result) => pick(tab, result)}
          />
        )}
        {tab === 'milklife' && <MilklifeLookup initialId={form.milklifeMatchId} onPick={(result) => pick('milklife', result)} />}
        {tab === 'asean' && (
          <AseanLookup initialId={form.aseanMatchId} date={searchDate ?? form.date} home={form.homeName} away={form.awayName} onPick={(result) => pick('asean', result)} />
        )}
        {tab === 'manual' && <p className="m-0 text-sm text-muted-foreground">Isi tim, kompetisi, dan jadwal langsung di Detail laga.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
          {tab !== 'manual'
            ? <button type="button" onClick={() => setTab('manual')} className="flex items-center gap-2 font-semibold hover:text-foreground"><PencilIcon className="size-4" aria-hidden="true" />Isi jadwal manual</button>
            : <span />}
          <span>Ganti {providers.find((item) => item.value === tab)?.label} untuk mencari di sumber lain.</span>
        </div>
        {searchNote[tab] && <Nudge icon={GaugeIcon} title={searchNote[tab].title}>{searchNote[tab].text}</Nudge>}
    </>
  );
  const fields = (
    <>
        <div className="grid gap-4 sm:grid-cols-2">
          {[['home', 'Kandang · Kiri'], ['away', 'Tamu · Kanan']].map(([side, title]) => {
            const name = `${side}Name`;
            return (
              <Field key={side} id={name} label={title} error={errors[name]}>
                <Input id={name} className={field} value={form[name]} maxLength={40} required aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} onChange={(event) => set({ [name]: event.target.value })} />
              </Field>
            );
          })}
        </div>
        <Field id="competition" label="Kompetisi di layar" error={errors.competition}>
          <Input id="competition" className={field} value={form.competition} maxLength={60} placeholder="mis. BRI Super League" onChange={(event) => set({ competition: event.target.value })} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="date" label="Tanggal" error={errors.kickoff}>
            <Input id="date" type="date" className={field} value={form.date} required aria-invalid={Boolean(errors.kickoff)} onChange={(event) => set({ date: event.target.value })} />
          </Field>
          <Field id="time" label="Kickoff (WIB)">
            <Input id="time" type="time" className={field} value={form.time} required onChange={(event) => set({ time: event.target.value })} />
          </Field>
        </div>
    </>
  );

  // With `aside` (duplicating a match): one card with the search and the details, the aside on the right.
  if (aside) {
    return (
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <GlassCard className="grid gap-4 p-[26px]">
          {search}
          {fields}
          {note}
        </GlassCard>
        {aside}
      </div>
    );
  }

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <GlassCard className="grid gap-4 p-[26px]">
        {search}
      </GlassCard>

      <GlassCard className="grid gap-4 p-[26px]">
        <CardHeading icon={ClipboardListIcon} title="Detail laga" className="mb-0">
          {picked && form[idField[picked]] && <StatusBadge tone="ok" icon={CircleCheckIcon}>Dari {providerLabel[picked]}</StatusBadge>}
        </CardHeading>
        {fields}
        {suggestion && <Nudge icon={LightbulbIcon} title={suggestion.title}>{suggestion.text}</Nudge>}
      </GlassCard>
    </div>
  );
}
