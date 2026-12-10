import { Bebas_Neue, Montserrat } from 'next/font/google';
import { connection } from 'next/server';
import ScoreGraphic from '../../modules/score/components/score-graphic';
import { getScore } from '../../modules/score/queries/score-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin'], weight: ['600', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });

export const metadata = { title: 'Skor | Skorina TV' };

export default async function ScorePage() {
  await connection();
  const initial = await getScore();
  return (
    <div className={`${bebas.variable} ${montserrat.variable}`}>
      <ScoreGraphic initial={initial} />
    </div>
  );
}
