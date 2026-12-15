'use client';

import { useQuery } from '@tanstack/react-query';
import { usePreview } from '@/components/output/preview-context';

async function fetchLineup({ signal }) {
  const response = await fetch('/api/lineup', { cache: 'no-store', signal });
  if (!response.ok) throw new Error('Lineup tidak tersedia.');
  return response.json();
}

/**
 * Line-ups of the active match, refreshed every 15 seconds. The server asks its source at most once a minute.
 * `pauseWhenHidden` stops polling while the operator tab is in the background.
 */
export function useLineup(initial, { pauseWhenHidden = false } = {}) {
  const preview = usePreview();
  return useQuery({
    enabled: !preview,
    queryKey: ['lineup'],
    queryFn: fetchLineup,
    initialData: initial,
    refetchInterval: 15_000,
    refetchIntervalInBackground: !pauseWhenHidden,
    refetchOnWindowFocus: false,
    networkMode: 'always',
    retry: false,
  }).data;
}
