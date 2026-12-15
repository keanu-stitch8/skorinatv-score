'use client';

import { useRouter } from 'next/navigation';
import { matchPath } from '../lib/match';
import { MatchWizard } from './match-wizard';
import { useMatches } from './use-matches';

/** /matches/duplikat/{id}: the two steps of a new match, starting from an old one. */
export function DuplicatePage({ initialMatches, sourceId }) {
  const { data } = useMatches(initialMatches);
  const router = useRouter();
  const source = data.matches.find((match) => match.id === sourceId);
  const onAir = data.matches.find((match) => match.id === data.activeId) ?? null;
  const back = () => router.push(source ? matchPath(source, data.matches) : '/matches');
  if (!source) return null;
  return (
    <MatchWizard
      key={source.id}
      match={null}
      duplicateOf={source}
      current={onAir}
      onCancel={back}
      onSaved={(match) => router.push(matchPath(match, [...data.matches.filter((item) => item.id !== match.id), match]))}
    />
  );
}
