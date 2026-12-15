'use client';

import { UsersIcon } from 'lucide-react';
import { cn } from 'cn';
import { idField } from '../lib/match';

const options = [
  { value: 'betsapi', label: 'BetsAPI', note: 'Lineup dan pelatih. Shopee Cup sering kosong.' },
  { value: 'asean', label: 'ASEAN United FC', note: 'Shopee Cup (Opta). Pelatih dari BetsAPI bila ada.' },
  { value: '', label: 'Tanpa lineup', note: '/lineup menulis "Lineup belum tersedia".' },
];

/**
 * Where /lineup reads from. The line-up has no search of its own: it reuses the BetsAPI or ASEAN match picked for
 * score or stats, so an option without that match is disabled. New matches start from `lineupFor` (see below).
 * @param {{form: object, value: string, onSelect: (value: string) => void, error?: string}} props
 */
export function LineupSource({ form, value, onSelect, error }) {
  return (
    <div className="grid gap-2 border-t border-border pt-4">
      <p className="m-0 flex items-center gap-2 text-sm font-medium"><UsersIcon className="size-4" aria-hidden="true" />Sumber lineup</p>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Sumber lineup">
        {options.map((option) => {
          const missing = option.value && !form[idField[option.value]];
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={value === option.value}
              disabled={Boolean(missing)}
              onClick={() => onSelect(option.value)}
              className={cn(
                'grid gap-1 rounded-2xl border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                value === option.value ? 'border-primary bg-primary/10' : 'border-border hover:bg-secondary',
              )}
            >
              <span className="text-sm font-medium">{option.label}</span>
              <span className="text-xs text-muted-foreground">
                {missing ? `Pilih laga ${option.label} dulu di sumber skor atau statistik.` : option.note}
              </span>
            </button>
          );
        })}
      </div>
      {error && <p className="m-0 text-sm text-destructive" role="alert">{error}</p>}
    </div>
  );
}

/**
 * The line-up source a form saves: the operator's pick, or for a new match ASEAN when stats come from aseanutdfc.com,
 * else BetsAPI when a BetsAPI match is picked, else none.
 */
export function lineupFor(form) {
  if (form.lineupSource != null) return form.lineupSource;
  if (form.statsSource === 'asean' && form.aseanMatchId) return 'asean';
  return form.betsapiEventId ? 'betsapi' : '';
}
