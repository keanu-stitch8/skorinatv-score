import { Bebas_Neue, Montserrat } from 'next/font/google';
import { connection } from 'next/server';
import LineupGraphic from '../components/lineup-graphic';
import { getLineup } from '../queries/lineup-query';

const bebas = Bebas_Neue({ subsets: ['latin'], weight: '400', variable: '--font-bebas' });
const montserrat = Montserrat({ subsets: ['latin', 'latin-ext'], weight: ['600', '800', '900'], style: ['normal', 'italic'], variable: '--font-montserrat' });

/** One line-up output: `starters` (/lineup) or `substitutes` (/lineup/cadangan). */
export default async function LineupSection({ page }) {
  await connection();
  const initial = await getLineup();
  return (
    <div className={`${bebas.variable} ${montserrat.variable}`}>
      <LineupGraphic initial={initial} page={page} />
    </div>
  );
}
