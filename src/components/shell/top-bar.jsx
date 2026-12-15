'use client';

import { RadioIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { kickoffLabel, matchTitle, shortTitle } from '@/modules/config/lib/match';
import { CommandSearch } from './command-search';
import { Notifications } from './notifications';
import { ThemeToggle } from './theme-toggle';

const clockFormat = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false });

/** "17.45 WIB", refreshed every few seconds; empty until mounted so the server and client render agree. */
function Clock() {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const timer = setInterval(tick, 5000);
    return () => clearInterval(timer);
  }, []);
  return (
    <p className="m-0 hidden w-[5.5rem] shrink-0 text-right text-[15px] font-bold tabular-nums lg:block" aria-label="Jam WIB">
      {now ? `${clockFormat.format(now).replace(':', '.')} WIB` : ''}
    </p>
  );
}

export function TopBar({ snapshot, connectionError, matches, logout }) {
  const { match } = snapshot;
  return (
    <header className="flex h-16 items-center gap-3.5 rounded-full border border-border bg-card pr-3 pl-3 backdrop-blur-xl dark:border-white/[0.125] dark:bg-white/[0.05]">
      <div className="flex shrink-0 items-center gap-3">
        <span className="grid size-[41px] place-items-center rounded-full bg-primary pr-0.5 font-[Arial] text-[19px] font-black tracking-[-0.08em] text-white italic" aria-hidden="true">SK</span>
        <span className="hidden text-lg font-bold tracking-tight xl:inline">Operator Skorina</span>
      </div>
      <span className="hidden h-6 w-px bg-border xl:block" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 items-center gap-2.5" title={match ? `${matchTitle(match)} · ${kickoffLabel(match.kickoffAt)}` : undefined}>
        <RadioIcon className="size-4 shrink-0 text-ok" aria-hidden="true" />
        <div className="min-w-0">
          <p className="m-0 truncate text-[10.5px] font-bold tracking-[0.13em] text-muted-foreground uppercase">Output aktif</p>
          <p className="m-0 truncate text-[15px] font-bold">{match ? shortTitle(match) : 'Belum ada laga aktif'}</p>
        </div>
      </div>
      <CommandSearch matches={matches} />
      <ThemeToggle />
      <Notifications snapshot={snapshot} connectionError={connectionError} />
      <span className="hidden h-6 w-px bg-border lg:block" aria-hidden="true" />
      <Clock />
      {logout && (
        <form method="post" action="/api/logout">
          <Button type="submit" variant="ghost" size="sm">Keluar</Button>
        </form>
      )}
    </header>
  );
}
