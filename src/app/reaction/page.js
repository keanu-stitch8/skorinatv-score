import { Bebas_Neue, Nunito_Sans } from 'next/font/google';
import { connection } from 'next/server';
import ReactionGraphic from '../../modules/reaction/components/reaction-graphic';
import { getDonations } from '../../modules/reaction/queries/donations-query';
import { getScore } from '../../modules/score/queries/score-query';

const nunito = Nunito_Sans({ subsets: ['latin'], weight: ['500', '900'], variable: '--font-nunito' });
const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });

export const metadata = { title: 'Live Reaction | Skorina TV' };

export default async function ReactionPage() {
  await connection();
  const [initial, donationFeed] = await Promise.all([getScore(), getDonations()]);
  return (
    <div className={`${nunito.variable} ${bebas.variable}`}>
      <ReactionGraphic initial={initial} initialDonations={donationFeed.donations} />
    </div>
  );
}
