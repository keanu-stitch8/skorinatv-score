import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { OperatorShell } from '@/components/shell/operator-shell';
import { operatorPassword } from '../../../../modules/auth/operator-auth';
import { requireOperatorPage } from '../../../../modules/auth/page-guard';
import { ConfigPage } from '../../../../modules/config/components/config-page';
import { matchPath, resolveConfigPath } from '../../../../modules/config/lib/match';
import { listMatches } from '../../../../modules/config/queries/config-query';
import { getScore } from '../../../../modules/score/queries/score-query';

export const metadata = { title: 'Pertandingan | Skorina TV' };

/**
 * `/config` opens the active match, `/config/baru` a new one, `/config/{ddmmyyyy}/{competition}/{home}-vs-{away}` that match.
 * `?tab=tampilan` or `?tab=reaction` opens that tab. Saweria and the vMix URLs live on `/config/global`.
 */
export default async function ConfigRoute({ params, searchParams }) {
  await requireOperatorPage();
  await connection();
  const [{ slug }, query, initialScore, initialMatches] = await Promise.all([params, searchParams, getScore(), listMatches()]);
  const { matches, activeId } = initialMatches;

  // Links from before readable URLs: ?match=<uuid> and ?new=1.
  if (query.new === '1') redirect('/config/baru');
  if (typeof query.match === 'string') {
    const match = matches.find((item) => item.id === query.match);
    redirect(match ? matchPath(match, matches) : '/config');
  }
  const selection = resolveConfigPath(slug, matches, activeId);
  if (!selection) redirect('/config');

  return (
    <OperatorShell current="config" initialScore={initialScore} initialMatches={initialMatches} logout={Boolean(operatorPassword())}>
      <ConfigPage
        initialMatches={initialMatches}
        selection={selection === 'new' ? 'new' : selection.id}
        initialTab={typeof query.tab === 'string' ? query.tab : undefined}
      />
    </OperatorShell>
  );
}
