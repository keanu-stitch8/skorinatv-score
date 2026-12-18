'use client';

import { useQuery } from '@tanstack/react-query';
import { usePreview } from '@/components/output/preview-context';

async function fetchStandings({ signal }) {
  const response = await fetch('/api/standings', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Klasemen tidak tersedia.');
  return response.json();
}

/**
 * Standings of the active match, refreshed every minute (the server reads its source at most every minute, BetsAPI every
 * two). `pauseWhenHidden` stops polling while the operator tab is in the background.
 */
export function useStandings(initial, { pauseWhenHidden = false } = {}) {
  const preview = usePreview();
  return useQuery({
    enabled: !preview,
    queryKey: ['standings'],
    queryFn: fetchStandings,
    initialData: initial,
    refetchInterval: 60_000,
    refetchIntervalInBackground: !pauseWhenHidden,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  }).data;
}
