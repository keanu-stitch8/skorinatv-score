import { json, readJson, requireOperator, requireReader } from '../../../modules/auth/route-guard';
import { getScore, updateScore } from '../../../modules/score/queries/score-query';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request) {
  const denied = requireReader(request);
  if (denied) return denied;

  const snapshot = await getScore();
  if (new URL(request.url).searchParams.get('format') === 'vmix') {
    const { home, away } = snapshot.score;
    return json([{ 'home-score': String(home ?? '–'), 'away-score': String(away ?? '–') }]);
  }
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
