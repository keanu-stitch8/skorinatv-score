'use client';

import { cn } from 'cn';
import {
  CalendarDaysIcon, CircleCheckIcon, CircleDashedIcon, CopyPlusIcon, EllipsisIcon, RadioIcon, Trash2Icon, TriangleAlertIcon, TrophyIcon,
} from 'lucide-react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/shadcn/popover';
import { GlassCard } from '@/components/shell/glass-card';
import { kickoffLabel, matchTitle, publicMatch } from '../lib/match';
import { readiness } from '../lib/readiness';
import { ConfirmButton } from './confirm-button';
import { sendJson, useConfigAction } from './use-matches';

const stateStyle = {
  ok: { icon: CircleCheckIcon, className: 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400' },
  warn: { icon: TriangleAlertIcon, className: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300' },
  off: { icon: CircleDashedIcon, className: 'border-border text-muted-foreground' },
};

function SmallCrest({ url, team }) {
  return url
    ? <img src={url} alt={`Logo ${team}`} className="size-12 shrink-0 object-contain" />
    : <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-sm font-semibold text-muted-foreground" aria-hidden="true">{team.slice(0, 2).toUpperCase()}</span>;
}

/** "Siap siaran n/m": what the match still lacks before air. Each item opens the tab that fixes it. */
function ReadinessChecklist({ match, onOpen }) {
  const { ready, total, items } = readiness(match);
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
      <p className="m-0 mr-2 text-sm font-semibold">
        Siap siaran <span className={cn('tabular-nums', ready === total ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-300')}>{ready}/{total}</span>
      </p>
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label="Siap siaran">
        {items.map((item) => {
          const { icon: Icon, className } = stateStyle[item.state];
          return (
            <li key={item.key}>
              <button
                type="button"
                onClick={() => onOpen(item.tab)}
                title={item.detail}
                className={cn('flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors hover:bg-secondary', className)}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="font-medium">{item.label}</span>
                {item.state !== 'ok' && <span className="text-xs opacity-80">· {item.detail}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Head of a saved match: crests, teams, competition and kickoff, the active badge or Aktifkan, Duplikat, and a menu
 * with Hapus (inactive matches only), then the "Siap siaran" checklist.
 */
export function MatchHeader({ match, active, onActivate, onDuplicated, onDeleted, onOpenTab }) {
  const view = publicMatch(match);
  const duplicate = useConfigAction(() => sendJson(`/api/config/matches/${match.id}/duplicate`, 'POST'));
  const remove = useConfigAction(() => sendJson(`/api/config/matches/${match.id}`, 'DELETE'));
  const title = matchTitle(match);

  return (
    <GlassCard className="grid gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex shrink-0 items-center gap-1">
          <SmallCrest url={view.homeLogoUrl} team={match.homeName} />
          <SmallCrest url={view.awayLogoUrl} team={match.awayName} />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-2xl leading-tight font-semibold tracking-tight text-balance">
            {match.homeName} <span className="text-base font-medium text-muted-foreground">vs</span> {match.awayName}
          </h1>
          <p className="m-0 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {match.competition && <span className="flex items-center gap-1.5"><TrophyIcon className="size-4" aria-hidden="true" />{match.competition}</span>}
            <span className="flex items-center gap-1.5"><CalendarDaysIcon className="size-4" aria-hidden="true" />{kickoffLabel(match.kickoffAt)}</span>
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {active ? (
            <Badge className="gap-1.5 px-3 py-1.5"><RadioIcon className="size-3.5" aria-hidden="true" />AKTIF</Badge>
          ) : (
            <ConfirmButton
              variant="default"
              title={`Jadikan ${title} aktif?`}
              description="Videotron, grafik skor, statistik, lineup, dan overlay live reaction langsung pindah ke laga ini."
              confirmLabel="Jadikan aktif"
              onConfirm={() => onActivate(match.id)}
            >
              <RadioIcon aria-hidden="true" />Aktifkan
            </ConfirmButton>
          )}
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={duplicate.isPending}
            onClick={() => duplicate.mutate(undefined, { onSuccess: (body) => onDuplicated(body.match) })}
          >
            <CopyPlusIcon aria-hidden="true" />Duplikat
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="icon" className="rounded-full" aria-label={`Menu ${title}`}>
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
      {duplicate.error && <p className="m-0 text-sm text-destructive" role="alert">{duplicate.error.message}</p>}
      <ReadinessChecklist match={match} onOpen={onOpenTab} />
    </GlassCard>
  );
}
