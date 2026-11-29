'use client';

import { useQuery } from '@tanstack/react-query';

async function fetchStats({ signal }) {
  const response = await fetch('/api/stats', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Statistik tidak tersedia.');
  return response.json();
}

/**
 * Statistics of the active match's stats source, refreshed every 15 seconds. The server caches the
 * source for 20 seconds. `pauseWhenHidden` stops polling while the operator tab is in the background.
 */
export function useStats(initial, { pauseWhenHidden = false } = {}) {
  const { data, isError } = useQuery({
    queryKey: ['stats'],
    queryFn: fetchStats,
    initialData: initial,
    refetchInterval: 15_000,
    refetchIntervalInBackground: !pauseWhenHidden,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  });
  return { stats: data, connectionError: isError ? 'Statistik terakhir tetap tampil; server belum bisa dihubungi.' : null };
}
