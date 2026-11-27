'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { periods } from '@/modules/score/lib/periods';
import { kickoffLabel } from '../lib/match';
import { getJson } from './use-matches';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * MilkLife has no schedule per date, so the operator pastes a match ID (from the milklifesoccer.com match
 * URL) and checks it. The found match is shown with a Pilih button.
 * @param {{initialId?: string, onPick: (result: object) => void}} props
 */
export function MilklifeLookup({ initialId = '', onPick }) {
  const [input, setInput] = useState(initialId);
  const [id, setId] = useState('');
  const query = useQuery({
    queryKey: ['search', 'milklife', id],
    queryFn: () => getJson(`/api/config/search/milklife?id=${encodeURIComponent(id)}`),
    enabled: Boolean(id),
    staleTime: 30_000,
    retry: false,
  });

  const trimmed = input.trim();
  const invalid = trimmed && !uuid.test(trimmed);
  const result = query.data;

  function check(event) {
    event.preventDefault();
    if (uuid.test(trimmed)) setId(trimmed.toLowerCase());
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') check(event); }}
          placeholder="Tempel ID laga MilkLife, mis. 4bbc36d4-78ac-…"
          aria-label="ID laga MilkLife"
          aria-invalid={Boolean(invalid)}
          className="min-w-60 flex-1 font-mono text-sm"
        />
        <Button type="button" size="sm" className="h-10 rounded-full" disabled={!trimmed || Boolean(invalid) || query.isFetching} onClick={check}>
          <SearchIcon aria-hidden="true" />Cek
        </Button>
      </div>
      <p className="m-0 text-xs text-muted-foreground">Tanpa kuota. ID ada di URL halaman laga milklifesoccer.com.</p>
      <div aria-live="polite">
        {invalid && <p className="m-0 text-sm text-destructive">ID laga MilkLife harus UUID.</p>}
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memeriksa…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {result && !query.isFetching && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-medium">{result.home} vs {result.away}</p>
              <p className="m-0 text-xs text-muted-foreground">
                {[result.competition, result.kickoffAt && kickoffLabel(result.kickoffAt), result.venue, periods[result.status]].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Button type="button" size="sm" className="rounded-full" onClick={() => onPick(result)}>Pilih</Button>
          </div>
        )}
      </div>
    </div>
  );
}
