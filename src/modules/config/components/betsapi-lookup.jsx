'use client';

import { useMutation } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { Label } from '@/components/shadcn/label';
import { betsapiEventId, kickoffLabel, kickoffParts } from '../lib/match';
import { getJson } from './use-matches';

/** Both lookups use quota, so only an explicit Cari or Cek sends a request. */
export function BetsapiLookup({ form, initialDate, onDateChange, onPick }) {
  const [home, setHome] = useState(form.homeName);
  const [away, setAway] = useState(form.awayName);
  const [input, setInput] = useState(form.betsapiEventId);
  const [day, setDay] = useState(() => initialDate || kickoffParts(new Date()).date);
  const id = betsapiEventId(input);
  const invalid = Boolean(input.trim() && !id);
  const query = useMutation({
    mutationFn: (params) => getJson(`/api/config/search/betsapi?${new URLSearchParams(params)}`),
    retry: false,
  });

  function change(set) {
    return (event) => {
      query.reset();
      set(event.target.value);
    };
  }

  function changeDate(value) {
    setDay(value);
    onDateChange(value);
  }

  function lookup(direct) {
    if (query.isPending) return;
    if (direct && id) query.mutate({ id });
    if (!direct && home.trim() && away.trim() && day) query.mutate({ home: home.trim(), away: away.trim(), date: day });
  }

  function enter(event, direct) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    lookup(direct);
  }

  return (
    <div className="grid gap-3">
      <div className="grid items-end gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto]" onKeyDown={(event) => enter(event, false)}>
        <div className="grid gap-1.5">
          <Label htmlFor="bets-home">Home</Label>
          <Input id="bets-home" value={home} onChange={change(setHome)} placeholder="Lion City" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bets-away">Away</Label>
          <Input id="bets-away" value={away} onChange={change(setAway)} placeholder="Persib" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="bets-date">Tanggal</Label>
          <Input id="bets-date" type="date" value={day} onChange={change(changeDate)} />
        </div>
        <Button type="button" className="h-10 rounded-full" disabled={!home.trim() || !away.trim() || !day || query.isPending} onClick={() => lookup(false)}>
          <SearchIcon aria-hidden="true" />Cari
        </Button>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="bets-id">Atau tempel ID atau URL laga BetsAPI</Label>
        <div className="flex items-center gap-2">
          <Input
            id="bets-id" value={input} placeholder="13575567 atau https://betsapi.com/r/13575567/…"
            aria-invalid={invalid} onChange={change(setInput)} onKeyDown={(event) => enter(event, true)}
            className="min-w-0 flex-1 font-mono text-sm"
          />
          <Button type="button" variant="outline" className="h-10 rounded-full" disabled={!id || query.isPending} onClick={() => lookup(true)}>Cek</Button>
        </div>
        {invalid && <p className="m-0 text-sm text-destructive">Tempel ID angka atau URL laga betsapi.com/r/…</p>}
      </div>
      <p className="m-0 text-xs text-muted-foreground">Pencarian dan pengecekan ID memakai kuota BetsAPI per jam.</p>
      <div aria-live="polite" className="grid max-h-72 gap-2 overflow-y-auto">
        {query.isPending && <p className="m-0 text-sm text-muted-foreground">Memuat…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {query.data?.results.length === 0 && <p className="m-0 text-sm text-muted-foreground">Tidak ada laga yang cocok.</p>}
        {query.data?.results.map((result) => (
          <div key={result.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-medium">{result.home} vs {result.away}</p>
              <p className="m-0 text-xs text-muted-foreground">
                {[result.competition, result.kickoffAt && kickoffLabel(result.kickoffAt), `#${result.id}`].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Button type="button" size="sm" className="rounded-full" onClick={() => onPick(result)}>Pilih</Button>
          </div>
        ))}
      </div>
    </div>
  );
}
