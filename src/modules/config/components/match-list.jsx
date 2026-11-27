'use client';

import { cn } from 'cn';
import { ListIcon, PlusIcon } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { kickoffLabel, matchTitle, providerLabel } from '../lib/match';
import { ConfirmButton } from './confirm-button';

/** Every match shows its state: the active one a badge, the others a button that makes them active. */
export function MatchList({ matches, activeId, selectedId, onSelect, onActivate }) {
  return (
    <GlassCard className="self-start">
      <CardHeading icon={ListIcon} title="Pertandingan">
        <Button type="button" size="sm" className="rounded-full" onClick={() => onSelect(null)}>
          <PlusIcon aria-hidden="true" />Baru
        </Button>
      </CardHeading>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {matches.map((match) => (
          <li key={match.id} className="relative">
            <button
              type="button"
              aria-current={match.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(match.id)}
              className={cn(
                'w-full rounded-2xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-secondary',
                match.id === selectedId && 'border-border bg-secondary',
              )}
            >
              <span className="block truncate pr-24 text-sm font-semibold">{kickoffLabel(match.kickoffAt)}</span>
              {match.competition && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{match.competition}</span>}
              <span className="mt-0.5 block truncate text-sm">{matchTitle(match)}</span>
              <span className="mt-0.5 grid text-xs text-muted-foreground">
                <span>API Skor: {providerLabel[match.scoreSource] ?? 'Manual'}</span>
                <span>API Statistik: {providerLabel[match.statsSource] ?? '–'}</span>
              </span>
            </button>
            {/* Beside the row button, not inside it: a button cannot contain another. */}
            <span className="absolute top-2 right-3">
              {match.id === activeId ? (
                <Badge>Aktif</Badge>
              ) : (
                <ConfirmButton
                  size="sm"
                  title={`Jadikan ${matchTitle(match)} aktif?`}
                  description="Videotron dan grafik statistik langsung pindah ke laga ini."
                  confirmLabel="Jadikan aktif"
                  onConfirm={() => onActivate(match.id)}
                >
                  Aktifkan
                </ConfirmButton>
              )}
            </span>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
