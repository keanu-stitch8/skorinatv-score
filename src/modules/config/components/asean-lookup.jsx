'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { aseanMatchId } from '@/modules/score/mappers/asean-page';
import { periods } from '@/modules/score/lib/periods';
import { kickoffLabel } from '../lib/match';
import { getJson } from './use-matches';

/** Stored `{tournament}/{match}` back to the page URL, so an edited match shows what was pasted. */
const pageUrl = (id) => (id ? `https://aseanutdfc.com/${id.replace('/', '/match/')}/details` : '');

/**
 * aseanutdfc.com has no date search, so the operator pastes the match page URL and checks it. The found match is
 * shown with a Pilih button.
 * @param {{initialId?: string, onPick: (result: object) => void}} props
 */
export function AseanLookup({ initialId = '', onPick }) {
  const [input, setInput] = useState(pageUrl(initialId));
  const [id, setId] = useState('');
  const query = useQuery({
    queryKey: ['search', 'asean', id],
    queryFn: () => getJson(`/api/config/search/asean?url=${encodeURIComponent(id)}`),
    enabled: Boolean(id),
    staleTime: 30_000,
    retry: false,
  });

  const trimmed = input.trim();
  const parsed = aseanMatchId(trimmed);
  const invalid = trimmed && !parsed;
  const result = query.data;

  function check(event) {
    event.preventDefault();
    if (parsed) setId(parsed);
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') check(event); }}
          placeholder="Tempel URL laga, mis. https://aseanutdfc.com/asean-club-championship/match/…/details"
          aria-label="URL laga aseanutdfc.com"
          aria-invalid={Boolean(invalid)}
          className="min-w-60 flex-1 font-mono text-sm"
        />
        <Button type="button" size="sm" className="h-10 rounded-full" disabled={!parsed || query.isFetching} onClick={check}>
          <SearchIcon aria-hidden="true" />Cek
        </Button>
      </div>
      <p className="m-0 text-xs text-muted-foreground">Tanpa kuota. Buka laga di aseanutdfc.com (Shopee Cup, Hyundai Cup, dst.) lalu salin URL-nya.</p>
      <div aria-live="polite">
        {invalid && <p className="m-0 text-sm text-destructive">Tempel URL halaman laga aseanutdfc.com.</p>}
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memeriksa…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {result && !query.isFetching && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-medium">{result.home} vs {result.away}</p>
              <p className="m-0 text-xs text-muted-foreground">
                {[result.competition, result.kickoffAt && kickoffLabel(result.kickoffAt), periods[result.status]].filter(Boolean).join(' · ')}
              </p>
            </div>
            <Button type="button" size="sm" className="rounded-full" onClick={() => onPick(result)}>Pilih</Button>
          </div>
        )}
      </div>
    </div>
  );
}
