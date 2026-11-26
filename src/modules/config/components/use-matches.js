'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const matchesKey = ['matches'];

async function request(url, options = {}) {
  const response = await fetch(url, { cache: 'no-store', ...options });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.error || (body?.errors ? 'Periksa isian yang ditandai.' : 'Permintaan gagal.'));
    error.fields = body?.errors ?? null;
    throw error;
  }
  return body;
}

export function getJson(url) {
  return request(url);
}

export function sendJson(url, method, data) {
  return request(url, {
    method,
    headers: data === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: data === undefined ? undefined : JSON.stringify(data),
  });
}

/** `{ matches, activeId }`, refreshed every 10 seconds so other operators' changes show up. */
export function useMatches(initial) {
  return useQuery({
    queryKey: matchesKey,
    queryFn: () => getJson('/api/config/matches'),
    initialData: initial,
    refetchInterval: 10_000,
    retry: false,
  });
}

/** Runs one config change, then refreshes the match list and the score snapshot that carries the active match. */
export function useConfigAction(run) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess() {
      client.invalidateQueries({ queryKey: matchesKey });
      client.invalidateQueries({ queryKey: ['scoreboard'] });
    },
  });
}
