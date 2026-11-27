'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { MatchList } from './match-list';
import { MatchWizard } from './match-wizard';
import { sendJson, useConfigAction, useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

export function ConfigPage({ initialMatches }) {
  const { data } = useMatches(initialMatches);
  const params = useSearchParams();
  const router = useRouter();
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));

  const creating = params.get('new') === '1';
  const requested = creating ? null : params.get('match') ?? data.activeId;
  const selected = data.matches.find((match) => match.id === requested) ?? (creating ? null : data.matches[0] ?? null);

  function select(id) {
    router.replace(id ? `/config?match=${id}` : '/config?new=1', { scroll: false });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <MatchList matches={data.matches} activeId={data.activeId} selectedId={selected?.id ?? null} onSelect={select} />
      <div className="grid min-w-0 gap-4">
        <MatchWizard
          key={selected?.id ?? 'new'}
          match={selected}
          active={selected?.id === data.activeId}
          onSaved={select}
          onDeleted={() => select(data.activeId)}
          onActivate={(id) => activate.mutateAsync(id)}
        />
        <VmixCard statsSource={data.matches.find((match) => match.id === data.activeId)?.statsSource ?? null} />
      </div>
    </div>
  );
}
