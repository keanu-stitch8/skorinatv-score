'use client';

import { cn } from 'cn';
import {
  CalendarDaysIcon, CircleCheckIcon, CircleDashedIcon, ClockIcon, CopyPlusIcon, EllipsisIcon, RadioIcon, Trash2Icon,
  TriangleAlertIcon, TrophyIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/shadcn/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { GlassCard } from '@/components/shell/glass-card';
import { ActiveBadge } from '@/components/shell/status-badge';
import { kickoffParts, matchTitle, publicMatch } from '../lib/match';
import { readiness } from '../lib/readiness';
import { ActivateDialog } from './activate-dialog';
import { ConfirmButton } from './confirm-button';
import { TeamCrest } from './team-crest';
import { sendJson, useConfigAction } from './use-matches';

const dayFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

const chipStyle = {
  ok: { icon: CircleCheckIcon, chip: 'border-foreground/[0.07] bg-foreground/[0.03]', icon_: 'text-ok' },
  warn: { icon: TriangleAlertIcon, chip: 'border-amber-300/20 bg-amber-400/[0.09] text-warn', icon_: '' },
  wait: { icon: ClockIcon, chip: 'border-amber-300/20 bg-amber-400/[0.09] text-warn', icon_: '' },
  off: { icon: CircleDashedIcon, chip: 'border-dashed border-foreground/15 text-muted-foreground', icon_: '' },
};

/**
 * "Siap siaran n/m": what the match still lacks before air. Each item opens the tab that fixes it. `live` overrides
 * items with what the feeds of the active match report (a line-up not released yet).
 */
function ReadinessChecklist({ match, live, onOpen }) {
  const base = readiness(match);
  const items = base.items.map((item) => ({ ...item, ...live?.[item.key] }));
  const counted = items.filter((item) => item.state !== 'off');
  const ready = counted.filter((item) => item.state === 'ok').length;
  return (
    <div className="flex min-h-[63px] flex-wrap items-center gap-3 border-t border-border bg-black/5 px-[22px] py-3 dark:bg-[#0b1321a1]">
      <p className="m-0 flex items-center gap-2.5 text-[15px] font-bold">
        Siap siaran <span className="text-sm text-foreground/75 tabular-nums">{ready}/{counted.length}</span>
      </p>
      <span className="mx-1 hidden h-6 w-px bg-border sm:block" aria-hidden="true" />
      <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0" aria-label="Siap siaran">
        {items.map((item) => {
          const style = chipStyle[item.state];
          const Icon = style.icon;
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => onOpen(item.tab)}
                title={item.detail}
                className={cn('flex h-[34px] items-center gap-[7px] rounded-[11px] border px-3 text-sm font-semibold transition-colors hover:bg-secondary', style.chip)}
              >
                <Icon className={cn('size-4 shrink-0', style.icon_)} aria-hidden="true" />
                {item.label}{item.state !== 'ok' && <span className="font-semibold"> · {item.detail}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Head of a saved match over a faded copy of its score artwork: crests, teams, competition and kickoff, AKTIF or
 * Aktifkan, Duplikat, and a menu with Hapus (inactive matches only), then the "Siap siaran" checklist.
 */
export function MatchHeader({ match, active, current, live, onActivate, onDeleted, onOpenTab }) {
  const view = publicMatch(match);
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}`, 'DELETE'));
  const title = matchTitle(match);
  const artwork = view.scoreArtworkUrl ?? view.artworkUrl;

  return (
    <GlassCard className="relative isolate overflow-hidden p-0 dark:[background:linear-gradient(100deg,#1e2b42_1%,#192335_55%,#241927)]">
      {artwork && (
        <img src={artwork} alt="" aria-hidden="true" className="absolute inset-y-0 right-0 left-[35%] -z-10 size-auto h-full w-[65%] object-cover opacity-30 [mask-image:linear-gradient(90deg,transparent,#000_82%)]" />
      )}
      <div className="flex min-h-[103px] flex-wrap items-center gap-[18px] px-[23px] py-4">
        <div className="flex shrink-0 items-center gap-[5px]">
          <TeamCrest url={view.homeLogoUrl} name={match.homeName} color={match.homeColor} size={46} />
          <TeamCrest url={view.awayLogoUrl} name={match.awayName} color={match.awayColor} size={46} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-[28px] leading-tight font-bold tracking-[-0.025em] text-balance">
            {match.homeName} <span className="text-[0.78em] font-semibold text-muted-foreground">vs</span> {match.awayName}
          </h1>
          <p className="m-0 mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-foreground/75">
            {match.competition && <><span className="flex items-center gap-1.5"><TrophyIcon className="size-4" aria-hidden="true" />{match.competition}</span><i className="size-[3px] rounded-full bg-muted-foreground" /></>}
            <span className="flex items-center gap-1.5"><CalendarDaysIcon className="size-4" aria-hidden="true" />{dayFormat.format(new Date(match.kickoffAt))}</span>
            <i className="size-[3px] rounded-full bg-muted-foreground" />
            <span className="flex items-center gap-1.5"><ClockIcon className="size-4" aria-hidden="true" />{kickoffParts(match.kickoffAt).time.replace(':', '.')} WIB</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          {active
            ? <ActiveBadge icon={RadioIcon} className="mr-2" />
            : <ActivateDialog match={match} current={current} onActivate={onActivate} />}
          <Button asChild variant="outline" className="dark:bg-[#11192788]">
            <Link href={`/config/duplikat/${match.id}`}><CopyPlusIcon aria-hidden="true" />Duplikat</Link>
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="icon" className="dark:bg-[#11192788]" aria-label={`Menu ${title}`}>
                <EllipsisIcon aria-hidden="true" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-64 p-2">
              {active ? (
                <p className="m-0 p-2 text-sm text-muted-foreground">Laga aktif tidak bisa dihapus. Aktifkan laga lain dulu.</p>
              ) : (
                <ConfirmButton
                  variant="destructive"
                  className="w-full justify-start"
                  title={`Hapus ${title}?`}
                  description="Pengaturan, artwork, logo, host, dan skor laga ini dihapus permanen."
                  confirmLabel="Hapus"
                  onConfirm={() => remove.mutateAsync().then(onDeleted)}
                >
                  <Trash2Icon aria-hidden="true" />Hapus laga
                </ConfirmButton>
              )}
            </PopoverContent>
          </Popover>
        </div>
      </div>
      <ReadinessChecklist match={match} live={live} onOpen={onOpenTab} />
    </GlassCard>
  );
}
