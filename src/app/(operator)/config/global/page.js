import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../../modules/auth/page-guard';
import { GlobalSettings } from '../../../../modules/config/components/global-settings';
import { listMatches, saweriaInfo } from '../../../../modules/config/queries/config-query';
import { getPolling } from '../../../../modules/config/queries/polling-query';
import { getScore } from '../../../../modules/score/queries/score-query';

export const metadata = { title: 'Pengaturan global | Skorina TV' };

/** Settings shared by every match: the Saweria QR and the vMix URLs (tab Umum), polling (`?tab=polling`). */
export default async function GlobalSettingsRoute({ searchParams }) {
  await requireOperatorPage();
  await connection();
  const [query, initialScore, initialMatches, initialSaweria, initialPolling] = await Promise.all([
    searchParams, getScore(), listMatches(), saweriaInfo(), getPolling(),
  ]);
  return (
    <OperatorShell current="global" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <GlobalSettings initialMatches={initialMatches} initialSaweria={initialSaweria} initialPolling={initialPolling} initialTab={typeof query.tab === 'string' ? query.tab : undefined} />
    </OperatorShell>
  );
}
