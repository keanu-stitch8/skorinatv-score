'use client';

import { CalendarSearchIcon, CheckIcon, UsersIcon } from 'lucide-react';
import { useState } from 'react';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { cn } from 'cn';
import { idField, providerLabel, scheduleFromResult } from '../lib/match';
import { AseanLookup } from './asean-lookup';
import { BetsapiLookup } from './betsapi-lookup';
import { MatchSearch } from './match-search';
import { MilklifeLookup } from './milklife-lookup';

const tabs = [
  { value: 'espn', label: 'ESPN' },
  { value: 'sportapi', label: 'SportAPI' },
  { value: 'milklife', label: 'MilkLife' },
  { value: 'asean', label: 'ASEAN United FC' },
  { value: 'betsapi', label: 'BetsAPI' },
  { value: 'manual', label: 'Isi manual' },
];

export function Field({ id, label, error, children }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && <p id={`${id}-error`} className="m-0 text-sm text-destructive">{error}</p>}
    </div>
  );
}

function TeamFields({ side, title, form, errors, set }) {
  const name = `${side}Name`;
  const color = `${side}Color`;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
      <Field id={name} label={title} error={errors[name]}>
        <Input id={name} value={form[name]} maxLength={40} required aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined} onChange={(event) => set({ [name]: event.target.value })} />
      </Field>
      <Field id={color} label="Warna" error={errors[color]}>
        <input id={color} type="color" value={form[color]} onChange={(event) => set({ [color]: event.target.value.toUpperCase() })} className="h-10 w-14 cursor-pointer rounded-xl border border-input bg-transparent p-1" />
      </Field>
    </div>
  );
}

/**
 * Step 1: find the schedule at a provider (or type it), then check the details. A new match starts on ESPN;
 * an existing one on the provider its score comes from, so editing does not load an unrelated list.
 */
export function ScheduleStep({ form, errors, set, picked, onPicked, initialTab = 'espn' }) {
  const [tab, setTab] = useState(picked ?? initialTab);
  // The search date outlives the tabs, so ESPN and SportAPI open on the date the operator last browsed.
  const [searchDate, setSearchDate] = useState(null);

  function pick(kind, result) {
    set(scheduleFromResult(kind, result));
    onPicked(kind);
  }

  return (
    <div className="grid gap-4">
      <GlassCard className="grid gap-4">
        <CardHeading icon={CalendarSearchIcon} title="Cari jadwal" />
        <div className="flex flex-wrap gap-1 rounded-2xl bg-secondary p-1" role="tablist" aria-label="Sumber jadwal">
          {tabs.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn('flex-1 rounded-xl px-3 py-1.5 text-sm transition-colors', tab === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}
            >
              {label}
            </button>
          ))}
        </div>
        <div role="tabpanel">
          {(tab === 'espn' || tab === 'sportapi') && (
            <MatchSearch key={tab} kind={tab} initialDate={searchDate ?? form.date} onDateChange={setSearchDate} onPick={(result) => pick(tab, result)} />
          )}
          {tab === 'milklife' && <MilklifeLookup initialId={form.milklifeMatchId} onPick={(result) => pick('milklife', result)} />}
          {tab === 'asean' && <AseanLookup initialId={form.aseanMatchId} onPick={(result) => pick('asean', result)} />}
          {tab === 'betsapi' && (
            <BetsapiLookup form={form} initialDate={searchDate ?? form.date} onDateChange={setSearchDate} onPick={(result) => pick('betsapi', result)} />
          )}
          {tab === 'manual' && (
            <p className="m-0 text-sm text-muted-foreground">Isi tim, kompetisi, dan jadwal langsung di Detail laga di bawah.</p>
          )}
        </div>
      </GlassCard>

      <GlassCard className="grid gap-4">
        <CardHeading icon={UsersIcon} title="Detail laga">
          {picked && form[idField[picked]] && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-xs text-emerald-600 dark:text-emerald-300">
              <CheckIcon className="size-3.5" aria-hidden="true" />Dari {providerLabel[picked]} · #{form[idField[picked]].split('/').pop().slice(0, 12)}
            </span>
          )}
        </CardHeading>
        <TeamFields side="home" title="Kandang (kiri)" form={form} errors={errors} set={set} />
        <TeamFields side="away" title="Tamu (kanan)" form={form} errors={errors} set={set} />
        <Field id="competition" label="Kompetisi" error={errors.competition}>
          <Input id="competition" value={form.competition} maxLength={60} placeholder="mis. FIFA Matchday" onChange={(event) => set({ competition: event.target.value })} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="date" label="Tanggal (WIB)" error={errors.kickoff}>
            <Input id="date" type="date" value={form.date} required aria-invalid={Boolean(errors.kickoff)} onChange={(event) => set({ date: event.target.value })} />
          </Field>
          <Field id="time" label="Jam kickoff (WIB)">
            <Input id="time" type="time" value={form.time} required onChange={(event) => set({ time: event.target.value })} />
          </Field>
        </div>
      </GlassCard>
    </div>
  );
}
