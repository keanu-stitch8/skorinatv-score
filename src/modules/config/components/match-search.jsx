'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/shadcn/badge';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { kickoffLabel, kickoffParts, providerLabel } from '../lib/match';
import { rankByTeams } from '../lib/team-match';
import { getJson } from './use-matches';

export const searchNote = {
  espn: 'Tanpa kuota. Semua laga sepak bola ESPN di tanggal ini.',
  sportapi: 'Satu pencarian memakai satu request kuota SportAPI. Hasil disimpan 60 detik.',
  betsapi: 'Satu pencarian memakai beberapa request kuota BetsAPI (3.600 per jam). Hasil disimpan 60 detik.',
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
export function MatchSearch({ kind, initialDate, onDateChange, home = '', away = '', onPick }) {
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
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari sebelumnya" disabled={!valid} onClick={() => changeDate(shiftDate(date, -1))}><ChevronLeftIcon /></Button>
        <Input type="date" value={date} onChange={(event) => changeDate(event.target.value)} className="w-auto" aria-label="Tanggal" />
        <Button type="button" variant="outline" size="icon-sm" className="rounded-full" aria-label="Hari berikutnya" disabled={!valid} onClick={() => changeDate(shiftDate(date, 1))}><ChevronRightIcon /></Button>
        {!autoLoad && (
          <Button type="button" size="sm" className="rounded-full" disabled={!valid || query.isFetching} onClick={search}>
            <SearchIcon aria-hidden="true" />Cari
          </Button>
        )}
        <Input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter tim atau liga" aria-label="Filter" className="min-w-40 flex-1" />
      </div>
      <div className="max-h-72 overflow-y-auto rounded-2xl border border-border" aria-live="polite">
        {requested && query.isFetching && <p className="m-0 p-3 text-sm text-muted-foreground">Memuat…</p>}
        {requested && query.error && <p className="m-0 p-3 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {!requested && <p className="m-0 p-3 text-sm text-muted-foreground">Tekan Cari untuk memuat laga {providerLabel[kind]}.</p>}
        {data && !query.isFetching && results.length === 0 && (
          <p className="m-0 p-3 text-sm text-muted-foreground">Tidak ada laga yang cocok di tanggal ini.</p>
        )}
        <ul className="m-0 grid list-none gap-0.5 p-1">
          {results.map((result) => (
            <li key={result.id}>
              <button type="button" onClick={() => onPick(result)} className="w-full rounded-xl px-3 py-2 text-left hover:bg-secondary">
                <span className="flex items-center gap-2 text-sm font-medium">
                  {result.home} vs {result.away}
                  {result.best && <Badge className="shrink-0">Paling cocok</Badge>}
                </span>
                <span className="block text-xs text-muted-foreground">
                  {[result.league, result.kickoffUtc && kickoffLabel(result.kickoffUtc), `#${result.id}`].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="m-0 text-xs text-muted-foreground">{searchNote[kind]}</p>
    </div>
  );
}
