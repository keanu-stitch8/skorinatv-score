import { Inter, Montserrat, Nunito_Sans } from 'next/font/google';
import { connection } from 'next/server';
import StatsGraphic from '../../modules/stats/components/stats-graphic';
import { getScore } from '../../modules/score/queries/score-query';
import { getStats } from '../../modules/stats/queries/stats-query';

const montserrat = Montserrat({ subsets: ['latin'], weight: ['600', '700', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });
const nunito = Nunito_Sans({ subsets: ['latin'], weight: ['900'], variable: '--font-nunito' });
const inter = Inter({ subsets: ['latin'], weight: ['500', '600'] });

export const metadata = { title: 'Statistik | Skorina TV' };

export default async function StatsPage() {
  await connection();
  const [initial, initialStats] = await Promise.all([getScore(), getStats()]);

  return (
    <div className={`${montserrat.variable} ${nunito.variable} ${inter.className}`}>
      <StatsGraphic initial={initial} initialStats={initialStats} />
    </div>
  );
}
