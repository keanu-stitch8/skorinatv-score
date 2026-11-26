import { connection } from 'next/server';
import { Suspense } from 'react';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../modules/auth/page-guard';
import { ConfigPage } from '../../../modules/config/components/config-page';
import { listMatches } from '../../../modules/config/queries/config-query';
import { getScore } from '../../../modules/score/queries/score-query';

export const metadata = { title: 'Pertandingan | Skorina TV' };

export default async function ConfigRoute() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches] = await Promise.all([getScore(), listMatches()]);

  return (
    <OperatorShell current="config" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      {/* useSearchParams needs a Suspense boundary. */}
      <Suspense fallback={<div aria-busy="true" />}>
        <ConfigPage initialMatches={initialMatches} />
      </Suspense>
    </OperatorShell>
  );
}
