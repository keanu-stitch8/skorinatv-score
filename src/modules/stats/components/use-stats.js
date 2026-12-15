'use client';

import { useQuery } from '@tanstack/react-query';
import { usePreview } from '@/components/output/preview-context';
import { statsForMatch } from '../lib/stats';

async function fetchStats({ signal }) {
  const response = await fetch('/api/stats', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Statistik tidak tersedia.');
  return response.json();
}

/**
 * Statistics of the active match's stats source, refreshed every 15 seconds. The server caches the source for
 * 15–30 seconds. `matchId` is the match the page shows (from the score, which polls every 2 seconds): stats are
 * kept per match, stats of another match are never shown (every row "–" instead), and while the server still
 * answers for the previous match the stats are asked again after 2 seconds. `pauseWhenHidden` stops polling while
 * the operator tab is in the background.
 */
export function useStats(initial, { matchId, pauseWhenHidden = false }) {
  const preview = usePreview();
  const { data, isError } = useQuery({
    queryKey: ['stats', matchId ?? null],
    queryFn: fetchStats,
    initialData: initial?.matchId === matchId ? initial : undefined,
    enabled: !preview && Boolean(matchId),
    refetchInterval: (query) => (query.state.data?.matchId === matchId ? 15_000 : 2_000),
    refetchIntervalInBackground: !pauseWhenHidden,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });
  return {
    stats: statsForMatch(data, matchId),
    connectionError: isError ? 'Statistik terakhir tetap tampil; server belum bisa dihubungi.' : null,
  };
}
