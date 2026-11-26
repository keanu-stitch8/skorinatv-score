import { connection } from 'next/server';
import ScoreboardOutput from '../components/scoreboard-output';
import { getScore } from '../queries/score-query';

export default async function ScoreboardSection() {
  await connection();
  return <ScoreboardOutput initial={await getScore()} />;
}
