'use client';

import { cn } from 'cn';
import { PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { matchTitle, shortKickoff } from '@/modules/config/lib/match';
import { sendJson, useConfigAction } from '@/modules/config/components/use-matches';

export function ActivateDialog({ match, onClose }) {
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));
  return (
    <Dialog open={Boolean(match)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle>Pindah ke {match && matchTitle(match)}?</DialogTitle>
        <DialogDescription>Videotron dan grafik statistik langsung pindah ke laga ini.</DialogDescription>
        {activate.error && <p className="m-0 text-sm text-destructive" role="alert">{activate.error.message}</p>}
        <div className="flex justify-end gap-2">
          <DialogClose asChild><Button variant="ghost" className="rounded-full">Batal</Button></DialogClose>
          <Button className="rounded-full" disabled={activate.isPending} onClick={() => activate.mutate(match.id, { onSuccess: onClose })}>
            Pindah
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function MatchPills({ matches, activeId }) {
  const [target, setTarget] = useState(null);

  return (
    <>
      <nav
        aria-label="Pilih pertandingan aktif"
        className="fixed bottom-4 left-1/2 z-40 flex max-w-[calc(100%-2rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-border bg-card p-1.5 backdrop-blur-xl"
      >
        {matches.map((match) => {
          const active = match.id === activeId;
          return (
            <button
              key={match.id}
              type="button"
              aria-current={active ? 'true' : undefined}
              onClick={() => !active && setTarget(match)}
              className={cn(
                'shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap transition-colors',
                active ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              )}
            >
              {matchTitle(match)} <span className="opacity-70">{shortKickoff(match.kickoffAt)}</span>
            </button>
          );
        })}
        <Link
          href="/config?new=1"
          aria-label="Pertandingan baru"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-foreground text-background"
        >
          <PlusIcon className="size-4" aria-hidden="true" />
        </Link>
      </nav>
      <ActivateDialog match={target} onClose={() => setTarget(null)} />
    </>
  );
}
