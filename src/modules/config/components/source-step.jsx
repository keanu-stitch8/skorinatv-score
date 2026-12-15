'use client';

import { CheckIcon, RefreshCwIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { cn } from 'cn';
import { idField, labelField, providerLabel, sourceFromResult } from '../lib/match';
import { AseanLookup } from './asean-lookup';
import { IleagueLookup } from './ileague-lookup';
import { MatchSearch } from './match-search';
import { MilklifeLookup } from './milklife-lookup';

/** The provider match a source is linked to, with a button to pick another one. */
function LinkedMatch({ kind, form, onChange }) {
  const id = form[idField[kind]];
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
      <CheckIcon className="size-4 shrink-0 text-emerald-500" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-sm font-medium">{form[labelField[kind]] || 'Laga terhubung'}</p>
        <p className="m-0 truncate font-mono text-xs text-muted-foreground">{providerLabel[kind]} #{id}</p>
      </div>
      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={onChange}>
        <RefreshCwIcon aria-hidden="true" />Ganti laga
      </Button>
    </div>
  );
}

/**
 * Steps 2 and 3: pick where a value comes from. A provider without a linked match opens its search inline,
 * ranked by the step 1 team names; picking a result stores only the provider ID and label.
 * @param {{title: string, icon: object, options: Array<{value: string, label: string, note: string}>, value: string,
 *   onSelect: (value: string) => void, form: object, set: (patch: object) => void, error?: string, children?: React.ReactNode}} props
 */
export function SourceStep({ title, icon, options, value, onSelect, form, set, error, children }) {
  const [searching, setSearching] = useState(false);
  // Keep the browsed date across providers, like the schedule step.
  const [searchDate, setSearchDate] = useState(null);
  const provider = idField[value] ? value : null;
  const linked = provider && form[idField[provider]];

  function pick(result) {
    set(sourceFromResult(provider, result));
    setSearching(false);
  }

  return (
    <GlassCard className="grid gap-4">
      <CardHeading icon={icon} title={title} />
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label={title}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => { onSelect(option.value); setSearching(false); }}
            className={cn(
              'grid gap-1 rounded-2xl border p-3 text-left transition-colors',
              value === option.value ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
            )}
          >
            <span className="text-sm font-medium">{option.label}</span>
            <span className="text-xs text-muted-foreground">{option.note}</span>
          </button>
        ))}
      </div>

      {provider && linked && !searching && <LinkedMatch kind={provider} form={form} onChange={() => setSearching(true)} />}
      {provider && (!linked || searching) && (
        <div className="grid gap-2">
          <p className="m-0 text-sm">Pilih laga di {providerLabel[provider]}:</p>
          {provider === 'milklife' && <MilklifeLookup initialId={form.milklifeMatchId} onPick={pick} />}
          {provider === 'asean' && <AseanLookup initialId={form.aseanMatchId} date={form.date} home={form.homeName} away={form.awayName} onPick={pick} />}
          {provider === 'ileague' && <IleagueLookup initialId={form.ileagueMatchId} date={form.date} home={form.homeName} away={form.awayName} onPick={pick} />}
          {(provider === 'espn' || provider === 'sportapi' || provider === 'betsapi') && (
            <MatchSearch
              key={provider} kind={provider} initialDate={searchDate ?? form.date} onDateChange={setSearchDate}
              home={form.homeName} away={form.awayName} onPick={pick}
            />
          )}
        </div>
      )}
      {error && <p className="m-0 text-sm text-destructive" role="alert">{error}</p>}
      {children}
    </GlassCard>
  );
}
