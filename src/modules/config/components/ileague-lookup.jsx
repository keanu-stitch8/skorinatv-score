'use client';

import { useQuery } from '@tanstack/react-query';
import { SearchIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/shadcn/button';
import { Input } from '@/components/shadcn/input';
import { ileagueMatchId, ileagueUrl } from '@/modules/stats/mappers/ileague-page';
import { kickoffLabel } from '../lib/match';
import { DaySearch } from './day-search';
import { getJson } from './use-matches';

/**
 * ileague.id is read for stats only. The operator picks the match from the day's fixtures, or pastes the match page
 * URL and checks it; the found match is shown with a Pilih button.
 * @param {{initialId?: string, date?: string, home?: string, away?: string, mode?: 'both' | 'auto' | 'url',
 *   onPick: (result: object) => void}} props `mode` shows only the date search (`auto`) or only the URL field (`url`).
 */
export function IleagueLookup({ initialId = '', date = '', home = '', away = '', mode = 'both', onPick }) {
  const [choosing, setChoosing] = useState(false);
  const [chooseError, setChooseError] = useState(null);

  /** A match from the day's list: its page is read like a pasted URL, then picked. */
  async function choose(matchId) {
    setChoosing(true);
    setChooseError(null);
    try {
      onPick(await getJson(`/api/config/search/ileague?url=${encodeURIComponent(matchId)}`));
    } catch (error) {
      setChooseError(error.message);
    } finally {
      setChoosing(false);
    }
  }

  const [input, setInput] = useState(initialId ? ileagueUrl(initialId) : '');
  const [id, setId] = useState('');
  const query = useQuery({
    queryKey: ['search', 'ileague', id],
    queryFn: () => getJson(`/api/config/search/ileague?url=${encodeURIComponent(id)}`),
    enabled: Boolean(id),
    staleTime: 30_000,
    retry: false,
  });

  const trimmed = input.trim();
  const parsed = ileagueMatchId(trimmed);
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
      <DaySearch kind="ileague" site="ileague.id" date={date} home={home} away={away} busy={choosing} onChoose={choose} />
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
          placeholder="Tempel URL laga, mis. https://www.ileague.id/result/detail/BRI_SUPER_LEAGUE_2026-27/…"
          aria-label="URL laga ileague.id"
          aria-invalid={Boolean(invalid)}
          className="min-w-60 flex-1 font-mono text-sm"
        />
        <Button type="button" size="sm" className="h-10 rounded-full" disabled={!parsed || query.isFetching} onClick={check}>
          <SearchIcon aria-hidden="true" />Cek
        </Button>
      </div>
      <p className="m-0 text-xs text-muted-foreground">
        Tanpa kuota. Buka Jadwal di ileague.id (BRI Super League, Championship, dst.), klik laganya, lalu salin URL-nya.
      </p>
      <div aria-live="polite">
        {invalid && <p className="m-0 text-sm text-destructive">Tempel URL halaman laga ileague.id.</p>}
        {query.isFetching && <p className="m-0 text-sm text-muted-foreground">Memeriksa…</p>}
        {query.error && <p className="m-0 text-sm text-destructive" role="alert">{query.error.message}</p>}
        {result && !query.isFetching && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-3">
            <div className="min-w-0 flex-1">
              <p className="m-0 text-sm font-medium">{result.home} vs {result.away}</p>
              <p className="m-0 text-xs text-muted-foreground">
                {[result.competition, result.kickoffAt && kickoffLabel(result.kickoffAt)].filter(Boolean).join(' · ')}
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
