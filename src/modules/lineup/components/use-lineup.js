'use client';

import { useQuery } from '@tanstack/react-query';

async function fetchLineup({ signal }) {
  const response = await fetch('/api/lineup', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Lineup tidak tersedia.');
  return response.json();
}

/** Line-ups of the active match, refreshed every 15 seconds. The server asks BetsAPI at most once a minute. */
export function useLineup(initial) {
  return useQuery({
    queryKey: ['lineup'],
    queryFn: fetchLineup,
    initialData: initial,
    refetchInterval: 15_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  }).data;
}
