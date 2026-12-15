import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../../modules/auth/page-guard';
import { GlobalSettings } from '../../../../modules/config/components/global-settings';
import { listMatches, saweriaInfo } from '../../../../modules/config/queries/config-query';
import { getScore } from '../../../../modules/score/queries/score-query';

export const metadata = { title: 'Pengaturan global | Skorina TV' };

/** Settings shared by every match: the Saweria QR and the vMix URLs. */
export default async function GlobalSettingsRoute() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches, initialSaweria] = await Promise.all([getScore(), listMatches(), saweriaInfo()]);
  return (
    <OperatorShell current="global" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <GlobalSettings initialMatches={initialMatches} initialSaweria={initialSaweria} />
    </OperatorShell>
  );
}
