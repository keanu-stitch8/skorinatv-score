'use client';

import { useQuery } from '@tanstack/react-query';
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon, SearchIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/shadcn/dialog';
import { Input } from '@/components/shadcn/input';
import { kickoffLabel } from '../lib/match';
import { getJson } from './use-matches';

const copy = {
  sportapi: {
    title: 'Cari di SportAPI',
    description: 'Satu pencarian memakai satu request kuota SportAPI. Hasil disimpan 60 detik.',
  },
  espn: { title: 'Cari di ESPN', description: 'Tanpa kuota. Semua laga sepak bola ESPN di tanggal ini.' },
};

function shiftDate(date, days) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

function SearchBody({ kind, initialDate, onPick }) {
  const [date, setDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState('');
  // SportAPI waits for a click so browsing dates does not spend quota. ESPN loads right away.
  const [requested, setRequested] = useState(kind === 'espn');
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);

  const query = useQuery({
    queryKey: ['search', kind, date],
    queryFn: () => getJson(`/api/config/search/${kind}?date=${date}`),
    enabled: valid && requested,
    staleTime: 60_000,
    retry: false,
  });

  function changeDate(value) {
    setDate(value);
    if (kind === 'sportapi') setRequested(false);
  }

  const needle = filter.trim().toLowerCase();
  const results = (query.data?.results ?? [])
    .filter((result) => `${result.home} ${result.away} ${result.league}`.toLowerCase().includes(needle));

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari sebelumnya" onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeftIcon /></Button>
        <Input type="date" value={date} onChange={(event) => changeDate(event.target.value)} className="w-auto" aria-label="Tanggal" />
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari berikutnya" onClick={() => changeDate(shiftDate(date, 1))}><ChevronRightIcon /></Button>
        {kind === 'sportapi' && (
          <Button type="button" size="sm" className="rounded-full" disabled={!valid || query.isFetching} onClick={() => setRequested(true)}>
            <SearchIcon aria-hidden="true" />Cari
          </Button>
        )}
      </div>
      <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter nama tim atau liga" aria-label="Filter" />
      <div className="max-h-80 overflow-y-auto" aria-live="polite">
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memuat…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {query.data && !query.isFetching && results.length === 0 && (
          <p className="m-0 text-sm text-muted-foreground">Tidak ada laga yang cocok di tanggal ini.</p>
        )}
        <ul className="m-0 grid list-none gap-1 p-0">
          {results.map((result) => (
            <li key={result.id}>
              <button
                type="button"
                onClick={() => onPick({ id: result.id, label: `${result.home} vs ${result.away}` })}
                className="w-full rounded-xl px-3 py-2 text-left hover:bg-secondary"
              >
                <span className="block text-sm font-medium">{result.home} vs {result.away}</span>
                <span className="block text-xs text-muted-foreground">
                  {[result.league, result.kickoffUtc && kickoffLabel(result.kickoffUtc), `#${result.id}`].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

/** Connected chip or "Belum terhubung", plus a search dialog that fills the ID. */
export function SourcePicker({ kind, title, id, label, date, error, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="w-full text-sm text-muted-foreground sm:w-40">{title}</span>
      {id ? (
        <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-emerald-500/15 py-1.5 pr-1.5 pl-3 text-sm text-emerald-600 dark:text-emerald-300">
          <CheckIcon className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{label || 'Terhubung'} · #{id}</span>
          <button type="button" aria-label={`Lepas ${title}`} className="rounded-full p-1 hover:bg-emerald-500/20" onClick={() => onChange({ id: '', label: '' })}>
            <XIcon className="size-3.5" />
          </button>
        </span>
      ) : (
        <span className="text-sm">Belum terhubung</span>
      )}
      <Button type="button" variant="outline" size="sm" className="rounded-full" onClick={() => setOpen(true)}>
        <SearchIcon aria-hidden="true" />Cari
      </Button>
      {error && <p className="m-0 w-full text-sm text-destructive">{error}</p>}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl gap-3">
          <DialogTitle>{copy[kind].title}</DialogTitle>
          <DialogDescription>{copy[kind].description}</DialogDescription>
          {open && (
            <SearchBody
              kind={kind}
              initialDate={date}
              onPick={(picked) => {
                onChange(picked);
                setOpen(false);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
