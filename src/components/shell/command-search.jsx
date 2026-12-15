'use client';

import { Button } from '@/components/shadcn/button';
import { ChevronRightIcon, SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { Kbd } from '@/components/shadcn/kbd';
import { kickoffLabel, matchPath, matchTitle } from '@/modules/config/lib/match';

export function CommandSearch({ matches }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const router = useRouter();

  useEffect(() => {
    function onKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const needle = query.trim().toLowerCase();
  const results = matches.filter((match) =>
    `${match.homeName} ${match.awayName} ${match.competition}`.toLowerCase().includes(needle));

  function go(match) {
    setOpen(false);
    setQuery('');
    router.push(matchPath(match, matches));
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="text-muted-foreground max-md:w-action max-md:px-0 md:w-[265px]"
          aria-label="Cari pertandingan"
        >
          <SearchIcon className="size-4" aria-hidden="true" />
          <span className="hidden flex-1 text-left md:inline">Cari pertandingan</span>
          <Kbd className="hidden md:inline-flex">Ctrl K</Kbd>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md gap-3">
        <DialogTitle>Cari pertandingan</DialogTitle>
        <DialogDescription className="sr-only">Ketik nama tim atau kompetisi, lalu pilih laga.</DialogDescription>
        <Input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && results[0]) go(results[0]);
          }}
          placeholder="Nama tim atau kompetisi"
          aria-label="Kata kunci"
        />
        <ul className="m-0 grid list-none gap-1 p-0">
          {results.map((match) => (
            <li key={match.id} className="relative flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-secondary">
              <div className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{matchTitle(match)}</span>
                <span className="block text-xs text-muted-foreground">{kickoffLabel(match.kickoffAt)}</span>
              </div>
              <Button type="button" size="icon" variant="outline" className="after:absolute after:inset-0"
                aria-label={matchTitle(match)} onClick={() => go(match)}><ChevronRightIcon aria-hidden="true" /></Button>
            </li>
          ))}
          {results.length === 0 && <li className="px-3 py-2 text-sm text-muted-foreground">Tidak ada laga yang cocok.</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
