'use client';

import { cn } from 'cn';
import { ChevronRightIcon, HistoryIcon, PlusIcon, RadioIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { GlassCard } from '@/components/shell/glass-card';
import { ActiveBadge } from '@/components/shell/status-badge';
import { kickoffParts, matchTitle, publicMatch } from '../lib/match';
import { groupMatches } from '../lib/readiness';
import { TeamCrest } from './team-crest';

const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric' });
/** Earlier matches shown before "Lihat semua laga". */
const recent = 3;

/** "17 Des 2026 · 19.00" */
function rowLabel(kickoffAt) {
  return `${dayFormat.format(new Date(kickoffAt))} · ${kickoffParts(kickoffAt).time.replace(':', '.')}`;
}

function Team({ match, side, url }) {
  return (
    <span className="flex min-h-[29px] items-center gap-2.5 text-base font-bold">
      <TeamCrest url={url} name={match[`${side}Name`]} color={match[`${side}Color`]} />
      <span className="min-w-0 break-words">{match[`${side}Name`]}</span>
    </span>
  );
}

/**
 * The active match on top, then matches by day: today, upcoming and earlier (the three latest, then "Lihat semua
 * laga"). A click only opens the match; activating is done in its header.
 */
export function MatchList({ matches, activeId, selectedId, onSelect }) {
  const [all, setAll] = useState(false);
  const groups = groupMatches(matches, new Date(), activeId);
  const hidden = groups.find((group) => group.label === 'Sebelumnya')?.matches.length - recent;

  return (
    <GlassCard className="flex flex-col gap-1 self-start px-3.5 pt-5 pb-3 lg:sticky lg:top-5 lg:max-h-[calc(100vh-7rem)]">
      <div className="mx-1.5 mb-1 flex items-center justify-between gap-2">
        <h2 className="m-0 text-[19px] font-bold tracking-tight">Pertandingan</h2>
        <Button type="button" size="sm" onClick={() => onSelect(null)}><PlusIcon aria-hidden="true" />Baru</Button>
      </div>
      <div className="-mx-1 min-h-0 overflow-y-auto px-1">
        {matches.length === 0 && <p className="m-2 text-sm text-muted-foreground">Belum ada laga. Tekan Baru untuk membuat yang pertama.</p>}
        {groups.map((group) => {
          const shown = group.label === 'Sebelumnya' && !all ? group.matches.slice(0, recent) : group.matches;
          return (
            <section key={group.label}>
              <h3 className="m-0 mx-2.5 mt-3 mb-1 text-[11.5px] font-bold tracking-[0.12em] text-muted-foreground uppercase">{group.label}</h3>
              <ul className="m-0 list-none p-0">
                {shown.map((match) => {
                  const active = match.id === activeId;
                  const selected = match.id === selectedId;
                  const view = publicMatch(match);
                  return (
                    <li key={match.id} className="border-border not-first:border-t has-[[aria-current]]:border-transparent [&:has([aria-current])+li]:border-transparent">
                      <button
                        type="button"
                        aria-current={selected ? 'true' : undefined}
                        aria-label={`${matchTitle(match)}${active ? ' (aktif)' : ''}`}
                        onClick={() => onSelect(match.id)}
                        className={cn(
                          'my-px w-full rounded-[17px] border border-transparent px-3.5 py-2.5 text-left transition-colors hover:bg-secondary',
                          selected && 'border-primary/45 bg-[linear-gradient(112deg,rgb(255_52_74/0.1),rgb(255_52_74/0.03))]',
                        )}
                      >
                        <span className="mb-2 flex h-[21px] items-center justify-between gap-2">
                          <span className="truncate text-[13px] font-semibold text-foreground/80 tabular-nums">{rowLabel(match.kickoffAt)}</span>
                          {active
                            ? <ActiveBadge icon={RadioIcon} className="h-[23px] px-2" />
                            : !selected && <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                        </span>
                        <Team match={match} side="home" url={view.homeLogoUrl} />
                        <Team match={match} side="away" url={view.awayLogoUrl} />
                        {match.competition && <span className="mt-2 block text-[13px] break-words text-muted-foreground">{match.competition}</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setAll((value) => !value)}
          className="mt-1 flex items-center justify-center gap-2 border-t border-border pt-2.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <HistoryIcon className="size-4" aria-hidden="true" />{all ? 'Tampilkan yang terbaru' : `Lihat semua laga (${hidden} lagi)`}
        </button>
      )}
    </GlassCard>
  );
}
