import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../../../modules/auth/page-guard';
import { DuplicatePage } from '../../../../../modules/config/components/duplicate-page';
import { listMatches } from '../../../../../modules/config/queries/config-query';
import { getScore } from '../../../../../modules/score/queries/score-query';

export const metadata = { title: 'Duplikat pertandingan | Skorina TV' };

/** Duplikat of one match: a new schedule, what to reuse, then the sources. The copy is made on Buat pertandingan. */
export default async function DuplicateRoute({ params }) {
  await requireOperatorPage();
  await connection();
  const [{ id }, initialScore, initialMatches] = await Promise.all([params, getScore(), listMatches()]);
  if (!initialMatches.matches.some((match) => match.id === id)) notFound();
  return (
    <OperatorShell current="matches" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <DuplicatePage initialMatches={initialMatches} sourceId={id} />
    </OperatorShell>
  );
}
