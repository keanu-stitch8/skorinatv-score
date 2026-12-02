import { json, readJson, requireOperator, requireReader } from '../../../modules/auth/route-guard';
import { getScore, updateScore } from '../../../modules/score/queries/score-query';
import { toVmixScoreRow } from '../../../modules/stats/mappers/vmix-stats';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getScore();
  // Columns are the GT field names (home-score.Text, away-score.Text) so vMix Auto mapping binds by name.
  if (new URL(request.url).searchParams.get('format') === 'vmix') return json([toVmixScoreRow(snapshot.score)]);
  return json(snapshot);
}

export async function POST(request) {
  const denied = await requireOperator(request, { write: true });
  if (denied) return denied;

  const body = await readJson(request);
  if (body.response) return body.response;

  const result = await updateScore(body.data);
  return json(result, result.score ? 200 : 400);
}
