'use client';

import { useQuery } from '@tanstack/react-query';
import { cn } from 'cn';
import { ChevronLeftIcon, ChevronRightIcon, CircleCheckIcon, ListFilterIcon, SearchIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { kickoffLabel, kickoffParts, providerLabel } from '../lib/match';
import { rankByTeams } from '../lib/team-match';
import { getJson } from './use-matches';

export const searchNote = {
  espn: { title: 'ESPN · tanpa kuota', text: 'Semua laga sepak bola ESPN di tanggal ini dimuat langsung.' },
  sportapi: { title: 'Kuota SportAPI · harian', text: 'Satu pencarian memakai satu permintaan saat kamu menekan Cari. Hasil tersimpan 60 detik. Memfilter nama tim tidak memakai kuota.' },
  betsapi: { title: 'Kuota BetsAPI · 3.600 permintaan per jam', text: 'Pencarian memakai beberapa permintaan saat kamu menekan Cari. Hasil tersimpan 60 detik. Memfilter nama tim tidak memakai kuota.' },
};

function shiftDate(date, days) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/**
 * Inline list of matches on one date. ESPN loads right away. Providers with quotas wait for Cari so
 * browsing dates spends no quota. With team names given, the closest match comes first as "Paling cocok".
 * `onDateChange` reports each date the operator moves to, so a parent can hand it back as `initialDate` when
 * the search remounts on another provider.
 * @param {{kind: 'espn' | 'sportapi' | 'betsapi', initialDate?: string, onDateChange?: (date: string) => void, home?: string, away?: string,
 *   onPick: (result: object) => void}} props
 */
export function MatchSearch({ kind, initialDate, onDateChange, home = '', away = '', selectedId = null, onPick }) {
  const autoLoad = kind === 'espn';
  const [date, setDate] = useState(() => initialDate || kickoffParts(new Date()).date);
  const [filter, setFilter] = useState('');
  const [requested, setRequested] = useState(autoLoad);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date);

  const query = useQuery({
    queryKey: ['search', kind, date],
    queryFn: () => getJson(`/api/config/search/${kind}?date=${date}`),
    enabled: valid && requested,
    refetchOnWindowFocus: autoLoad,
    refetchOnReconnect: autoLoad,
    staleTime: 60_000,
    retry: false,
  });

  function changeDate(value) {
    setDate(value);
    onDateChange?.(value);
    setRequested(autoLoad);
  }

  function search() {
    if (!requested) setRequested(true);
    else if (query.isStale) query.refetch();
  }

  const needle = filter.trim().toLowerCase();
  const data = requested && !query.error ? query.data : null;
  const results = rankByTeams(data?.results ?? [], home, away)
    .filter((result) => `${result.home} ${result.away} ${result.league}`.toLowerCase().includes(needle));

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <Button type="button" variant="outline" size="icon" aria-label="Hari sebelumnya" disabled={!valid} onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeftIcon /></Button>
        <Input type="date" value={date} onChange={(event) => changeDate(event.target.value)} className="h-[38px] w-auto rounded-full font-semibold" aria-label="Tanggal" />
        <Button type="button" variant="outline" size="icon" aria-label="Hari berikutnya" disabled={!valid} onClick={() => changeDate(shiftDate(date, 1))}><ChevronRightIcon /></Button>
        {!autoLoad && (
          <Button type="button" disabled={!valid || query.isFetching} onClick={search}>
            <SearchIcon aria-hidden="true" />Cari
          </Button>
        )}
        <div className="relative ml-auto min-w-40 flex-1 sm:max-w-52">
          <ListFilterIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter tim" aria-label="Filter tim atau liga" className="h-[38px] rounded-full pr-9 pl-10" />
          {filter && (
            <button type="button" aria-label="Hapus filter" onClick={() => setFilter('')} className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"><XIcon className="size-4" /></button>
          )}
        </div>
      </div>
      <div aria-live="polite" className="grid gap-2">
        {data && !query.isFetching && (
          <p className="m-0 flex justify-between text-sm"><b>{results.length} hasil</b><span className="text-[13px] text-muted-foreground">Waktu Indonesia Barat</span></p>
        )}
        {requested && query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memuat…</p>}
        {requested && query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {!requested && <p className="m-0 text-sm text-muted-foreground">Pilih tanggal lalu tekan Cari untuk memuat laga {providerLabel[kind]}.</p>}
        {data && !query.isFetching && results.length === 0 && (
          <p className="m-0 text-sm text-muted-foreground">Tidak ada laga yang cocok di tanggal ini.</p>
        )}
        <ul className="m-0 grid max-h-72 list-none gap-2 overflow-y-auto p-0">
          {results.map((result) => {
            const chosen = selectedId != null && String(result.id) === String(selectedId);
            return (
              <li key={result.id}>
                <button
                  type="button"
                  aria-pressed={chosen}
                  onClick={() => onPick(result)}
                  className={cn(
                    'flex w-full items-center gap-4 rounded-2xl border px-4 py-3 text-left transition-colors',
                    chosen ? 'border-emerald-300/40 bg-emerald-400/[0.07]' : 'border-border hover:bg-secondary',
                  )}
                >
                  <span className="grid w-12 shrink-0 justify-items-center border-r border-border pr-4">
                    <b className="text-lg tabular-nums">{result.kickoffUtc ? kickoffParts(result.kickoffUtc).time.replace(':', '.') : '–'}</b>
                    <span className="text-xs text-muted-foreground">WIB</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 text-[17px] font-bold">
                      {result.home} vs {result.away}
                      {result.best && !chosen && <Badge variant="secondary" className="shrink-0">Paling cocok</Badge>}
                    </span>
                    <span className="mt-0.5 block text-[13px] text-muted-foreground">
                      {[result.league, result.kickoffUtc && kickoffParts(result.kickoffUtc).date !== date && kickoffLabel(result.kickoffUtc), `${providerLabel[kind]} #${result.id}`].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {chosen && <CircleCheckIcon className="size-6 shrink-0 text-ok" aria-label="Dipilih" />}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
