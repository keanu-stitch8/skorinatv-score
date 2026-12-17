import { Bebas_Neue, Prompt } from 'next/font/google';
import { connection } from 'next/server';
import { saweriaInfo } from '../../modules/config/queries/config-query';
import BottomGraphic from '../../modules/reaction/components/bottom-graphic';
import { getDonations } from '../../modules/reaction/queries/donations-query';
import { getScore } from '../../modules/score/queries/score-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const prompt = Prompt({ subsets: ['latin'], weight: '400', variable: '--font-prompt' });

export const metadata = { title: 'Bar bawah | Skorina TV' };

export default async function BottomPage() {
  await connection();
  const [initial, donationFeed, saweria] = await Promise.all([getScore(), getDonations(), saweriaInfo()]);
  return (
    <div className={`${bebas.variable} ${prompt.variable}`}>
      <BottomGraphic initial={initial} initialDonationFeed={donationFeed} initialSaweria={saweria} />
    </div>
  );
}
