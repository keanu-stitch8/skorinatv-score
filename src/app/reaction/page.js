import { Nunito_Sans } from 'next/font/google';
import { connection } from 'next/server';
import ReactionGraphic from '../../modules/reaction/components/reaction-graphic';
import { getReaction } from '../../modules/reaction/queries/reaction-query';

const nunito = Nunito_Sans({ subsets: ['latin'], weight: ['500', '900'], variable: '--font-nunito' });

export const metadata = { title: 'Live Reaction | Skorina TV' };

export default async function ReactionPage() {
  await connection();
  return (
    <div className={nunito.variable}>
      <ReactionGraphic initial={await getReaction()} />
    </div>
  );
}
