'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { aseanMatchId } from '@/modules/score/mappers/asean-page';
import { periods } from '@/modules/score/lib/periods';
import { kickoffLabel } from '../lib/match';
import { DaySearch } from './day-search';
import { getJson } from './use-matches';

/** Stored `{tournament}/{match}` back to the page URL, so an edited match shows what was pasted. */
const pageUrl = (id) => (id ? `https://aseanutdfc.com/${id.replace('/', '/match/')}/details` : '');

/**
 * The operator picks the match from the day's list of the Shopee Cup (ASEAN Club Championship) on aseanutdfc.com,
 * or pastes the match page URL of any tournament there and checks it; the found match is shown with a Pilih button.
 * @param {{initialId?: string, date?: string, home?: string, away?: string, mode?: 'both' | 'auto' | 'url',
 *   onPick: (result: object) => void}} props `mode` shows only the date search (`auto`) or only the URL field (`url`).
 */
export function AseanLookup({ initialId = '', date = '', home = '', away = '', mode = 'both', onPick }) {
  const [choosing, setChoosing] = useState(false);
  const [chooseError, setChooseError] = useState(null);

  /** A match from the day's list: its page is read like a pasted URL, then picked. */
  async function choose(matchId) {
    setChoosing(true);
    setChooseError(null);
    try {
      onPick(await getJson(`/api/config/search/asean?url=${encodeURIComponent(matchId)}`));
    } catch (error) {
      setChooseError(error.message);
    } finally {
      setChoosing(false);
    }
  }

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
      {mode !== 'url' && (
        <>
      {mode === 'both' && <p className="m-0 text-sm font-medium">Cari per tanggal</p>}
      <DaySearch kind="asean" site="aseanutdfc.com" date={date} home={home} away={away} busy={choosing} onChoose={choose} />
      {choosing && <p className="m-0 text-sm text-muted-foreground">Memeriksa halaman laga…</p>}
      {chooseError && <p className="m-0 text-sm text-destructive" role="alert">{chooseError}</p>}
        </>
      )}
      {mode !== 'auto' && (
        <>
          {mode === 'both' && <p className="m-0 mt-2 text-sm font-medium">Atau tempel URL</p>}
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
      <p className="m-0 text-xs text-muted-foreground">Tanpa kuota. Pencarian tanggal membaca jadwal Shopee Cup. Untuk turnamen lain (Hyundai Cup, dst.), buka laganya di aseanutdfc.com lalu salin URL-nya.</p>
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
        </>
      )}
    </div>
  );
}
