'use client';

import { cn } from 'cn';
import { ListIcon, PlusIcon } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { kickoffLabel, matchTitle, providerLabel } from '../lib/match';

export function MatchList({ matches, activeId, selectedId, onSelect }) {
  return (
    <GlassCard className="self-start">
      <CardHeading icon={ListIcon} title="Pertandingan">
        <Button type="button" size="sm" className="rounded-full" onClick={() => onSelect(null)}>
          <PlusIcon aria-hidden="true" />Baru
        </Button>
      </CardHeading>
      <ul className="m-0 grid list-none gap-1.5 p-0">
        {matches.map((match) => (
          <li key={match.id}>
            <button
              type="button"
              aria-current={match.id === selectedId ? 'true' : undefined}
              onClick={() => onSelect(match.id)}
              className={cn(
                'w-full rounded-2xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-secondary',
                match.id === selectedId && 'border-border bg-secondary',
              )}
            >
              <span className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{kickoffLabel(match.kickoffAt)}</span>
                {match.id === activeId && <Badge className="shrink-0">Aktif</Badge>}
              </span>
              {match.competition && <span className="mt-0.5 block truncate text-xs text-muted-foreground">{match.competition}</span>}
              <span className="mt-0.5 block truncate text-sm">{matchTitle(match)}</span>
              <span className="mt-0.5 grid text-xs text-muted-foreground">
                <span>API Skor: {providerLabel[match.scoreSource] ?? 'Manual'}</span>
                <span>API Statistik: {providerLabel[match.statsSource] ?? '–'}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </GlassCard>
  );
}
