'use client';

import { useQuery } from '@tanstack/react-query';
import { CalendarSearchIcon, StarIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { kickoffLabel } from '../lib/match';
import { getJson } from './use-matches';

const dayLabel = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/**
 * Matches of one WIB day on an official site (ileague.id fixtures, aseanutdfc.com match list), the form's teams
 * first. Pilih reads the match page itself (`onChoose(id)`), so the stored match is the one the URL check would
 * give. No quota.
 * @param {{kind: 'ileague' | 'asean', site: string, date?: string, home?: string, away?: string, busy?: boolean,
 *   onChoose: (id: string) => void}} props
 */
export function DaySearch({ kind, site, date: initialDate = '', home = '', away = '', busy = false, onChoose }) {
  const [date, setDate] = useState(initialDate);
  const [asked, setAsked] = useState(null);
  const query = useQuery({
    queryKey: ['search', kind, 'date', asked, home, away],
    queryFn: () => getJson(`/api/config/search/${kind}?${new URLSearchParams({ date: asked, home, away })}`),
    enabled: Boolean(asked),
    staleTime: 60_000,
    retry: false,
  });
  const results = query.data?.results;

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} aria-label={`Tanggal laga di ${site}`} className="w-auto" />
        <Button type="button" size="sm" className="h-10 rounded-full" disabled={!date || query.isFetching} onClick={() => setAsked(date)}>
          <CalendarSearchIcon aria-hidden="true" />Cari laga
        </Button>
      </div>
      <div aria-live="polite" className="grid gap-2">
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Membaca jadwal {site}…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {results && !query.isFetching && results.length === 0 && (
          <p className="m-0 text-sm text-muted-foreground">Tidak ada laga di {site} pada {dayLabel.format(new Date(asked))}. Coba tanggal lain atau tempel URL di bawah.</p>
        )}
        {results && !query.isFetching && results.map((result) => (
          <div key={result.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 flex items-center gap-1.5 text-sm font-medium">
                {result.best && <StarIcon className="size-3.5 shrink-0 fill-current text-primary" aria-label="Paling cocok" />}
                {result.home} vs {result.away}
              </p>
              <p className="m-0 text-xs text-muted-foreground">
                {[result.competition, result.kickoffAt ? kickoffLabel(result.kickoffAt) : dayLabel.format(new Date(result.date))].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Button type="button" size="sm" variant={result.best ? 'default' : 'outline'} className="rounded-full" disabled={busy} onClick={() => onChoose(result.id)}>Pilih</Button>
          </div>
        ))}
      </div>
    </div>
  );
}
