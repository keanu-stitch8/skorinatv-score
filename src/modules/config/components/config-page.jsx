'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { matchPath } from '../lib/match';
import { MatchList } from './match-list';
import { MatchWizard } from './match-wizard';
import { SaweriaCard } from './saweria-card';
import { sendJson, useConfigAction, useMatches } from './use-matches';
import { VmixCard } from './vmix-card';

/** `selection` is the match ID the URL opens, or 'new'. The server resolves it from the path. */
export function ConfigPage({ initialMatches, initialSaweria, selection }) {
  const { data } = useMatches(initialMatches);
  const router = useRouter();
  const activate = useConfigAction((id) => sendJson('/api/config/active', 'PUT', { matchId: id }));

  // Follows the URL: a click switches at once, and a later navigation (sidebar, ⌘K) brings a new `selection`.
  const [current, setCurrent] = useState(selection);
  const [seen, setSeen] = useState(selection);
  if (seen !== selection) {
    setSeen(selection);
    setCurrent(selection);
  }

  const creating = current === 'new';
  const selected = creating ? null : data.matches.find((match) => match.id === current)
    ?? data.matches.find((match) => match.id === data.activeId) ?? data.matches[0] ?? null;

  /** Opens a match (a record, which may be newer than the list) or the new-match form. */
  function open(match) {
    setCurrent(match?.id ?? 'new');
    if (!match) return router.replace('/config/baru', { scroll: false });
    // matchPath counts a match missing from the list as the newest, which a just-created one is.
    const list = data.matches.map((item) => (item.id === match.id ? match : item));
    router.replace(matchPath(match, list), { scroll: false });
  }

  const select = (id) => open(id ? data.matches.find((match) => match.id === id) ?? null : null);

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_minmax(0,1fr)]">
      <MatchList matches={data.matches} activeId={data.activeId} selectedId={selected?.id ?? null} onSelect={select}
        onActivate={(id) => activate.mutateAsync(id)} />
      <div className="grid min-w-0 gap-4">
        <MatchWizard
          key={selected?.id ?? 'new'}
          match={selected}
          active={selected?.id === data.activeId}
          onSaved={open}
          onDeleted={() => {
            setCurrent(data.activeId ?? 'new');
            router.replace('/config', { scroll: false });
          }}
          onActivate={(id) => activate.mutateAsync(id)}
        />
        <SaweriaCard initial={initialSaweria} />
        <VmixCard statsSource={data.matches.find((match) => match.id === data.activeId)?.statsSource ?? null} />
      </div>
    </div>
  );
}
