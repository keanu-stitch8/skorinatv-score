'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getJson, sendJson } from './use-matches';

const url = '/api/config/hosts';
export const hostsKey = ['hosts'];

export function useHosts(enabled = true) {
  return useQuery({
    queryKey: hostsKey,
    queryFn: () => getJson(url),
    enabled,
    refetchInterval: 30_000,
    retry: false,
  });
}

export function useHostAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ method, host }) => sendJson(url, method, host),
    onSuccess: () => client.invalidateQueries({ queryKey: hostsKey }),
  });
}
