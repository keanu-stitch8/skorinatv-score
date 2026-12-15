'use client';

import { Button } from '@/components/shadcn/button';
import { matchTitle } from '@/modules/config/lib/match';
import { CommandSearch } from './command-search';
import { Notifications } from './notifications';
import { ThemeToggle } from './theme-toggle';

export function TopBar({ snapshot, connectionError, matches, logout }) {
  const { match } = snapshot;
  return (
    <header className="flex items-center gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-2 backdrop-blur-xl">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/20 text-sm font-semibold text-primary" aria-hidden="true">SK</span>
      <div className="min-w-0 flex-1">
        <p className="m-0 truncate text-[0.65rem] font-semibold tracking-wider text-muted-foreground uppercase">Output aktif</p>
        <p className="m-0 truncate text-sm font-semibold">
          {match ? matchTitle(match) : 'Belum ada pertandingan aktif'}
          {match && <span className="font-normal text-muted-foreground"> · {match.kickoffLabel}</span>}
        </p>
      </div>
      <CommandSearch matches={matches} />
      <ThemeToggle />
      <Notifications snapshot={snapshot} connectionError={connectionError} />
      {logout && (
        <form method="post" action="/api/logout">
          <Button type="submit" variant="ghost" size="sm" className="rounded-full">Keluar</Button>
        </form>
      )}
    </header>
  );
}
