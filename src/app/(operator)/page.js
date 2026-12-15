import { connection } from 'next/server';
import { SourceStatus } from '@/components/dashboard/source-status';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../modules/auth/page-guard';
import { listMatches } from '../../modules/config/queries/config-query';
import { getLineup } from '../../modules/lineup/queries/lineup-query';
import { ScoreController } from '../../modules/score/components/score-controller';
import { getScore } from '../../modules/score/queries/score-query';
import { StatsPreview } from '../../modules/stats/components/stats-preview';
import { getStats } from '../../modules/stats/queries/stats-query';

export const metadata = { title: 'Skor | Skorina TV' };

export default async function ScorePage() {
  await requireOperatorPage();
  await connection();
  const [initialScore, initialMatches, initialStats, initialLineup] = await Promise.all([getScore(), listMatches(), getStats(), getLineup()]);

  return (
    <OperatorShell current="score" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <ScoreController
        initial={initialScore}
        stats={<StatsPreview initialScore={initialScore} initialStats={initialStats} />}
        status={<SourceStatus initialScore={initialScore} initialStats={initialStats} initialLineup={initialLineup} />}
      />
    </OperatorShell>
  );
}
