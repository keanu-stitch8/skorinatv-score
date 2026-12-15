'use client';

import { cn } from 'cn';
import { ListIcon, PlusIcon, RadioIcon } from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { CardHeading, GlassCard } from '@/components/shell/glass-card';
import { kickoffParts, matchTitle } from '../lib/match';
import { groupMatches } from '../lib/readiness';

const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' });

/** "17 Des 2026 · 19.00" */
function rowLabel(kickoffAt) {
  return `${dayFormat.format(new Date(kickoffAt))} · ${kickoffParts(kickoffAt).time.replace(':', '.')}`;
}

/** Matches by day: today, upcoming and earlier. A click only opens the match; activating is done in its header. */
export function MatchList({ matches, activeId, selectedId, onSelect }) {
  return (
    <GlassCard className="self-start">
      <CardHeading icon={ListIcon} title="Pertandingan">
        <Button type="button" size="sm" className="rounded-full" onClick={() => onSelect(null)}>
          <PlusIcon aria-hidden="true" />Baru
        </Button>
      </CardHeading>
      {matches.length === 0 && <p className="m-0 text-sm text-muted-foreground">Belum ada laga. Tekan Baru untuk membuat yang pertama.</p>}
      {groupMatches(matches).map((group) => (
        <section key={group.label} className="mt-3 first:mt-0">
          <h3 className="m-0 mb-1.5 px-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">{group.label}</h3>
          <ul className="m-0 grid list-none gap-1.5 p-0">
            {group.matches.map((match) => {
              const active = match.id === activeId;
              return (
                <li key={match.id}>
                  <button
                    type="button"
                    aria-current={match.id === selectedId ? 'true' : undefined}
                    aria-label={`${matchTitle(match)}${active ? ' (aktif)' : ''}`}
                    onClick={() => onSelect(match.id)}
                    className={cn(
                      'w-full rounded-2xl border border-transparent px-3 py-2.5 text-left transition-colors hover:bg-secondary',
                      match.id === selectedId && 'border-border bg-secondary',
                      active && 'border-primary/50',
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs text-muted-foreground tabular-nums">{rowLabel(match.kickoffAt)}</span>
                      {active && <Badge className="shrink-0 gap-1 px-2 py-0 text-[0.7rem]"><RadioIcon className="size-3" aria-hidden="true" />AKTIF</Badge>}
                    </span>
                    <span className="mt-1 block text-sm font-semibold break-words text-pretty">{match.homeName}</span>
                    <span className="block text-sm font-semibold break-words text-pretty">{match.awayName}</span>
                    {match.competition && <span className="mt-0.5 block text-xs break-words text-pretty text-muted-foreground">{match.competition}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </GlassCard>
  );
}
