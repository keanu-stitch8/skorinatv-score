import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../modules/auth/page-guard';
import { listMatches } from '../../modules/config/queries/config-query';
import { ScoreController } from '../../modules/score/components/score-controller';
import { getScore } from '../../modules/score/queries/score-query';

export const metadata = { title: 'Skor | Skorina TV' };

export default async function ScorePage() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches] = await Promise.all([getScore(), listMatches()]);

  return (
    <OperatorShell current="score" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <ScoreController initial={initialScore} />
    </OperatorShell>
  );
}
